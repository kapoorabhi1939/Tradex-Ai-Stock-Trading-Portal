export const APPROVED_DEV_REF='xukxyovhsfwpqpzlhsml';
export function assertApprovedTarget(localUrl,productionUrl){
 const target=new URL(localUrl);if(target.protocol!=='https:'||target.hostname!==APPROVED_DEV_REF+'.supabase.co'||target.username||target.password)throw Error('Approved Dev target mismatch; no connection attempted.');
 if(productionUrl&&new URL(productionUrl).hostname===target.hostname)throw Error('Production target collision; connection refused.');
 return APPROVED_DEV_REF;
}
export function sqlStatements(sql){
 const result=[];let part='',i=0;
 while(i<sql.length){
  const ch=sql[i],next=sql[i+1];
  if(ch==='-'&&next==='-'){i+=2;while(i<sql.length&&sql[i]!=='\n')i++;part+=' ';continue;}
  if(ch==='/'&&next==='*'){let depth=1;i+=2;while(i<sql.length&&depth){if(sql[i]==='/'&&sql[i+1]==='*'){depth++;i+=2;}else if(sql[i]==='*'&&sql[i+1]==='/'){depth--;i+=2;}else i++;}if(depth)throw Error('Unterminated SQL comment');part+=' ';continue;}
  if(ch==="'"||ch==='"'){const quote=ch;i++;let closed=false;while(i<sql.length){if(sql[i]===quote){if(sql[i+1]===quote){i+=2;continue;}i++;closed=true;break;}i++;}if(!closed)throw Error('Unterminated SQL quote');part+=' quoted ';continue;}
  if(ch==='$'){const marker=sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/)?.[0];if(marker){const end=sql.indexOf(marker,i+marker.length);if(end<0)throw Error('Unterminated SQL dollar quote');i=end+marker.length;part+=' quoted ';continue;}}
  if(ch===';'){if(part.trim())result.push(part.trim());part='';i++;continue;}
  part+=ch;i++;
 }
 if(part.trim())result.push(part.trim());return result;
}
export function assertReadOnlySQL(sql){
 const statements=sqlStatements(sql);
 if(statements.length<3||!/^BEGIN TRANSACTION(?: ISOLATION LEVEL REPEATABLE READ)? READ ONLY$/i.test(statements[0])||!/^ROLLBACK$/i.test(statements.at(-1)))throw Error('Read-only transaction wrapper required.');
 for(const statement of statements.slice(1,-1)){
  if(/^SET LOCAL (?:statement_timeout|lock_timeout|search_path)\s*=\s*(?:quoted|pg_catalog)$/i.test(statement))continue;
  if(!/^(?:SELECT|WITH)\b/i.test(statement))throw Error('Only catalog SELECTs and approved local settings are permitted.');
  if(/\b(?:INSERT|UPDATE|DELETE|MERGE|ALTER|CREATE|DROP|TRUNCATE|GRANT|REVOKE|COMMIT|CALL|COPY|DO)\b/i.test(statement))throw Error('Write-capable SQL is not permitted.');
 }
 return true;
}
