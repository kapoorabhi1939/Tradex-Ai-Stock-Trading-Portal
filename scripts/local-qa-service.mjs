// LOCAL QA ONLY: explicitly invoked test service, never imported by application code.
import { createServer } from "node:http";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { localDatabase, qaIds } from "../tests/local-database.ts";
if (
  process.env.TRADEX_QA_RUNTIME !== "loopback" ||
  process.env.NODE_ENV === "production"
)
  throw Error("Local QA service requires explicit development opt-in.");
const missingSchema = process.env.TRADEX_QA_MISSING_SCHEMA === "true";
const includeHardening =
  !missingSchema && process.env.TRADEX_QA_INCLUDE_HARDENING !== "false";
const port = Number(process.env.TRADEX_QA_PORT ?? 54329);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid local QA port");
const base = "http://127.0.0.1:" + port;
const db = await localDatabase({
  includeNew: !missingSchema,
  includeHardening,
});
if (missingSchema)
  await db.exec("drop table public.daily_calls");
const users = new Map(
  Object.entries(qaIds).map(([name, id]) => [
    name + "@local.test",
    {
      id,
      email: name + "@local.test",
      aud: "authenticated",
      role: "authenticated",
      app_metadata: { provider: "email" },
      user_metadata: { display_name: "Local QA " + name },
      created_at: new Date().toISOString(),
      email_confirmed_at: new Date().toISOString(),
    },
  ]),
);
const secret = randomUUID(),
  refresh = new Map();
const encode = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
function session(user) {
  const now = Math.floor(Date.now() / 1000),
    data =
      encode({ alg: "HS256", typ: "JWT" }) +
      "." +
      encode({
        sub: user.id,
        email: user.email,
        role: "authenticated",
        aud: "authenticated",
        iss: base + "/auth/v1",
        iat: now,
        exp: now + 3600,
        session_id: randomUUID(),
      });
  const token =
    data + "." + createHmac("sha256", secret).update(data).digest("base64url");
  const refreshToken = randomUUID();
  refresh.set(refreshToken, user);
  return {
    access_token: token,
    refresh_token: refreshToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    user,
  };
}
function tokenUser(token) {
  try {
    const [a, b, signature] = token.split("."),
      expected = createHmac("sha256", secret)
        .update(a + "." + b)
        .digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(expected, actual))
      return null;
    const payload = JSON.parse(Buffer.from(b, "base64url"));
    if (
      payload.exp < Date.now() / 1000 ||
      payload.role !== "authenticated" ||
      payload.aud !== "authenticated" ||
      payload.iss !== base + "/auth/v1"
    )
      return null;
    return [...users.values()].find((u) => u.id === payload.sub) ?? null;
  } catch {
    return null;
  }
}
const tables = new Set([
  "profiles",
  "watchlists",
  "watchlist_items",
  "portfolio_holdings",
  "alert_rules",
  "triggered_alerts",
  "memberships",
  "membership_transactions",
  "ai_usage",
  "ai_forecasts",
  "ai_generation_claims",
  "ai_quota_accounts",
  "ai_forecast_reservations",
  "ai_security_policy",
  "user_roles",
  "tradex_admins",
  "membership_audit_log",
  "tradex_login_events",
  "tradex_login_deliveries",
  "editorial_entries",
  "support_tickets",
  "support_messages",
  "daily_calls",
]);
const functions = new Set([
  "tradex_is_admin",
  "admin_overview",
  "admin_users",
  "admin_memberships",
  "admin_membership_transactions",
  "admin_ai_status",
  "admin_analytics",
  "admin_set_membership",
  "tradex_create_support_ticket",
  "tradex_reply_support_ticket",
  "tradex_update_support_ticket",
  "tradex_login_notification_history",
  "claim_ai_generation",
  "release_ai_generation",
  "record_ai_forecast",
  "tradex_ai_reserve",
  "tradex_ai_start",
  "tradex_ai_complete",
  "tradex_ai_fail",
  "tradex_ai_budget_status",
]);
const tableFunctions = new Set([
  "admin_users",
  "admin_memberships",
  "admin_membership_transactions",
]);
const identifier = (v) => {
  if (!/^[a-z_][a-z_0-9]*$/i.test(v))
    throw Error("Invalid local test identifier");
  return '"' + v + '"';
};
let chain = Promise.resolve();
const server = createServer((req, res) => {
  chain = chain
    .then(async () => {
      res.setHeader("Content-Type", "application/json");
      const origin = req.headers.origin;
      if (
        [
          "http://127.0.0.1:3000",
          "http://127.0.0.1:3100",
          "http://localhost:3000",
          "http://localhost:3100",
        ].includes(origin)
      )
        res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader(
        "Access-Control-Allow-Headers",
        "authorization,apikey,content-type,x-client-info,prefer",
      );
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET,HEAD,POST,PATCH,DELETE,OPTIONS",
      );
      const send = (code, data) => {
        res.writeHead(code);
        res.end(JSON.stringify(data));
      };
      if (req.method === "OPTIONS") return send(204, null);
      let body = {};
      try {
        let raw = "";
        for await (const part of req) raw += part;
        if (raw) body = JSON.parse(raw);
      } catch {
        return send(400, { message: "Invalid local QA body" });
      }
      const url = new URL(req.url, base);
      const user = tokenUser(
        (req.headers.authorization ?? "").replace(/^Bearer /, ""),
      );
      try {
        if (url.pathname === "/health")
          return send(200, {
            localOnly: true,
            simulatedAuth: true,
            database: "isolated-pglite",
            migrations: includeHardening ? 6 : missingSchema ? 4 : 5,
            hardening: includeHardening,
          });
        if (url.pathname.startsWith("/auth/v1/")) {
          if (url.pathname.endsWith("/token")) {
            const found =
              url.searchParams.get("grant_type") === "refresh_token"
                ? refresh.get(body.refresh_token)
                : users.get(body.email);
            if (!found)
              return send(400, {
                error: "invalid_grant",
                error_description: "Local QA account not found",
              });
            return send(200, session(found));
          }
          if (url.pathname.endsWith("/user"))
            return user
              ? send(200, user)
              : send(401, { message: "Local QA session required" });
          if (url.pathname.endsWith("/logout")) return send(200, {});
          if (url.pathname.endsWith("/signup")) {
            if (!body.email?.endsWith("@local.test"))
              return send(400, {
                message: "Only synthetic local.test accounts are allowed",
              });
            await db.exec("reset role");
            const account = {
              id: randomUUID(),
              email: body.email,
              aud: "authenticated",
              role: "authenticated",
              app_metadata: { provider: "email" },
              user_metadata: body.data ?? {},
              created_at: new Date().toISOString(),
            };
            await db.query(
              "insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",
              [
                account.id,
                account.email,
                JSON.stringify(account.user_metadata),
              ],
            );
            users.set(account.email, account);
            return send(200, { user: account });
          }
          return send(404, {
            message: "Local QA auth endpoint not implemented",
          });
        }
        if (!url.pathname.startsWith("/rest/v1/")) return send(404, {});
        await db.exec(
          "reset role;set role " + (user ? "authenticated" : "anon"),
        );
        await db.query(
          "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.email',$2,false),set_config('request.jwt.claim.role',$3,false)",
          [user?.id ?? "", user?.email ?? "", user ? "authenticated" : "anon"],
        );
        const path = url.pathname.slice("/rest/v1/".length);
        if (path.startsWith("rpc/")) {
          const fn = path.slice(4);
          if (!functions.has(fn))
            return send(404, {
              code: "PGRST202",
              message: "Local QA RPC unavailable",
            });
          const keys = Object.keys(body),
            params = keys.map((k, i) => identifier(k) + "=>$" + (i + 1));
          const result = await db.query(
            "select * from public." +
              identifier(fn) +
              "(" +
              params.join(",") +
              ")",
            keys.map((k) => body[k]),
          );
          return send(
            200,
            tableFunctions.has(fn)
              ? result.rows
              : (result.rows[0]?.[fn] ?? null),
          );
        }
        if (!tables.has(path))
          return send(404, {
            code: "PGRST205",
            message: "Local QA table unavailable",
          });
        const values = [],
          where = [];
        const param = (v) => {
          values.push(v);
          return "$" + values.length;
        };
        for (const [key, value] of url.searchParams) {
          // PostgREST adds a columns projection for array inserts/upserts.
          // This fixture already validates the consistent keys in every row.
          if (req.method === "POST" && key === "columns") continue;
          if (
            ["select", "order", "limit", "offset", "on_conflict"].includes(key)
          )
            continue;
          const split = value.indexOf("."),
            op = value.slice(0, split),
            val = value.slice(split + 1);
          if (op === "eq") where.push(identifier(key) + "=" + param(val));
          else if (op === "gt") where.push(identifier(key) + ">" + param(val));
          else if (op === "in") {
            const items = val.replace(/^\(|\)$/g, "").split(",");
            where.push(
              identifier(key) +
                " in (" +
                items.map((v) => param(v.replace(/^"|"$/g, ""))).join(",") +
                ")",
            );
          } else throw Error("Unsupported local QA filter");
        }
        const whereSql = where.length ? " where " + where.join(" and ") : "";
        let sql;
        if (req.method === "GET" || req.method === "HEAD") {
          const fields = url.searchParams.get("select") ?? "*";
          sql =
            "select " +
            (fields === "*"
              ? "*"
              : fields.split(",").map(identifier).join(",")) +
            " from public." +
            identifier(path) +
            whereSql;
          const order = url.searchParams.get("order");
          if (order)
            sql +=
              " order by " +
              order
                .split(",")
                .map((v) => {
                  const [key, direction] = v.split(".");
                  return (
                    identifier(key) + (direction === "desc" ? " desc" : " asc")
                  );
                })
                .join(",");
          sql +=
            " limit " +
            Math.min(Number(url.searchParams.get("limit") ?? 2000), 2000);
        } else if (req.method === "POST") {
          const rows = Array.isArray(body) ? body : [body];
          if (!rows.length) return send(201, []);
          const keys = Object.keys(rows[0]);
          if (
            rows.some(
              (row) =>
                Object.keys(row).length !== keys.length ||
                keys.some((key) => !Object.hasOwn(row, key)),
            )
          )
            throw Error("Unsupported mixed local QA insert fields");
          sql =
            "insert into public." +
            identifier(path) +
            "(" +
            keys.map(identifier).join(",") +
            ") values" +
            rows
              .map((row) => "(" + keys.map((k) => param(row[k])).join(",") + ")")
              .join(",");
          if (req.headers.prefer?.includes("resolution=ignore-duplicates"))
            sql += " on conflict do nothing";
          else if (req.headers.prefer?.includes("resolution=merge-duplicates")) {
            const target = url.searchParams.get("on_conflict")?.split(",") ?? ["id"];
            const updates = keys;
            sql += " on conflict (" + target.map(identifier).join(",") + ") ";
            sql += updates.length
              ? "do update set " +
                updates
                  .map((key) => identifier(key) + "=excluded." + identifier(key))
                  .join(",")
              : "do nothing";
          }
          sql += " returning *";
        } else if (req.method === "PATCH") {
          const keys = Object.keys(body);
          sql =
            "update public." +
            identifier(path) +
            " set " +
            keys.map((k) => identifier(k) + "=" + param(body[k])).join(",") +
            whereSql +
            " returning *";
        } else if (req.method === "DELETE")
          sql =
            "delete from public." +
            identifier(path) +
            whereSql +
            " returning *";
        else return send(405, {});
        if (
          (req.method === "GET" || req.method === "HEAD") &&
          req.headers.prefer?.includes("count=exact")
        ) {
          const count = await db.query(
            "select count(*) total from public." + identifier(path) + whereSql,
            values,
          );
          res.setHeader("Content-Range", "*/" + count.rows[0].total);
        }
        const result = await db.query(sql, values);
        if (req.method === "HEAD") return send(200, null);
        if (req.headers.accept?.includes("application/vnd.pgrst.object+json"))
          return result.rows.length === 1
            ? send(req.method === "POST" ? 201 : 200, result.rows[0])
            : send(406, {
                code: "PGRST116",
                details: "0 rows",
                message: "JSON object requested",
              });
        return send(req.method === "POST" ? 201 : 200, result.rows);
      } catch (error) {
        const missing = ["42P01", "42883"].includes(error.code);
        return send(missing ? 404 : error.code === "42501" ? 403 : 400, {
          code: missing
            ? error.code === "42P01"
              ? "PGRST205"
              : "PGRST202"
            : (error.code ?? "QA_ERROR"),
          message: "Isolated local QA operation failed",
        });
      }
    })
    .catch(() => {
      res.writeHead(500);
      res.end("{}");
    });
});
server.listen(port, "127.0.0.1", () =>
  console.log(
    "Isolated QA database/auth service ready on loopback:" +
      port +
      "; " +
      (includeHardening ? "six migrations" : "legacy/missing-schema fixture") +
      "; simulated authentication, no hosted connection.",
  ),
);
