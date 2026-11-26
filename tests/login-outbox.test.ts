import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

test("unapplied login outbox SQL enforces durable deduplication, throttle, channel leases and retry limits in an isolated test database", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role service_role bypassrls;",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/202610200001_login_notification_outbox.sql",
        "utf8",
      ),
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(() =>
        db.query("select * from public.tradex_login_events"),
      );
      await assert.rejects(() =>
        db.query(
          "select public.tradex_enqueue_login_notification($1,$2,now())",
          ["a".repeat(64), "b".repeat(64)],
        ),
      );
      await assert.rejects(() =>
        db.query(
          "select * from public.tradex_claim_login_notifications(array['email'])",
        ),
      );
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    const enqueue = async (key: string, actor: string) =>
      (
        await db.query<{ ok: boolean }>(
          "select public.tradex_enqueue_login_notification($1,$2,now()) as ok",
          [key, actor],
        )
      ).rows[0].ok;
    assert.equal(await enqueue("a".repeat(64), "b".repeat(64)), true);
    assert.equal(
      await enqueue("a".repeat(64), "b".repeat(64)),
      false,
      "session replay rejected",
    );
    assert.equal(
      await enqueue("c".repeat(64), "b".repeat(64)),
      false,
      "new same-user session throttled",
    );
    assert.equal(
      await enqueue("d".repeat(64), "e".repeat(64)),
      true,
      "different verified actor permitted",
    );
    assert.equal(
      (
        await db.query<{ count: number }>(
          "select count(*)::int as count from public.tradex_login_deliveries",
        )
      ).rows[0].count,
      4,
    );
    type Lease = {
      id: string;
      lease_token: string;
      channel: string;
      event_key: string;
    };
    const emails = (
      await db.query<Lease>(
        "select * from public.tradex_claim_login_notifications(array['email'])",
      )
    ).rows;
    assert.equal(emails.length, 2);
    assert.ok(emails.every((l) => l.channel === "email"));
    assert.equal(
      (
        await db.query(
          "select * from public.tradex_claim_login_notifications(array['email'])",
        )
      ).rows.length,
      0,
      "simultaneous worker cannot reclaim active lease",
    );
    const lease = emails[0];
    const settle = async (
      token: string,
      result: string,
      provider: string | null,
      reason: string | null,
    ) =>
      (
        await db.query<{ ok: boolean }>(
          "select public.tradex_finish_login_notification($1,$2,$3,$4,$5) as ok",
          [lease.id, token, result, provider, reason],
        )
      ).rows[0].ok;
    assert.equal(
      await settle(
        "00000000-0000-0000-0000-000000000001",
        "submitted",
        "provider-id",
        null,
      ),
      false,
    );
    assert.equal(
      await settle(lease.lease_token, "retry", null, "provider_unavailable"),
      true,
    );
    assert.equal(
      await settle(lease.lease_token, "submitted", "provider-id", null),
      false,
      "stale callback cannot overwrite a retry",
    );
    await db.query(
      "update public.tradex_login_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",
      [lease.id],
    );
    const second = (
      await db.query<Lease>(
        "select * from public.tradex_claim_login_notifications(array['email'])",
      )
    ).rows.find((l) => l.id === lease.id)!;
    assert.ok(second);
    await db.query(
      "select public.tradex_finish_login_notification($1,$2,'retry',null,'provider_unavailable')",
      [second.id, second.lease_token],
    );
    await db.query(
      "update public.tradex_login_deliveries set next_attempt_at=now()-interval '1 second' where id=$1",
      [lease.id],
    );
    const third = (
      await db.query<Lease>(
        "select * from public.tradex_claim_login_notifications(array['email'])",
      )
    ).rows.find((l) => l.id === lease.id)!;
    await db.query(
      "select public.tradex_finish_login_notification($1,$2,'retry',null,'provider_unavailable')",
      [third.id, third.lease_token],
    );
    const exhausted = (
      await db.query<{ state: string; attempts: number }>(
        "select state,attempts from public.tradex_login_deliveries where id=$1",
        [lease.id],
      )
    ).rows[0];
    assert.deepEqual(exhausted, { state: "failed", attempts: 3 });
    const wa = (
      await db.query<Lease>(
        "select * from public.tradex_claim_login_notifications(array['whatsapp'])",
      )
    ).rows;
    assert.equal(wa.length, 2);
    await db.query(
      "update public.tradex_login_deliveries set lease_until=now()-interval '1 second' where channel='whatsapp'",
    );
    assert.equal(
      (
        await db.query(
          "select * from public.tradex_claim_login_notifications(array['whatsapp'])",
        )
      ).rows.length,
      0,
      "ambiguous WhatsApp worker crashes are not replayed",
    );
    assert.equal(
      (
        await db.query<{ count: number }>(
          "select count(*)::int as count from public.tradex_login_deliveries where channel='whatsapp' and state='failed' and error_code='ambiguous_result'",
        )
      ).rows[0].count,
      2,
    );
    const remaining = emails[1];
    assert.equal(
      (
        await db.query<{ ok: boolean }>(
          "select public.tradex_finish_login_notification($1,$2,'submitted','accepted-id',null) as ok",
          [remaining.id, remaining.lease_token],
        )
      ).rows[0].ok,
      true,
    );
    assert.equal(
      (
        await db.query<{ state: string }>(
          "select state from public.tradex_login_deliveries where id=$1",
          [remaining.id],
        )
      ).rows[0].state,
      "submitted",
      "provider acceptance is not falsely called delivered/Sent",
    );
  } finally {
    await db.close();
  }
});
