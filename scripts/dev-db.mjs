import {assertApprovedTarget,assertReadOnlySQL} from './dev-db-policy.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const DEV_REF='xukxyovhsfwpqpzlhsml';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const reportDir=path.join(ROOT,'.tools','tradex-dev-db');
function parseEnv(text){const values={};for(const line of text.split(/\r?\n/)){const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);if(m)values[m[1]]=m[2].trim().replace(/^['"]|['"]$/g,'');}return values;}
export async function assertDevTarget(){
 const env=parseEnv(await readFile(path.join(ROOT,'.env.local'),'utf8'));
 assertApprovedTarget(env.NEXT_PUBLIC_SUPABASE_URL);
 try{const backup=parseEnv(await readFile(path.join(ROOT,'.env.production-backup.local'),'utf8'));assertApprovedTarget(env.NEXT_PUBLIC_SUPABASE_URL,backup.NEXT_PUBLIC_SUPABASE_URL);}catch(error){if(error.code!=='ENOENT')throw error;}
 return DEV_REF;
}
async function cli(args){
 const pkg=JSON.parse(await readFile(path.join(ROOT,'node_modules','supabase','package.json'),'utf8'));
 const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin.supabase;
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path.join(ROOT,'node_modules','supabase',bin),...args,'--agent','no'],{cwd:ROOT,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let out='',err='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);
  const timer=setTimeout(()=>child.kill(),60000);
  child.on('error',()=>{clearTimeout(timer);reject(Error('CLI could not start.'));});
  child.on('close',code=>{clearTimeout(timer);if(code!==0){const kind=/access token|login|unauthori[sz]ed|401/i.test(err+out)?'CLI_AUTH_REQUIRED':/timeout|timed out/i.test(err+out)?'CLI_TIMEOUT':'CLI_COMMAND_FAILED';reject(Error(kind+'; private CLI output withheld.'));return;}try{resolve(JSON.parse(out.trim()));}catch{reject(Error('CLI did not return expected JSON; output withheld.'));}});
 });
}
// SQL files must retain a single read-only transaction. Only approved diagnostic
// artifacts are accepted; no migration/history/write command exists in this tool.
const approved=new Set([
 'scripts/dev-db-sql/hardening-runtime-settings.sql',
 'scripts/dev-db-sql/hardening-invariants.sql',
 'scripts/dev-db-sql/hardening-data.sql',
 'docs/TRADEX_AI_HARDENING_VERIFY.sql',
 'docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql',
 'docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql',
 'docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql',
 'scripts/dev-db-sql/probe.sql',
 'scripts/dev-db-sql/catalog.sql',
 'scripts/dev-db-sql/history.sql',
 'scripts/dev-db-sql/history-security.sql',
 'scripts/dev-db-sql/batch-security.sql',
 'docs/TRADEX_DEV_MIGRATION_2_POST_M3_VERIFY.sql',
 'scripts/dev-db-sql/stage-2-inventory.sql',
 'scripts/dev-db-sql/stage-3-inventory.sql',
 'scripts/dev-db-sql/stage-4-inventory.sql',
 'scripts/dev-db-sql/stage-5-inventory.sql',
]);
export async function queryFile(relative){
 await assertDevTarget();if(!approved.has(relative))throw Error('SQL artifact is not an approved read-only diagnostic.');
 const sql=await readFile(path.join(ROOT,relative),'utf8');
 assertReadOnlySQL(sql);
 return cli(['db','query','--linked','--project-ref',DEV_REF,'--file',path.join(ROOT,relative),'--output-format','json']);
}
export async function saveReport(name,value){await mkdir(reportDir,{recursive:true});await writeFile(path.join(reportDir,name+'.json'),JSON.stringify(value,null,2));}
export async function identify(){
 await assertDevTarget();
 const list=await cli(['projects','list','--output-format','json']);
 const rows=Array.isArray(list)?list:list.projects??list.data??[];
 const project=rows.find(p=>(p.id??p.ref)===DEV_REF);if(!project)throw Error('Approved Dev project not found in authenticated account; no SQL attempted.');
 const probe=await queryFile('scripts/dev-db-sql/probe.sql');
 if(probe[0]?.transaction_read_only!=='on')throw Error('Read-only transaction not confirmed.');
 return {projectRef:DEV_REF,projectName:project.name,projectStatus:project.status,independentProjectMatch:true,...probe[0]};
}
export async function verify(){
 const checks=[];
 const stageCatalog=(await queryFile('scripts/dev-db-sql/catalog.sql'))[0].tradex_dev_catalog;
 const m2Verifier=stageCatalog.tables.some(t=>t.name==='user_roles')?'docs/TRADEX_DEV_MIGRATION_2_POST_M3_VERIFY.sql':'docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql';
 const identity=await identify();await saveReport('identity',identity);console.log(JSON.stringify({check:'Dev identity/read-only connection',result:'PASS',...identity}));
 for(const [name,file,key] of [
 ['migration1','docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql','tradex_migration_1_verification'],
 ['migration2',m2Verifier,'tradex_migration_2_verification'],
 ['privileges','docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql','tradex_m1_privilege_diagnostics'],
 ['catalog','scripts/dev-db-sql/catalog.sql','tradex_dev_catalog'],
 ]){
  const rows=await queryFile(file),report=rows.find(r=>r[key])?.[key];if(!report)throw Error('Expected diagnostic result missing: '+name);
  await saveReport(name,report);
  if(report.summary){const pass=Object.values(report.summary).every(v=>v===true);checks.push({check:name,result:pass?'PASS':'FAIL'});console.log(JSON.stringify({check:name,result:pass?'PASS':'FAIL',summary:report.summary}));if(name==='migration2' && report.helper_execute_review?.length)checks.push({check:'helper function least privilege',result:'REVIEW'});}
  else if(name==='privileges')console.log(JSON.stringify({check:name,unwantedEffectiveGrantSources:report.unwanted_effective_grant_sources?.length,maintain:report.effective_table_privileges?.map(t=>({table:t.name,authenticatedMaintain:t.authenticated_maintain}))}));
  else console.log(JSON.stringify({check:name,applicationTables:report.tables?.length,historyExists:report.history_exists,reportedServerVersion:report.server_version}));
 }
 const overall={projectRef:DEV_REF,checks,result:checks.some(c=>c.result!=='PASS')?'BLOCKED':'PASS',databaseWritesPerformed:0};
 await saveReport('verification-summary',overall);console.log(JSON.stringify(overall));if(overall.result!=='PASS')process.exitCode=1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const command=process.argv[2]??'verify';if(command==='identify')console.log(JSON.stringify(await identify()));else if(command==='verify')await verify();else throw Error('Only identify and verify are enabled. Database writes, repairs and migrations require separate approval.');}catch(error){console.error(error.message);process.exitCode=1;}
}
