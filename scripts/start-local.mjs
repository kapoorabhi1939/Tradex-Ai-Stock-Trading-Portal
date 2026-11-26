// Normal real-auth local startup. No database/provisioning/provider probe occurs.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { validDevOrigin } from "./local-verification-network.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const devRef = "xukxyovhsfwpqpzlhsml";
const port = 3000;
const host = "127.0.0.1";
const verify = process.argv.slice(2).includes("--verify");

async function available() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", () =>
      reject(
        Error(
          "Port 3000 is occupied or unavailable. Stop its owner explicitly before starting TradeX.",
        ),
      ),
    );
    probe.listen({ host, port, exclusive: true }, resolve);
  });
  await new Promise((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve())),
  );
}

async function main() {
  if (process.argv.slice(2).some((arg) => arg !== "--verify"))
    throw Error("Usage: npm run dev:local -- [--verify]");
  process.env.NODE_ENV = "development";
  const require = createRequire(import.meta.url);
  const { loadEnvConfig } = require("@next/env");
  let envError = false;
  loadEnvConfig(
    root,
    true,
    {
      info() {},
      error() {
        envError = true;
      },
    },
    true,
  );
  if (envError)
    throw Error(
      "Local environment could not be read. Review the repository environment files privately.",
    );
  if (!validDevOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL))
    throw Error(
      "Startup refused: configure the verified TradeX Dev Supabase URL locally. No connection was attempted.",
    );
  if (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim())
    throw Error(
      "Startup refused: the local Supabase publishable key is missing.",
    );
  if (process.env.VERCEL || process.env.NETLIFY)
    throw Error("This launcher is for local development only.");
  await available();
  const childEnv = {
    ...process.env,
    NODE_ENV: "development",
    NEXT_TELEMETRY_DISABLED: "1",
    TRADEX_DEMO_DEPLOYMENT: "off",
    TRADEX_LOCAL_RUNTIME: "1",
    TRADEX_LOCAL_VERIFY: String(verify),
    LOGIN_NOTIFICATIONS_MODE: "off",
    LOGIN_NOTIFICATIONS_AUTHORIZED: "false",
    LOGIN_NOTIFICATIONS_STORAGE_ENABLED: "false",
    LOGIN_NOTIFICATIONS_RESEND_API_KEY: "",
    LOGIN_NOTIFICATIONS_WHATSAPP_TOKEN: "",
    TRADEX_PAYMENTS_ENABLED: "false",
    PAYMENTS_ENABLED: "false",
    PAYPAL_ENABLED: "false",
    STRIPE_ENABLED: "false",
    PAYPAL_CLIENT_SECRET: "",
    STRIPE_SECRET_KEY: "",
    TRADEX_TRADING_ENABLED: "false",
    TRADEX_QA_RUNTIME: "",
    TRADEX_QA_MISSING_SCHEMA: "",
    NODE_OPTIONS:
      "--import=" +
      pathToFileURL(path.join(root, "scripts/local-verification-network.mjs"))
        .href,
  };
  if (verify) {
    Object.assign(childEnv, {
      OPENAI_API_KEY: "",
      ANTHROPIC_API_KEY: "",
      TWELVE_DATA_API_KEY: "",
      TRADEX_AGENT_EXTERNAL_AUTHORIZED: "false",
      TRADEX_AGENT_OPENAI: "false",
      TRADEX_AGENT_TWELVE_DATA: "false",
      NODE_USE_ENV_PROXY: "0",
    });
    for (const name of [
      "HTTP_PROXY",
      "HTTPS_PROXY",
      "ALL_PROXY",
      "http_proxy",
      "https_proxy",
      "all_proxy",
    ])
      delete childEnv[name];
  }
  const child = spawn(
    process.execPath,
    [
      path.join(root, "node_modules/next/dist/bin/next"),
      "dev",
      "--hostname",
      host,
      "--port",
      String(port),
    ],
    {
      cwd: root,
      env: childEnv,
      windowsHide: true,
      detached: process.platform !== "win32",
      stdio: ["inherit", "pipe", "pipe"],
    },
  );
  let stopping = false;
  let ready = false;
  let output = "";
  let startupError = false;
  const stop = () => {
    if (stopping || child.exitCode !== null || !child.pid) return;
    stopping = true;
    if (process.platform === "win32") {
      // Only this spawned process tree; never look up or kill a port's owner.
      spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    } else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
    }
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.once(signal, stop);
  child.stdout.on("data", (data) => {
    output = (output + data.toString()).slice(-4000);
    if (
      !ready &&
      /Ready in|Ready on/.test(output.replace(/\x1b\[[0-9;]*m/g, ""))
    ) {
      ready = true;
      console.log(
        JSON.stringify({
          url: "http://127.0.0.1:3000",
          mode: verify
            ? "verification; provider requests disabled"
            : "local; configured providers retained",
          devProject: devRef,
        }),
      );
    }
  });
  child.stderr.on("data", () => {
    startupError = true;
  });
  child.once("error", () => {
    console.error("The local Next.js process could not start.");
    process.exitCode = 1;
  });
  child.once("close", (code) => {
    if (!ready && !stopping)
      console.error(
        "The local Next.js process stopped before readiness. Check local dependencies and the available port.",
      );
    else if (code && !stopping && startupError)
      console.error(
        "The local Next.js process stopped with an error. Review the local application diagnostics.",
      );
    process.exitCode = stopping ? 0 : (code ?? 1);
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
