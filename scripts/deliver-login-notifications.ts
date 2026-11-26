// Manual server worker only. No public HTTP trigger, cron, or deployment is installed.
import { loadEnvConfig } from "@next/env";
async function main() {
  loadEnvConfig(process.cwd());
  try {
    const { deliverPendingLogins } =
      await import("../lib/login-notifications/outbox");
    const result = await deliverPendingLogins();
    // Counts/states only: never log contact details, identities, provider responses, or keys.
    console.log(JSON.stringify(result));
  } catch {
    console.error(
      "Login notification worker unavailable. Check server configuration and the unapplied outbox migration.",
    );
    process.exitCode = 1;
  }
}
void main();
