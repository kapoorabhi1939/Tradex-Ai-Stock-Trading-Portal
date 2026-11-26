import { idField, numberField, textField } from "./validation";

export const callStatuses = [
  "active",
  "target_hit",
  "stop_loss_hit",
  "closed",
  "expired",
] as const;
export type CallStatus = (typeof callStatuses)[number];
export const callStatusLabels: Record<CallStatus, string> = {
  active: "Active",
  target_hit: "Target hit",
  stop_loss_hit: "Stop loss hit",
  closed: "Closed",
  expired: "Expired",
};
export interface DailyCall {
  id: string;
  symbol: string;
  title: string;
  direction: "long" | "short";
  entry_price_low: number;
  entry_price_high: number;
  target_price: number;
  secondary_target_price: number | null;
  stop_loss: number;
  confidence: number | null;
  notes: string;
  status: CallStatus;
  published: boolean;
  created_at: string;
  updated_at: string;
}
export function callFields(form: FormData) {
  const symbol = textField(form, "symbol", 15).toUpperCase();
  if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol))
    throw new Error("Enter a valid U.S. ticker.");
  const title = textField(form, "title", 120);
  if (!title) throw new Error("A title is required.");
  const direction = textField(form, "direction", 10);
  if (direction !== "long" && direction !== "short")
    throw new Error("Select Long or Short.");
  const status = textField(form, "status", 20);
  if (!callStatuses.includes(status as CallStatus))
    throw new Error("Select a valid status.");
  const price = (name: string) => {
    const value = numberField(form, name, 0.000001, 1000000);
    if (Math.abs(value * 1e6 - Math.round(value * 1e6)) > 0.001)
      throw new Error("Prices support up to six decimal places.");
    return value;
  };
  const entry_price_low = price("entry_price_low");
  const entry_price_high = price("entry_price_high");
  const target_price = price("target_price");
  const stop_loss = price("stop_loss");
  const secondary_target_price = form.get("secondary_target_price")
    ? price("secondary_target_price")
    : null;
  const confidence = form.get("confidence")
    ? numberField(form, "confidence", 0, 100)
    : null;
  if (confidence !== null && !Number.isInteger(confidence))
    throw new Error("Confidence must be a whole percentage.");
  if (entry_price_low > entry_price_high)
    throw new Error("Entry low must not exceed entry high.");
  if (
    direction === "long" &&
    (target_price <= entry_price_high ||
      stop_loss >= entry_price_low ||
      (secondary_target_price !== null &&
        secondary_target_price <= target_price))
  )
    throw new Error(
      "Long calls need a target above entry, stop below entry, and optional second target above the first.",
    );
  if (
    direction === "short" &&
    (target_price >= entry_price_low ||
      stop_loss <= entry_price_high ||
      (secondary_target_price !== null &&
        secondary_target_price >= target_price))
  )
    throw new Error(
      "Short calls need a target below entry, stop above entry, and optional second target below the first.",
    );
  const publishedValue = form.get("published");
  if (publishedValue !== null && publishedValue !== "on")
    throw new Error("Invalid publication setting.");
  return {
    symbol,
    title,
    direction,
    status: status as CallStatus,
    entry_price_low,
    entry_price_high,
    target_price,
    secondary_target_price,
    stop_loss,
    confidence,
    notes: textField(form, "notes", 5000),
    published: publishedValue === "on",
  };
}
export function callMutation(form: FormData) {
  const id = form.get("id") ? idField(form) : null;
  const operation = form.get("operation");
  if (
    operation !== "save" &&
    operation !== "delete" &&
    operation !== "publish" &&
    operation !== "status"
  )
    throw new Error("Invalid call operation.");
  if (operation !== "save" && !id) throw new Error("Select an existing call.");
  return { id, operation };
}
export function normalizeCall(row: Record<string, unknown>): DailyCall {
  return {
    ...row,
    entry_price_low: Number(row.entry_price_low),
    entry_price_high: Number(row.entry_price_high),
    target_price: Number(row.target_price),
    secondary_target_price:
      row.secondary_target_price === null
        ? null
        : Number(row.secondary_target_price),
    stop_loss: Number(row.stop_loss),
    confidence: row.confidence === null ? null : Number(row.confidence),
  } as DailyCall;
}
