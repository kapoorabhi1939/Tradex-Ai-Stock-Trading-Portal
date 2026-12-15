import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// Writable paths contain private state; the rest of the image can be read-only.
// Never clear research history or a previous compute lease automatically.
process.umask(0o077);
for (const dir of [".cache/tradex-agent-lab", ".cache/tradex-market", ".cache/python-lab", ".next/cache"]) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
}
if (process.env.TRADEX_RESEARCH_ENABLED === "true") {
  if (process.env.NODE_ENV !== "production" || process.env.TRADEX_RESEARCH_RUNTIME !== "self-hosted" ||
      process.env.TRADEX_RESEARCH_DATA_DIR !== "/app/.cache/tradex-agent-lab")
    throw Error("Hosted research requires the documented production Docker configuration.");
  const mounts = await readFile("/proc/self/mountinfo", "utf8");
  if (!mounts.split("\n").some(line => line.split(" ")[4] === process.env.TRADEX_RESEARCH_DATA_DIR))
    throw Error("Hosted research requires a dedicated persistent research volume.");
  const probe = process.env.TRADEX_RESEARCH_DATA_DIR + "/.startup-" + randomUUID();
  await writeFile(probe, "storage-ready", { flag: "wx", mode: 0o600 });
  await unlink(probe);
}
await import("../server.js");
