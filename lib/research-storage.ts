import path from "node:path";
import { randomUUID } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, rmSync } from "node:fs";
import { scopedResearchDirectory } from "./agent-preview/account-scope";
import { writeLocalJson } from "./agent-preview/local-checkpoint";

export const researchRoot = () => path.resolve(process.env.TRADEX_RESEARCH_DATA_DIR || ".cache/tradex-agent-lab");
export const researchTools = ["fixture", "study", "discovery", "python", "index", "terminal"] as const;
export type ResearchTool = typeof researchTools[number];
export type HistoryItem = { id: string; tool: ResearchTool; createdAt: string; label: string; simulated: boolean };
export type HistoryEntry = HistoryItem & { result: unknown };
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

function directory(scope: string, root: string) {
  const dir = path.join(scopedResearchDirectory(root, scope), "history");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}
function filename(tool: ResearchTool, id: string) {
  if (!researchTools.includes(tool) || !idPattern.test(id)) throw Error("Invalid history selection.");
  return tool + "-" + id + ".json";
}
export function readResearchHistory(scope: string, tool: ResearchTool, id: string, root = researchRoot()): HistoryEntry {
  const file = path.join(directory(scope, root), filename(tool, id));
  const info = lstatSync(file);
  if (!info.isFile() || info.isSymbolicLink() || info.size > 2_000_000) throw Error("Invalid research artifact.");
  const entry = JSON.parse(readFileSync(file, "utf8")) as HistoryEntry;
  if (entry.id !== id || entry.tool !== tool) throw Error("Invalid research artifact.");
  return entry;
}

function readHistorySummary(file: string): HistoryItem | null {
  const info = lstatSync(file);
  if (!info.isFile() || info.size > 2_000_000) return null;
  const fd = openSync(file, "r");
  try {
    // Both existing and new artifacts place these bounded fields before result.
    // Avoid loading entire research reports just to display or prune summaries.
    const bytes = Buffer.alloc(2048);
    const length = readSync(fd, bytes);
    const prefix = bytes.subarray(0, length).toString("utf8");
    const boundary = prefix.indexOf(',"result":');
    if (boundary < 0) return null;
    const summary = JSON.parse(prefix.slice(0, boundary) + "}") as HistoryItem;
    return filename(summary.tool, summary.id) === path.basename(file) &&
      typeof summary.label === "string" && typeof summary.createdAt === "string" &&
      typeof summary.simulated === "boolean" ? summary : null;
  } finally {
    closeSync(fd);
  }
}

export function listResearchHistory(scope: string, root = researchRoot()): HistoryItem[] {
  const dir = directory(scope, root);
  const summaries = [];
  for (const name of readdirSync(dir)) {
    if (!/^(fixture|study|discovery|python|index|terminal)-[a-f0-9-]{36}\.json$/.test(name)) continue;
    try {
      const summary = readHistorySummary(path.join(dir, name));
      if (summary) summaries.push(summary);
    } catch {
      // A malformed or concurrently pruned artifact must not hide the account's other runs.
    }
  }
  return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export function saveResearchHistory(scope: string, tool: ResearchTool, label: string, simulated: boolean, result: unknown, root = researchRoot()) {
  const entry: HistoryEntry = { id: randomUUID(), tool, label: label.slice(0, 120), simulated, createdAt: new Date().toISOString(), result };
  if (Buffer.byteLength(JSON.stringify(entry)) > 2_000_000) throw Error("Research artifact exceeds the storage limit.");
  const dir = directory(scope, root);
  writeLocalJson(path.join(dir, filename(tool, entry.id)), entry);
  // Bounded retention: 20 artifacts per tool/account. Checkpoints and budgets are never pruned.
  for (const old of listResearchHistory(scope, root).filter(e => e.tool === tool).slice(20))
    rmSync(path.join(dir, filename(tool, old.id)));
  return entry.id;
}
