import { LockedFeature } from "./product-surfaces";
import { nextCapacity } from "@/lib/membership/entitlements";

export function CapacityNotice({ used, metric }: {used: number; metric:"alertLimit"|"externalForecastsPerMonth"}) {
  const next = nextCapacity(metric,used);
  const alerts = metric === "alertLimit";
  if (!next) return <p role="status">{alerts ? "Your saved alerts are full. Delete a rule to create another." : "You’ve reached the monthly forecast limit. Tradex Forecast is still available."}</p>;
  return <LockedFeature title={alerts ? "More saved alerts" : "More monthly forecasts"} plan={next.name}>
    {alerts ? "Track more conditions with up to "+next.capacity+" saved rules. Paused rules also count. You can delete a rule to make room." :
    "Compare up to "+next.capacity+" external forecasts each month across available models. Tradex Forecast remains available."}
  </LockedFeature>
}
