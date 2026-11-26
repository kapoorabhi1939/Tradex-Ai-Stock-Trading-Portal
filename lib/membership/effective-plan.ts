import type { Membership, PlanKey } from "./types";
import { normalizePlan } from "./entitlements";
// Access policy matches editorial RLS: active and unexpired, otherwise Free.
export function effectivePlan(
  row: Pick<Membership, "plan" | "status" | "currentPeriodEnd">,
  now = Date.now(),
): PlanKey {
  const end =
    row.currentPeriodEnd === null ? null : Date.parse(row.currentPeriodEnd);
  return row.status === "active" &&
    (end === null || (Number.isFinite(end) && end > now))
    ? normalizePlan(row.plan)
    : "free";
}
