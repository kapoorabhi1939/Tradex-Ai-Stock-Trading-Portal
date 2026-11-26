import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT,DEV_REF,identify,queryFile,saveReport,assertDevTarget} from './dev-db.mjs';
const dir=path.join(ROOT,'.tools/tradex-dev-db');
const load=async f=>JSON.parse(await readFile(path.join(dir,f+'.json'),'utf8'));
const stageFiles=['202609100001_tradex_mvp.sql','202609160001_tradex_v2.sql','202610070001_admin_roles_daily_calls.sql','202610200001_login_notification_outbox.sql','202610270001_editorial_support.sql'];
const expectedHashes=['fba2fdf495f414492b61f1139686025d14785d1fca8c4b1312afea8eb1074fdc','42d0287b2034771aa067f522ad6f5b9b2c46e467aa4a9426f441cdc168b3d8d6','07cce3e57ae5b61376440ee255bd8c27e3d0267723015e740603aa5783faa4aa','b93ce1b1756d24b34b13c806476c9952b8d0f2f46707504274391b2e907cba6d','664dde8b54df1932e6b971cc0f83822aa4fc5963a93ee75bd2c6d3205e098e85'];
function equal(a,b,label){if(!isDeepStrictEqual(a,b))throw Error('Unexpected difference: '+label);}
export function assertStageInventory(actual,expected){
 for(const key of Object.keys(expected)){
  if(!isDeepStrictEqual(actual[key],expected[key])){
   const a=actual[key],b=expected[key];
   const index=Array.isArray(a)&&Array.isArray(b)?a.findIndex((r,i)=>!isDeepStrictEqual(r,b[i])):-1;
   throw Error('Stage inventory mismatch: '+key+(index>=0?' at metadata row '+index:''));
  }
 }
 equal(Object.keys(actual).sort(),Object.keys(expected).sort(),'inventory fields');
}
async function guard(){
 await assertDevTarget();if(DEV_REF!=='xukxyovhsfwpqpzlhsml')throw Error('Target mismatch');
 for(let i=0;i<stageFiles.length;i++)if(createHash('sha256').update(await readFile(path.join(ROOT,'supabase/migrations',stageFiles[i]))).digest('hex')!==expectedHashes[i])throw Error('Immutable migration fingerprint mismatch');
 const id=await identify();if(id.projectName!=='TradeX Dev'||!id.independentProjectMatch)throw Error('Dev identity mismatch');
 for(const n of ['stage-local-validation','cli-local-atomicity'])if((await load(n)).result!=='PASS')throw Error('Local readiness evidence missing');
 const s=(await queryFile('scripts/dev-db-sql/batch-security.sql'))[0].tradex_dev_batch_security;
 if(s.auth_users!==0||s.legacy_admin_entries!==0||s.client_roles.length!==2||s.client_roles.some(x=>x.superuser||x.bypass_rls||x.can_create_public||x.inherits_postgres))throw Error('Security/zero-user precondition failed');
 return id;
}
export async function verifyStage(stage,prefix='batch-stage-'+stage){
 const expected=(await load('stage-expectations'))[stage];if(!expected)throw Error('Expected stage not prepared');
 const inventory=(await queryFile('scripts/dev-db-sql/stage-'+stage+'-inventory.sql'))[0].tradex_stage_inventory;
 await saveReport(prefix+'-inventory',inventory);assertStageInventory(inventory,expected);
 const history=await queryFile('scripts/dev-db-sql/history.sql');await saveReport(prefix+'-history',history);
 equal(history.map(x=>x.version),stageFiles.slice(0,stage).map(x=>x.split('_')[0]),'official history versions');
 equal(history.map(x=>x.name),stageFiles.slice(0,stage).map(x=>x.replace(/^[0-9]+_/,'').replace(/\.sql$/,'')),'official history names');
 for(const[name,file,key]of[['m1','docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql','tradex_migration_1_verification'],['m2',stage===2?'docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql':'docs/TRADEX_DEV_MIGRATION_2_POST_M3_VERIFY.sql','tradex_migration_2_verification'],['privileges','docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql','tradex_m1_privilege_diagnostics'],['catalog','scripts/dev-db-sql/catalog.sql','tradex_dev_catalog']]){
  const r=(await queryFile(file)).find(x=>x[key])?.[key];if(!r||r.transaction_read_only!=='on')throw Error('Read-only report missing');await saveReport(prefix+'-'+name,r);
  if(r.summary&&!Object.values(r.summary).every(x=>x===true))throw Error('Stage '+stage+' '+name+' verification failed');
  if(name==='m2'&&r.helper_execute_review.length)throw Error('M2 helper privilege finding');
  if(name==='privileges'&&r.unwanted_effective_grant_sources.length)throw Error('M1 effective privilege finding');
  if(name==='catalog'){
   const baseline=await load('history-after-catalog');equal(r.creator_default_grants,baseline.creator_default_grants,'creator default ACL drift');equal(r.roles,baseline.roles,'role flag drift');
  }
 }
 const report={stage,projectRef:DEV_REF,result:'VERIFIED_PASS',tables:inventory.tables.length,rlsTables:inventory.tables.filter(x=>x.rls).length,policies:inventory.policies.length,functions:inventory.functions.length,indexes:inventory.indexes.length,triggers:inventory.triggers.length,migration1:'7/7',migration2:'12/12 (stage-aware)',recordedVersions:history.map(x=>x.version),rowCounts:inventory.row_counts,unexpectedDifferences:0};
 await saveReport(prefix+'-summary',report);console.log(JSON.stringify(report));return report;
}
async function prepareDirectory(stage){
 const workdir=path.join(ROOT,'.tools','tradex-dev-stages','stage-'+stage);const migrations=path.join(workdir,'supabase','migrations');await mkdir(migrations,{recursive:true});
 for(let i=0;i<stage;i++){
  const bytes=await readFile(path.join(ROOT,'supabase/migrations',stageFiles[i]));await writeFile(path.join(migrations,stageFiles[i]),bytes);
 }
 equal((await readdir(migrations)).sort(),stageFiles.slice(0,stage).sort(),'isolated staged migration files');
 equal((await readdir(path.join(workdir,'supabase'))).sort(),['migrations'],'no unreviewed config/vault/seed/role files');
 for(let i=0;i<stage;i++)if(createHash('sha256').update(await readFile(path.join(migrations,stageFiles[i]))).digest('hex')!==expectedHashes[i])throw Error('Staged hash mismatch');
 return workdir;
}
async function cliPush(stage,workdir,dry){
 const pkg=JSON.parse(await readFile(path.join(ROOT,'node_modules/supabase/package.json'),'utf8'));const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin.supabase;
 const args=['db','push','--linked','--project-ref',DEV_REF,'--workdir',workdir,'--skip-vault','--yes','--agent','no',...(dry?['--dry-run']:[])];
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path.join(ROOT,'node_modules/supabase',bin),...args],{cwd:ROOT,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PGOPTIONS:'-c lock_timeout=5000 -c statement_timeout=60000'}});
  let out='',err='';child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);const timer=setTimeout(()=>child.kill(),90000);
  child.on('error',()=>{clearTimeout(timer);reject(Error('CLI could not start; STOP'));});
  child.on('close',code=>{clearTimeout(timer);if(code!==0){reject(Error((dry?'Dry-run':'Migration')+' CLI failed; private output withheld; STOP, do not retry or repair automatically'));return;}
   const files=[...new Set((out+'\n'+err).match(/\d{12,14}_[a-z_]+\.sql/g)??[])];
   if(dry&&!isDeepStrictEqual(files,[stageFiles[stage-1]])){reject(Error('Dry-run did not identify exactly the approved next migration; STOP'));return;}
   resolve({result:'PASS',pendingFiles:dry?files:undefined});
  });
 });
}
async function main(){
 const mode=process.argv[2],stage=Number(process.argv[3]);if(!['preflight','apply','verify'].includes(mode)||![2,3,4,5].includes(stage)||(mode==='apply'&&stage===2))throw Error('Unsupported approved stage');
 const id=await guard();console.log(JSON.stringify({check:'Dev identity, zero users/admins, source hashes and local readiness',result:'PASS',projectRef:id.projectRef}));
 if(mode==='preflight'||mode==='verify')await verifyStage(stage);
 if(mode==='apply'){
  if(stage>3&&(await load('M'+(stage-1)+'-execution')).status!=='VERIFIED_PASS')throw Error('Previous stage not verified');
  await verifyStage(stage-1,'batch-before-'+stage);
  const workdir=await prepareDirectory(stage);const dry=await cliPush(stage,workdir,true);console.log(JSON.stringify({stage,check:'isolated dry-run',...dry}));
  await guard();const hist=await queryFile('scripts/dev-db-sql/history.sql');equal(hist.map(x=>x.version),stageFiles.slice(0,stage-1).map(x=>x.split('_')[0]),'last-minute history');
  const receipt={stage,projectRef:DEV_REF,file:stageFiles[stage-1],sha256:expectedHashes[stage-1],approval:'Explicit user-approved Dev-only Migrations 3–5 batch, October 28, 2026',mechanism:'official CLI db push; isolated workdir; skip-vault; exactly one pending migration',status:'STARTED_DO_NOT_RETRY_WITHOUT_INSPECTION',startedAt:new Date().toISOString()};
  await writeFile(path.join(dir,'M'+stage+'-execution.json'),JSON.stringify(receipt,null,2),{flag:'wx'});
  await cliPush(stage,workdir,false);receipt.status='APPLIED_VERIFICATION_PENDING';receipt.appliedAt=new Date().toISOString();await saveReport('M'+stage+'-execution',receipt);
  console.log(JSON.stringify({stage,result:'CLI apply success; verifying before proceeding'}));
  await guard();const result=await verifyStage(stage);receipt.status='VERIFIED_PASS';receipt.verifiedAt=new Date().toISOString();receipt.summary=result;await saveReport('M'+stage+'-execution',receipt);
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error.message);process.exitCode=1;});
