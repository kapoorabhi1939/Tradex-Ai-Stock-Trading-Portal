import { INSTRUMENTS, type LiveSymbol } from "./universe";
import { record, validDate, type Source } from "./contracts";
import { DAY, type EvidenceItem } from "./live-contracts";

const forms = ["10-K", "10-Q", "8-K"] as const;
type Filing = {
  form: (typeof forms)[number];
  date: string;
  accession: string;
  document: string;
  items: string;
};
type SecGet = (url: string, signal: AbortSignal) => Promise<string>;
const dateField = (value: unknown, cutoff: string) =>
  validDate(value) && value <= cutoff;
const safeText = (value: unknown, max = 120) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";

function readFilings(raw: unknown, symbol: LiveSymbol, cutoff: string) {
  if (
    !record(raw) ||
    Number(raw.cik) !== Number(INSTRUMENTS[symbol][2]) ||
    !Array.isArray(raw.tickers) ||
    !raw.tickers.includes(symbol) ||
    !record(raw.filings) ||
    !record(raw.filings.recent)
  )
    throw Error("SEC listing identity unavailable.");
  const r = raw.filings.recent;
  if (
    ![r.form, r.filingDate, r.accessionNumber, r.primaryDocument].every(
      Array.isArray,
    )
  )
    throw Error("SEC filings unavailable.");
  const filings: Filing[] = [];
  const seen = new Set<string>();
  for (const [index, form] of (r.form as unknown[]).entries()) {
    if (!forms.some((value) => value === form)) continue;
    const date = (r.filingDate as unknown[])[index];
    const accession = (r.accessionNumber as unknown[])[index];
    const document = (r.primaryDocument as unknown[])[index];
    if (
      !validDate(date) ||
      date > cutoff ||
      typeof accession !== "string" ||
      !/^\d{10}-\d{2}-\d{6}$/.test(accession) ||
      typeof document !== "string" ||
      !/^[\w-][\w.-]{0,100}\.html?$/i.test(document) ||
      seen.has(accession)
    )
      continue;
    seen.add(accession);
    filings.push({
      form: form as Filing["form"],
      date,
      accession,
      document,
      items: Array.isArray(r.items)
        ? safeText(r.items[index], 40).replace(/[^\d., ]/g, "")
        : "",
    });
  }
  return {
    name: safeText(raw.name) || INSTRUMENTS[symbol][0],
    filings: filings.sort((a, b) => b.date.localeCompare(a.date)),
  };
}

const metrics = [
  [
    "revenue",
    "Revenue",
    [
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "SalesRevenueNet",
      "Revenues",
    ],
    false,
  ],
  ["income", "Net income", ["NetIncomeLoss", "ProfitLoss"], false],
  [
    "cashflow",
    "Operating cash flow",
    ["NetCashProvidedByUsedInOperatingActivities"],
    false,
  ],
  [
    "cash",
    "Cash and cash equivalents",
    ["CashAndCashEquivalentsAtCarryingValue"],
    true,
  ],
] as const;

type FinancialRow = {
  value: number;
  start: string | null;
  end: string;
  filed: string;
  accession: string;
  form: string;
};
function readFinancials(
  raw: unknown,
  symbol: LiveSymbol,
  cutoff: string,
  url: string,
): EvidenceItem[] {
  if (
    !record(raw) ||
    Number(raw.cik) !== Number(INSTRUMENTS[symbol][2]) ||
    !record(raw.facts) ||
    !record(raw.facts["us-gaap"])
  )
    return [];
  const gaap = raw.facts["us-gaap"];
  return metrics.flatMap(([id, label, tags, pointInTime]) => {
    for (const tag of tags) {
      const concept = gaap[tag];
      if (
        !record(concept) ||
        !record(concept.units) ||
        !Array.isArray(concept.units.USD)
      )
        continue;
      const rows: FinancialRow[] = [];
      for (const r of concept.units.USD) {
        if (
          !record(r) ||
          !validDate(r.end) ||
          !validDate(r.filed) ||
          !dateField(r.end, cutoff) ||
          !dateField(r.filed, cutoff) ||
          r.filed < r.end ||
          Date.parse(cutoff) - Date.parse(r.end) > 540 * DAY ||
          (r.form !== "10-K" && r.form !== "10-Q") ||
          typeof r.accn !== "string" ||
          !/^\d{10}-\d{2}-\d{6}$/.test(r.accn) ||
          typeof r.val !== "number" ||
          !Number.isFinite(r.val) ||
          Math.abs(r.val) > 1e16
        )
          continue;
        const start = validDate(r.start) ? r.start : null;
        const duration = start
          ? (Date.parse(r.end) - Date.parse(start)) / DAY
          : 0;
        if (
          pointInTime
            ? !!start
            : !(duration >= 78 && duration <= 105) &&
              !(duration >= 345 && duration <= 380)
        )
          continue;
        rows.push({
          value: r.val,
          start,
          end: r.end,
          filed: r.filed,
          accession: r.accn,
          form: r.form,
        });
      }
      rows.sort(
        (a, b) => b.end.localeCompare(a.end) || b.filed.localeCompare(a.filed),
      );
      const latest = rows[0];
      if (!latest) continue;
      const duration = (row: FinancialRow) =>
        row.start ? (Date.parse(row.end) - Date.parse(row.start)) / DAY : 0;
      const prior = rows.find((r) => {
        const gap = (Date.parse(latest.end) - Date.parse(r.end)) / DAY;
        return (
          gap >= 345 &&
          gap <= 380 &&
          Math.abs(duration(r) - duration(latest)) <= 14
        );
      });
      const format = (r: FinancialRow) =>
        `USD ${new Intl.NumberFormat("en-US").format(r.value)} for ${r.start ? `${r.start} to ${r.end}` : r.end}, filed ${r.filed} (${r.form}, ${r.accession})`;
      const refs: Source[] = [latest, ...(prior ? [prior] : [])].map(
        (r, i) => ({
          id: `sec-xbrl-${id}-${i}`,
          title: `SEC EDGAR Company Facts · ${tag} · ${r.accession}`,
          date: r.filed,
          url,
          kind: "fundamentals",
        }),
      );
      return [
        {
          id: `sec-${id}`,
          origin: "filing",
          sources: refs,
          text: `${label}: ${format(latest)}.${prior ? ` Comparable prior-year period: ${format(prior)}.` : " Comparable prior-year period unavailable."}`,
        },
      ];
    }
    return [];
  });
}

function filingText(html: string, form: Filing["form"]) {
  const text = html
    .replace(/<(script|style|ix:hidden)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|#160);/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&(?:rsquo|lsquo|#8217);/gi, "'")
    .replace(/&(?:ldquo|rdquo|quot);/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  const heading =
    form === "8-K"
      ? /\bitem\s+(?:[1-9]\.\d{2})\b[^.]{0,100}/gi
      : /\bitem\s+1a\.?\s+risk\s+factors\b/gi;
  for (const match of text.matchAll(heading)) {
    const body = text
      .slice(match.index + match[0].length, match.index + match[0].length + 440)
      .trim();
    if (
      body.length >= 100 &&
      !/^\d{1,3}\s+item\b/i.test(body) &&
      !/\bitem\s+\d[A-Z]?\.?\s/i.test(body.slice(0, 90))
    ) {
      return (match[0] + " " + body).slice(0, 430);
    }
  }
  return "";
}

export function createSecResearch(get: SecGet) {
  return (symbol: LiveSymbol, cutoff: string, signal: AbortSignal) => {
    const cik = INSTRUMENTS[symbol][2];
    const submissionsUrl = `https://data.sec.gov/submissions/CIK${cik}.json`;
    const factsUrl = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;
    let submissions: ReturnType<typeof readFilings> | undefined;
    const fetchSubmissions = async () =>
      (submissions ??= readFilings(
        JSON.parse(await get(submissionsUrl, signal)),
        symbol,
        cutoff,
      ));
    const latestFilings = (data: ReturnType<typeof readFilings>) =>
      forms.flatMap((form) => {
        const filing = data.filings.find((f) => f.form === form);
        return filing ? [filing] : [];
      });
    return {
      async identity(): Promise<EvidenceItem[]> {
        const data = await fetchSubmissions();
        return [
          {
            id: "sec-identity",
            origin: "filing",
            text: `SEC registrant: ${data.name} (${symbol}), CIK ${cik}.`,
            sources: [
              {
                id: "edgar-identity",
                title: "SEC EDGAR submissions · registrant",
                kind: "filing",
                date: data.filings[0]?.date ?? cutoff,
                url: submissionsUrl,
              },
            ],
          },
        ];
      },
      async filings(): Promise<EvidenceItem[]> {
        return latestFilings(await fetchSubmissions()).map((f) => ({
          id: "sec-list-" + f.form.toLowerCase(),
          origin: "filing",
          text: `EDGAR lists ${f.form} filed ${f.date}, accession ${f.accession}${f.items ? ` (item codes ${f.items})` : ""}.`,
          sources: [
            {
              id: "edgar-list-" + f.form.toLowerCase(),
              title: "SEC EDGAR submissions · " + f.form,
              kind: "filing",
              date: f.date,
              url: submissionsUrl,
            },
          ],
        }));
      },
      async financials() {
        return readFinancials(
          JSON.parse(await get(factsUrl, signal)),
          symbol,
          cutoff,
          factsUrl,
        );
      },
      async excerpt(form: Filing["form"]): Promise<EvidenceItem[]> {
        const filing = latestFilings(await fetchSubmissions()).find(
          (f) => f.form === form,
        );
        if (!filing) return [];
        const url = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${filing.accession.replaceAll("-", "")}/${filing.document}`;
        const excerpt = filingText(await get(url, signal), form);
        if (!excerpt) return [];
        return [
          {
            id: "sec-excerpt-" + form.toLowerCase(),
            origin: "filing",
            text: `${form} filed ${filing.date} · excerpt: “${excerpt}…”`,
            sources: [
              {
                id: "edgar-document-" + form.toLowerCase(),
                title: `SEC EDGAR ${form} · ${filing.accession}`,
                kind: "filing",
                date: filing.date,
                url,
              },
            ],
          },
        ];
      },
    };
  };
}
