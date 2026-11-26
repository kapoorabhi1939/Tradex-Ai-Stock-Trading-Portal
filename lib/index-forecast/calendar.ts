import schedule from "./us-sessions.json";

export type TradingSession = { date: string; open: string; close: string };
export const calendarSource = schedule.verifiedAgainst;
export function nyTime(now: Date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
    timeStyle: "long",
  }).format(now);
}
export function nyDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((part) => part.type === key)!.value)
    .join("-");
}
export function sessionOn(date: string): TradingSession | undefined {
  return schedule.sessions.find((session) => session.date === date);
}
export function targetSession(now: Date): TradingSession {
  const day = nyDate(now);
  if (
    !Number.isFinite(now.getTime()) ||
    day < schedule.coverageStart ||
    day > schedule.coverageEnd
  )
    throw Error("The verified market calendar does not cover this date.");
  const session = schedule.sessions.find(
    (row) => Date.parse(row.close) > now.getTime(),
  );
  if (!session)
    throw Error(
      "No later session is available in the verified market calendar.",
    );
  return session;
}
export function previousSession(session: TradingSession) {
  const index = schedule.sessions.findIndex((row) => row.date === session.date);
  if (index < 1) throw Error("Insufficient calendar coverage.");
  return schedule.sessions[index - 1];
}

export function sessionsBetween(first: string, last: string) {
  return schedule.sessions.filter(
    (session) => session.date >= first && session.date <= last,
  );
}
