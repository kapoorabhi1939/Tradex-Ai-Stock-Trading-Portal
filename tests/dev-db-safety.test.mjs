import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {assertApprovedTarget,assertReadOnlySQL,sqlStatements} from '../scripts/dev-db-policy.mjs';
test('pinned project accepts only the approved HTTPS Dev host',()=>{
 assert.equal(assertApprovedTarget('https://xukxyovhsfwpqpzlhsml.supabase.co'),'xukxyovhsfwpqpzlhsml');
 for(const url of ['https://production-ref.supabase.co','http://xukxyovhsfwpqpzlhsml.supabase.co','https://xukxyovhsfwpqpzlhsml.supabase.co.attacker.test','https://user:secret@xukxyovhsfwpqpzlhsml.supabase.co'])assert.throws(()=>assertApprovedTarget(url));
 assert.throws(()=>assertApprovedTarget('https://xukxyovhsfwpqpzlhsml.supabase.co','https://xukxyovhsfwpqpzlhsml.supabase.co'));
});
test('read-only policy rejects write, repair, transaction escape and changing read-only mode',()=>{
 for(const sql of [
 'SELECT 1;',
 'BEGIN TRANSACTION READ ONLY; SELECT 1; COMMIT;',
 'BEGIN TRANSACTION READ ONLY; SELECT 1; COMMIT; UPDATE public.profiles SET display_name=1; ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; SET TRANSACTION READ WRITE; SELECT 1; ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; SET LOCAL default_transaction_read_only=off; SELECT 1; ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; WITH deleted AS (DELETE FROM public.profiles RETURNING *) SELECT * FROM deleted; ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; CALL public.admin_set_membership(); ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; DO $$BEGIN DELETE FROM profiles;END$$; ROLLBACK;',
 'BEGIN TRANSACTION READ ONLY; REVOKE MAINTAIN ON public.profiles FROM authenticated; ROLLBACK;',
 ])assert.throws(()=>assertReadOnlySQL(sql));
});
test('parser handles semicolons in strings, dollar specs and nested comments',()=>{
 const sql="-- comment\nBEGIN TRANSACTION READ ONLY;SET LOCAL statement_timeout='15s';/*one /*two*/ one*/ WITH x AS(SELECT $spec$[\";COMMIT;\"]$spec$::jsonb) SELECT 'it''s ;safe' FROM x; ROLLBACK;";
 assert.equal(assertReadOnlySQL(sql),true);assert.equal(sqlStatements(sql).length,4);
});
test('approved source verifiers remain read-only and check MAINTAIN and PostgreSQL-independent NOT NULL',()=>{
 for(const file of ['scripts/dev-db-sql/hardening-data.sql','scripts/dev-db-sql/hardening-invariants.sql','scripts/dev-db-sql/hardening-runtime-settings.sql','docs/TRADEX_AI_HARDENING_VERIFY.sql','docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql','docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql','docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql','scripts/dev-db-sql/probe.sql','scripts/dev-db-sql/catalog.sql','scripts/dev-db-sql/history.sql','scripts/dev-db-sql/history-security.sql'])assert.equal(assertReadOnlySQL(readFileSync(file,'utf8')),true);
 const m2=readFileSync('docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql','utf8');const spec=JSON.parse(m2.match(/expected_constraints AS \(SELECT \* FROM jsonb_to_recordset\(\$spec\$([\s\S]*?)\$spec\$/)[1]);
 assert.equal(spec.some(c=>c.kind==='n'),false);assert.equal(spec.length,38);assert.match(m2,/a\.attnotnull=e\.not_null/);assert.match(m2,/MAINTAIN/);
});
