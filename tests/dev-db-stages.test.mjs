import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assertStageInventory} from '../scripts/dev-db-stages.mjs';
import {assertReadOnlySQL} from '../scripts/dev-db-policy.mjs';
const expected=JSON.parse(readFileSync('.tools/tradex-dev-db/stage-expectations.json','utf8'));
test('all four exact stage expectations are accepted with RLS and zero account/data rows',()=>{
 for(const n of [2,3,4,5]){assert.doesNotThrow(()=>assertStageInventory(structuredClone(expected[n]),expected[n]));assert.ok(expected[n].tables.every(x=>x.rls));assert.ok(Object.values(expected[n].row_counts).every(x=>x===0));}
});
test('stage inventory rejects schema, RLS, PUBLIC EXECUTE, MAINTAIN, column and ownership drift',()=>{
 for(const mutate of [x=>x.tables[0].rls=false,x=>x.columns[0].not_null=!x.columns[0].not_null,x=>x.policies.pop(),x=>x.functions.find(f=>f.name==='tradex_seed_role').public_execute=true,x=>x.functions[0].owner_inherited_by_clients=true,x=>x.table_privileges.find(p=>p.table_name==='daily_calls'&&p.role_name==='authenticated'&&p.privilege==='MAINTAIN').granted=true,x=>x.column_privileges.find(p=>p.table_name==='user_roles'&&p.role_name==='authenticated'&&p.privilege==='UPDATE').granted=true]){
  const actual=structuredClone(expected[5]);mutate(actual);assert.throws(()=>assertStageInventory(actual,expected[5]),/mismatch/);
 }
});
test('post-M3 M2 verifier changes exactly the intended admin predicate expectation',()=>{
 const parse=f=>JSON.parse(readFileSync(f,'utf8').match(/expected_functions AS \(SELECT \* FROM jsonb_to_recordset\(\$spec\$([\s\S]*?)\$spec\$/)[1]);
 const before=parse('docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql'),after=parse('docs/TRADEX_DEV_MIGRATION_2_POST_M3_VERIFY.sql');assert.equal(before.length,15);assert.equal(after.length,15);
 for(let i=0;i<before.length;i++){if(before[i].signature==='public.tradex_is_admin()'){const b=structuredClone(before[i]);b.body_hash=after[i].body_hash;assert.deepEqual(b,after[i]);assert.notEqual(before[i].body_hash,after[i].body_hash);}else assert.deepEqual(before[i],after[i]);}
});
test('every stage and batch diagnostic is strictly read-only',()=>{
 for(const f of ['docs/TRADEX_DEV_MIGRATION_2_POST_M3_VERIFY.sql','scripts/dev-db-sql/batch-security.sql',...[2,3,4,5].map(n=>'scripts/dev-db-sql/stage-'+n+'-inventory.sql')])assert.equal(assertReadOnlySQL(readFileSync(f,'utf8')),true);
});
