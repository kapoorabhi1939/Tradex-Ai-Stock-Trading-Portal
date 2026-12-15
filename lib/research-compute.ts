import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { researchRoot } from "./research-storage";

// A shared-volume lease bounds compute across processes, not just a browser tab.
// A crash leaves the lease closed for explicit operator recovery; never steal it by time alone.
export function acquireResearchCompute(root = researchRoot()) {
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const dir = path.join(root, "compute-active"), lease = randomUUID();
  try { mkdirSync(dir, { mode: 0o700 }); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return null;
    throw Error("Research storage is unavailable.");
  }
  try { writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ lease, pid: process.pid, startedAt: new Date().toISOString() }), { mode: 0o600, flag: "wx" }); }
  catch { throw Error("Research compute lease could not be saved."); }
  return () => {
    const owner = JSON.parse(readFileSync(path.join(dir, "owner.json"), "utf8"));
    if (owner.lease === lease) rmSync(dir, { recursive: true });
  };
}
