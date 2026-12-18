import test from "node:test";
import assert from "node:assert/strict";
import { localDatabase, localIdentity, qaIds } from "./local-database";
import { editorialFields, repositoryError } from "../lib/editorial";
import { ticketSettings, replyBody } from "../lib/support";
import { safeDestination, loginDestination } from "../lib/validation";
import { readFileSync } from "node:fs";
test("integrated content validates bounded text, ticker, rank and publication fields", () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    kind: "recommendation",
    title: "Apple watch points",
    body: "Review the price evidence carefully.",
    symbol: "aapl",
    category: "Technology",
    outlook: "neutral",
    risk: "Moderate",
    rank: "1",
    published: "on",
  }))
    f.set(k, v);
  assert.equal(editorialFields(f).symbol, "AAPL");
  assert.equal(editorialFields(f).published, true);
  for (const [key, value] of [
    ["symbol", "<script>"],
    ["kind", "users"],
    ["rank", "1.5"],
    ["body", "short"],
    ["risk", "Extreme"],
  ]) {
    const copy = new FormData();
    for (const [k, v] of f.entries()) copy.set(k, v);
    copy.set(key, value);
    assert.throws(() => editorialFields(copy));
  }
  f.set("kind", "insight");
  f.set("symbol", "");
  assert.equal(editorialFields(f).symbol, "");
  assert.match(repositoryError("42P01"), /setup required/i);
  assert.doesNotMatch(repositoryError("42501"), /sample records/);
  const s = new FormData();
  s.set("status", "resolved");
  s.set("priority", "High");
  assert.deepEqual(ticketSettings(s), { status: "resolved", priority: "High" });
  s.set("status", "delete");
  assert.throws(() => ticketSettings(s));
  s.set("reply", "hi");
  assert.equal(replyBody(s), "hi");
});
test("new routes remain safe login destinations and original auth entry points cannot become demo landing pages", () => {
  for (const path of ["/support", "/plans", "/recommendations", "/movers"]) {
    assert.equal(loginDestination(path, false), path);
    assert.equal(safeDestination(path), path);
  }
  assert.equal(loginDestination("/admin/support", false), "/dashboard");
  for (const path of [
    "app/page.tsx",
    "app/login/page.tsx",
    "app/signup/page.tsx",
    "app/pricing/page.tsx",
  ])
    assert.doesNotMatch(
      readFileSync(path, "utf8"),
      /DemoLanding|isolatedDemoDeployment|demo=\{demo\}/,
    );
  const member = readFileSync("components/member-upgrade.tsx", "utf8");
  assert.match(member, /nextCapacity/);
  assert.doesNotMatch(readFileSync("components/shell.tsx","utf8"), /MemberUpgrade/);
  assert.doesNotMatch(member, /demoPlan|updatePreview|signIn|password/);
});
test("prepared editorial/support SQL enforces publication, entitlements, ownership and admin-only mutations", async () => {
  const db = await localDatabase();
  try {
    await localIdentity(db, qaIds.admin);
    const insert = async (published: boolean, premium = false) =>
      (
        await db.query<{ id: string }>(
          "insert into editorial_entries(kind,title,body,category,published,premium,created_by) values('insight','Market context','A thoughtful editorial explanation.','Research',$1,$2,$3) returning id",
          [published, premium, qaIds.other],
        )
      ).rows[0].id;
    const draft = await insert(false),
      pub = await insert(true),
      premium = await insert(true, true);
    assert.equal(
      (
        await db.query<{ created_by: string }>(
          "select created_by from editorial_entries where id=$1",
          [pub],
        )
      ).rows[0].created_by,
      qaIds.admin,
      "author derived from authenticated identity",
    );
    await localIdentity(db, qaIds.member);
    assert.deepEqual(
      (
        await db.query<{ id: string }>("select id from editorial_entries")
      ).rows.map((r) => r.id),
      [pub],
    );
    assert.equal(
      (
        await db.query(
          "update editorial_entries set published=true where id=$1 returning id",
          [draft],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into editorial_entries(kind,title,body,category,created_by) values('insight','Forged admin','A forged editorial explanation.','Research',$1)",
        [qaIds.member],
      ),
    );
    assert.ok(premium);
    await localIdentity(db, qaIds.plus);
    assert.equal(
      (await db.query("select * from editorial_entries")).rows.length,
      2,
    );
    await db.exec("reset role");
    await db.query(
      "update memberships set current_period_end=now()-interval '1 day' where user_id=$1",
      [qaIds.plus],
    );
    assert.ok(premium);
    await localIdentity(db, qaIds.plus);
    assert.equal(
      (await db.query("select * from editorial_entries")).rows.length,
      1,
      "expired paid plan cannot read premium",
    );
    await localIdentity(db, qaIds.admin);
    await db.query("update editorial_entries set published=true where id=$1", [
      draft,
    ]);
    await assert.rejects(
      db.query("update editorial_entries set created_by=$1 where id=$2", [
        qaIds.member,
        draft,
      ]),
    );
    await localIdentity(db, qaIds.member);
    assert.equal(
      (await db.query("select * from editorial_entries")).rows.length,
      2,
    );
    const ticket = (
      await db.query<{ id: string }>(
        "select tradex_create_support_ticket('Chart question','Research','Explain the chart observation selector.') as id",
      )
    ).rows[0].id;
    assert.equal(
      (await db.query("select * from support_messages")).rows.length,
      1,
    );
    await assert.rejects(
      db.query("update support_tickets set priority='High' where id=$1", [
        ticket,
      ]),
    );
    await assert.rejects(
      db.query(
        "insert into support_messages(ticket_id,author_id,author_role,body) values($1,$2,'admin','Forged reply')",
        [ticket, qaIds.admin],
      ),
    );
    await localIdentity(db, qaIds.other);
    assert.equal(
      (await db.query("select * from support_tickets")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from support_messages")).rows.length,
      0,
    );
    await assert.rejects(
      db.query("select tradex_reply_support_ticket($1,'Unauthorized reply')", [
        ticket,
      ]),
    );
    await assert.rejects(
      db.query("select tradex_update_support_ticket($1,'resolved','High')", [
        ticket,
      ]),
    );
    await localIdentity(db, qaIds.admin);
    await db.query(
      "select tradex_reply_support_ticket($1,'Review the chart timeframe selector.')",
      [ticket],
    );
    await db.query(
      "select tradex_update_support_ticket($1,'resolved','High')",
      [ticket],
    );
    await localIdentity(db, qaIds.member);
    assert.equal(
      (await db.query<{ status: string }>("select status from support_tickets"))
        .rows[0].status,
      "resolved",
    );
    assert.equal(
      (await db.query("select * from support_messages")).rows.length,
      2,
    );
    await db.query(
      "select tradex_reply_support_ticket($1,'Thank you, a follow-up question.')",
      [ticket],
    );
    assert.equal(
      (await db.query<{ status: string }>("select status from support_tickets"))
        .rows[0].status,
      "open",
    );
    await assert.rejects(
      db.query("select tradex_login_notification_history()"),
    );
    await localIdentity(db, qaIds.admin);
    assert.deepEqual(
      (
        await db.query<{ history: unknown }>(
          "select tradex_login_notification_history() as history",
        )
      ).rows[0].history,
      [],
    );
    await localIdentity(db, "", "anon");
    await assert.rejects(db.query("select * from editorial_entries"));
    await assert.rejects(db.query("select * from support_tickets"));
    await assert.rejects(
      db.query(
        "select tradex_create_support_ticket('Anonymous','Research','An invalid anonymous request.')",
      ),
    );
  } finally {
    await db.close();
  }
});
