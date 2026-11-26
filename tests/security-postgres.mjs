// Creates a new loopback-only PostgreSQL cluster for tests; never reads .env files.
import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import net from "node:net";
import pg from "pg";
export async function isolatedSecurityPostgres() {
  const root = process.cwd(),
    base = path.resolve(root, ".tools/security-postgres", randomUUID());
  if (!base.startsWith(path.join(root, ".tools") + path.sep))
    throw Error("Unsafe test cluster path");
  await mkdir(base, { recursive: true });
  const data = path.join(base, "data"),
    password = randomBytes(24).toString("hex");
  const passwordFile = path.join(base, "database.private");
  await writeFile(passwordFile, password);
  const bin = path.join(
    root,
    ".tools/pg17-runtime/node_modules/@embedded-postgres/windows-x64/native/bin",
  );
  const run = (name, args) => {
    const r = spawnSync(path.join(bin, name + ".exe"), args, {
      encoding: "utf8",
      stdio: "ignore",
      windowsHide: true,
      env: { ...process.env, PGOPTIONS: "" },
    });
    if (r.status !== 0)
      throw Error(
        "Isolated PostgreSQL " + name + " failed; private diagnostics withheld",
      );
  };
  run("initdb", [
    "-D",
    data,
    "-U",
    "postgres",
    "--pwfile",
    passwordFile,
    "--auth-host=scram-sha-256",
    "--auth-local=trust",
    "--encoding=UTF8",
    "--locale=C",
  ]);
  const listener = net.createServer();
  await new Promise((r) => listener.listen(0, "127.0.0.1", r));
  const port = listener.address().port;
  await new Promise((r) => listener.close(r));
  run("pg_ctl", [
    "-D",
    data,
    "-l",
    path.join(base, "postgres.log"),
    "-o",
    `-h 127.0.0.1 -p ${port} -c max_connections=80 -c timezone=UTC -c log_statement=none -c log_min_error_statement=panic`,
    "-w",
    "start",
  ]);
  const config = {
    host: "127.0.0.1",
    port,
    database: "postgres",
    user: "postgres",
    password,
    ssl: false,
    connectionTimeoutMillis: 5000,
  };
  const owner = new pg.Pool({ ...config, max: 2 }),
    sessions = new pg.Pool({ ...config, max: 40 });
  async function session(role, userId, sql, values = []) {
    if (!["authenticated", "anon", "service_role"].includes(role))
      throw Error("Invalid test role");
    const c = await sessions.connect();
    try {
      await c.query("reset role");
      await c.query("select set_config('request.jwt.claim.sub',$1,false)", [
        userId ?? "",
      ]);
      await c.query("set role " + role);
      return await c.query(sql, values);
    } finally {
      c.release();
    }
  }
  return {
    owner,
    session,
    base,
    async close() {
      await sessions.end();
      await owner.end();
      run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
    },
  };
}
