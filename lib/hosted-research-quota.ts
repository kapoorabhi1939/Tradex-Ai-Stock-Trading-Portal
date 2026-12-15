import { createHash } from "node:crypto";
export type ResearchRPC = (name: string, args: Record<string, unknown>) => Promise<unknown>;

// One admitted workflow attempt consumes one existing monthly AI allowance.
// Reopening an artifact is free. A deliberate resume is a new, metered attempt.
export function researchQuota(rpc: ResearchRPC, userId: string, id: string, model: string, symbol: string, snapshotAt: string) {
  let started = false;
  let finished = false;
  let admission: Promise<void> | undefined;
  return {
    async beforeDispatch() {
      if (finished) throw Error("Research quota attempt has already finished.");
      if (started) return;
      admission ??= (async () => {
        const reservation = await rpc("tradex_ai_reserve", { target_user: userId, request_id: id, requested_symbol: symbol,
          requested_provider: "openai", requested_model: "research/v1/" + model, snapshot_at: snapshotAt, development_override: false }) as { status?: string };
        if (reservation?.status !== "reserved") throw Error(reservation?.status === "quota_exhausted" ? "Research monthly AI allowance exhausted." : "Research quota admission unavailable.");
        if (await rpc("tradex_research_start", { target_user: userId, reservation: id }) !== true)
          throw Error("Research quota admission unavailable.");
        started = true;
      })();
      await admission;
    },
    async complete(result: unknown) {
      if (!started) return;
      const hash = createHash("sha256").update(JSON.stringify(result)).digest("hex");
      if (await rpc("tradex_research_complete", { target_user: userId, reservation: id, artifact_hash: hash }) !== true)
        throw Error("Research quota completion unavailable. The checkpoint is retained.");
      started = false;
      finished = true;
    },
    async fail() {
      if (!started) return;
      // The request may have reached OpenAI; ambiguous requests remain charged.
      if (await rpc("tradex_ai_fail", { target_user: userId, reservation: id, disposition: "ambiguous" }) !== true)
        throw Error("Research quota reconciliation unavailable.");
      started = false;
      finished = true;
    },
  };
}
