export const contentKinds = ["insight", "recommendation", "mover"] as const;
export type ContentKind = (typeof contentKinds)[number];
export interface EditorialEntry {
  id: string;
  kind: ContentKind;
  title: string;
  body: string;
  symbol: string;
  category: string;
  outlook: "bullish" | "neutral" | "bearish";
  risk: "Low" | "Moderate" | "High";
  rank: number;
  published: boolean;
  premium: boolean;
  created_at: string;
  updated_at: string;
}
export type RepositoryResult<T> = { data: T; error: string | null };
export interface EditorialRepository {
  list(kind: ContentKind): Promise<RepositoryResult<EditorialEntry[]>>;
}
export function contentKind(value: unknown): ContentKind {
  if (!contentKinds.includes(value as ContentKind))
    throw new Error("Invalid content type.");
  return value as ContentKind;
}
export function editorialFields(form: FormData) {
  const text = (key: string, min: number, max: number) => {
    const v = form.get(key);
    if (typeof v !== "string" || v.trim().length < min || v.trim().length > max)
      throw new Error(`Check ${key}.`);
    return v.trim();
  };
  const kind = contentKind(form.get("kind"));
  const title = text("title", 3, 160),
    body = text("body", 10, 8000);
  const symbol = text("symbol", kind === "insight" ? 0 : 1, 15).toUpperCase();
  if (symbol && !/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol))
    throw new Error("Enter a supported stock ticker format.");
  const category = text("category", 1, 60);
  const outlook = text("outlook", 1, 10) as EditorialEntry["outlook"];
  const risk = text("risk", 1, 10) as EditorialEntry["risk"];
  const rank = Number(text("rank", 1, 6));
  if (
    !["bullish", "neutral", "bearish"].includes(outlook) ||
    !["Low", "Moderate", "High"].includes(risk) ||
    !Number.isInteger(rank) ||
    rank < 0 ||
    rank > 99999
  )
    throw new Error("Check outlook, risk and display order.");
  return {
    kind,
    title,
    body,
    symbol,
    category,
    outlook,
    risk,
    rank,
    published: form.get("published") === "on",
    premium: form.get("premium") === "on",
  };
}
export const integrationSetup =
  "Database setup required. The support / editorial migration must be reviewed and applied to an approved development Supabase project. No sample records have been substituted.";
export function repositoryError(code?: string) {
  return ["42P01", "PGRST205", "PGRST202"].includes(code ?? "")
    ? integrationSetup
    : "This data could not be loaded. Please retry shortly.";
}
