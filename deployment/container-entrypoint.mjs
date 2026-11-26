import { mkdir } from "node:fs/promises";

// Writable paths contain private state; the rest of the image can be read-only.
// Never clear research history or a previous compute lease automatically.
process.umask(0o077);
for (const dir of [".cache/tradex-agent-lab", ".cache/python-lab", ".next/cache"]) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
}
await import("../server.js");
