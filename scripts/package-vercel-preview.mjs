// Builds an ignored source snapshot only. Never deploys, writes remote settings or changes Git.
import {readFile,writeFile,readdir,mkdir,copyFile,lstat} from "node:fs/promises";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {parseEnv} from "node:util";
import path from "node:path";
const root=process.cwd(),target=path.join(root,".tools/vercel-internal-20261126/source-"+Date.now());
await mkdir(target,{recursive:true});
const env=parseEnv(await readFile(".env.local","utf8"));
if(env.NEXT_PUBLIC_SUPABASE_URL!=="https://xukxyovhsfwpqpzlhsml.supabase.co")throw Error("Preview target is not approved Dev");
const secrets=Object.entries(env).filter(([k,v])=>!k.startsWith("NEXT_PUBLIC_")&&/KEY|TOKEN|SECRET|PASSWORD/.test(k)&&v.length>=12).map(([,v])=>v);
const accounts=JSON.parse(await readFile(".tools/runtime-dev-20261028/accounts.private.json","utf8"));
if(accounts.projectRef!=="xukxyovhsfwpqpzlhsml")throw Error("QA account target mismatch");
for(const a of Object.values(accounts.accounts))for(const v of [a.password,a.session?.access_token,a.session?.refresh_token])if(v)secrets.push(v);
const entries=[];
const excluded=new Set(["node_modules",".next",".cache",".tools",".logs",".venv","venv","__pycache__",".pytest_cache","tests",".git",".vercel"]);
async function include(relative){
 const absolute=path.resolve(root,relative);
 if(!absolute.startsWith(root+path.sep))throw Error("Unsafe source path");
 const info=await lstat(absolute);if(info.isSymbolicLink())throw Error("Source symlinks need review");
 if(info.isDirectory()){for(const name of await readdir(absolute)){if(excluded.has(name)||name.startsWith(".env")||/\.private\.|\.snapshot\.(?:json|txt)$|(?:^|-)state\.json$/i.test(name))continue;await include(path.join(relative,name));}return;}
 if(/\.(pyc|tsbuildinfo|pem|key|sql|zip|log)$/i.test(relative))return;
 const body=await readFile(absolute),text=body.toString("utf8");
 if(secrets.some(secret=>text.includes(secret)))throw Error("A private credential was detected in selected source; upload refused");
 const destination=path.join(target,relative);await mkdir(path.dirname(destination),{recursive:true});await copyFile(absolute,destination);
 entries.push({path:relative.replaceAll("\\","/"),bytes:body.length,sha256:createHash("sha256").update(body).digest("hex")});
}
for(const name of ["app","components","lib","api","python"])await include(name);
for(const name of ["public"])try{await include(name)}catch(error){if(error.code!=="ENOENT")throw error;}
for(const name of ["package.json","package-lock.json","next-env.d.ts","next.config.ts","postcss.config.mjs","tsconfig.json","proxy.ts","eslint.config.mjs","requirements.txt",".vercelignore","README.md","AGENTS.md"])await include(name);
const config=await readFile("deployment/vercel-internal-preview.json");await writeFile(path.join(target,"vercel.json"),config);entries.push({path:"vercel.json",bytes:config.length,sha256:createHash("sha256").update(config).digest("hex")});
await mkdir(path.join(target,".vercel"));await writeFile(path.join(target,".vercel/project.json"),JSON.stringify({projectId:"prj_FCgBllfRfhPVeMSJdEhlJoRf565x",orgId:"team_M2OlTq97KKoDLWslJ8whzYM8",projectName:"tradex-ai"}));
entries.sort((a,b)=>a.path.localeCompare(b.path));
const sourceHash=createHash("sha256").update(JSON.stringify(entries)).digest("hex");
const manifest={preparedAt:new Date().toISOString(),project:"tradex-ai",projectId:"prj_FCgBllfRfhPVeMSJdEhlJoRf565x",environment:"preview",branch:execFileSync("git",["branch","--show-current"],{encoding:"utf8"}).trim(),gitHead:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),containsUncommittedChanges:true,sourceHash,sourceDirectory:target,files:entries.length,entries,credentialValuesFound:0,privateResearchIncluded:false,environmentFilesIncluded:false,deployed:false};
await writeFile(".tools/vercel-internal-20261126/source-manifest.json",JSON.stringify(manifest,null,2));
console.log(JSON.stringify({project:manifest.project,environment:manifest.environment,sourceDirectory:target,sourceHash,files:entries.length,credentialValuesFound:0,deployed:false}));
