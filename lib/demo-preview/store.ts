"use client";
import { useSyncExternalStore } from "react";
import { seedPreview } from "./fixtures";
import { isDemoLoginEvent } from "./login-events";
import { isSupportTicket } from "./support";
import { reducePreview, type PreviewState, type PreviewAction } from "./model";

export const PREVIEW_STORAGE_KEY = "tradex.local-preview.v1";
interface Snapshot {
  data: PreviewState;
  notice: string;
}
let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();
function restore(raw: string | null): Snapshot {
  if (!raw) return { data: seedPreview(), notice: "" };
  try {
    const value = JSON.parse(raw) as PreviewState;
    if (
      value.version !== 1 ||
      !Array.isArray(value.calls) ||
      !Array.isArray(value.insights) ||
      !Array.isArray(value.recommendations) ||
      !Array.isArray(value.movers) ||
      [...value.calls, ...value.insights, ...value.recommendations].some(
        (item) =>
          !item ||
          typeof item.id !== "string" ||
          typeof item.published !== "boolean",
      ) ||
      value.calls.some(
        (c) =>
          !["long", "short"].includes(c.direction) ||
          ![
            "active",
            "target_hit",
            "stop_loss_hit",
            "closed",
            "expired",
          ].includes(c.status) ||
          [
            c.entry_price_low,
            c.entry_price_high,
            c.target_price,
            c.stop_loss,
          ].some((n) => !Number.isFinite(n) || n <= 0),
      ) ||
      value.movers.some(
        (m) => !Array.isArray(m.history) || !m.history.every(Number.isFinite),
      )
    )
      throw new Error("Invalid demo storage");
    const defaults = seedPreview();
    // Upgrade older fixtures without discarding calls or editorial changes.
    return {
      data: {
        ...value,
        loginEvents:
          Array.isArray(value.loginEvents) &&
          value.loginEvents.every(isDemoLoginEvent)
            ? value.loginEvents.slice(0, 50)
            : defaults.loginEvents,
        demoPlan: value.demoPlan === "plus" ? "plus" : "free",
        promptHistory:
          value.promptHistory && Array.isArray(value.promptHistory.shownAt)
            ? { shownAt: value.promptHistory.shownAt.filter(Number.isFinite) }
            : defaults.promptHistory,
        tickets:
          Array.isArray(value.tickets) && value.tickets.every(isSupportTicket)
            ? value.tickets
            : defaults.tickets,
      },
      notice: "",
    };
  } catch {
    return {
      data: seedPreview(),
      notice:
        "Saved demo data could not be read. Original sample content is shown; use Reset Demo Data to repair local storage.",
    };
  }
}
function getSnapshot() {
  if (!snapshot) {
    try {
      snapshot = restore(window.localStorage.getItem(PREVIEW_STORAGE_KEY));
    } catch {
      snapshot = {
        data: seedPreview(),
        notice:
          "Browser storage is unavailable. Demo changes will last only until this page reloads.",
      };
    }
  }
  return snapshot;
}
function emit() {
  listeners.forEach((fn) => fn());
}
function onStorage(event: StorageEvent) {
  if (event.key === PREVIEW_STORAGE_KEY || event.key === null) {
    snapshot = null;
    emit();
  }
}
function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}
function persist(data: PreviewState) {
  let notice = "";
  try {
    window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(data));
  } catch {
    notice =
      "Browser storage is unavailable or full. Changes are visible now but may not survive refresh.";
  }
  snapshot = { data, notice };
  emit();
}
export function updatePreview(action: PreviewAction) {
  persist(reducePreview(getSnapshot().data, action));
}
export function resetPreview() {
  persist(seedPreview());
}
const serverSnapshot = () => null;
export function usePreview() {
  return useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
}
