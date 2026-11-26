import { simulatedDelivery } from "../login-notifications/types";
export interface DemoLoginEvent {
  id: string;
  user: string;
  time: string;
  event: "Successful login (simulated)";
  email: "Simulated" | "Pending Configuration";
  whatsapp: "Simulated" | "Pending Configuration";
}
export function sampleLoginEvents(): DemoLoginEvent[] {
  return [
    {
      id: "sample-login-1",
      user: "Sample member",
      time: "2026-10-19T14:20:00Z",
      event: "Successful login (simulated)",
      email: "Simulated",
      whatsapp: "Simulated",
    },
    {
      id: "sample-login-2",
      user: "Sample researcher",
      time: "2026-10-19T13:05:00Z",
      event: "Successful login (simulated)",
      email: "Pending Configuration",
      whatsapp: "Pending Configuration",
    },
  ];
}
export function simulateLoginEvent(id: string, now: number): DemoLoginEvent {
  return {
    id,
    user: "Sample member",
    time: new Date(now).toISOString(),
    event: "Successful login (simulated)",
    email: simulatedDelivery(),
    whatsapp: simulatedDelivery(),
  };
}
export function isDemoLoginEvent(value: unknown): value is DemoLoginEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as DemoLoginEvent;
  return (
    typeof e.id === "string" &&
    typeof e.user === "string" &&
    Number.isFinite(Date.parse(e.time)) &&
    e.event === "Successful login (simulated)" &&
    ["Simulated", "Pending Configuration"].includes(e.email) &&
    ["Simulated", "Pending Configuration"].includes(e.whatsapp)
  );
}
export function maySimulateLogin(events: DemoLoginEvent[], now: number) {
  return (
    events.filter(
      (e) => now - Date.parse(e.time) < 5000 && now >= Date.parse(e.time),
    ).length === 0
  );
}
