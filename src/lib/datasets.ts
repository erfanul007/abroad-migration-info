// Runtime-derived values for supplementary datasets. Like country scoring, the overall is NEVER
// stored — it is the weight-renormalised mean of the score columns actually present in a row,
// computed here on render. `bestValue` powers per-column "best cell" highlighting, honouring each
// column's betterWhen direction.
import type { ComparativeDataset, DatasetColumn, DatasetKind, DatasetRow } from "@/types";
import { scoreTier, type Tier } from "@/lib/formatters";

/** The weighted (score-kind) columns of a dataset, in declared order. */
export function scoreColumns(dataset: ComparativeDataset): DatasetColumn[] {
  return dataset.columns.filter((c) => c.kind === "score");
}

/**
 * Weighted mean over the score columns present (numeric) in this row, renormalised by present
 * weight — mirrors the country overall. Returns null when the row has no score values.
 */
export function rowOverall(dataset: ComparativeDataset, row: DatasetRow): number | null {
  let weighted = 0;
  let weight = 0;
  for (const col of scoreColumns(dataset)) {
    const v = row.values[col.id];
    if (typeof v !== "number" || col.weight == null) continue;
    weighted += v * col.weight;
    weight += col.weight;
  }
  return weight > 0 ? weighted / weight : null;
}

/** Tier for a row's runtime overall (score datasets only); null when no overall. */
export function rowTier(dataset: ComparativeDataset, row: DatasetRow): Tier | null {
  const overall = rowOverall(dataset, row);
  return overall == null ? null : scoreTier(overall);
}

/**
 * The "best" value in a column across all rows — the max when betterWhen==="high", the min when
 * "low". Ignores missing/non-numeric cells. Returns null when the column has no numeric values.
 */
export function bestValue(dataset: ComparativeDataset, columnId: string): number | null {
  const col = dataset.columns.find((c) => c.id === columnId);
  if (!col) return null;
  const nums: number[] = [];
  for (const row of dataset.rows) {
    const v = row.values[columnId];
    if (typeof v === "number") nums.push(v);
  }
  if (nums.length === 0) return null;
  return col.betterWhen === "low" ? Math.min(...nums) : Math.max(...nums);
}

// ── Search & filter ──────────────────────────────────────────────────────────
// Filtering is pure and external to the table (mirrors the leaderboard's byRegion):
// rows are narrowed here, then handed to TanStack for sort/expand. Facets are derived
// from the data — a facet only appears when the dataset actually has >= 2 distinct
// values for it, so a cities dataset (no sublabel city, no tags) yields none.

/** A single-select filter dimension derived from a dataset's rows. */
export interface DatasetFacet {
  id: string;
  label: string;
  options: string[];
  getValues: (row: DatasetRow) => string[];
  /** Whether the facet may require every ticked value (intersection) instead of any (union). */
  allowAll?: boolean;
}

export type FacetMode = "any" | "all";

/** Active filter state: free-text query, ticked values per facet, and an optional match mode. */
export interface DatasetFilter {
  query: string;
  /** Ticked values per facet id. Missing/undefined = every value ticked (no constraint);
   *  an array = only rows carrying at least one of those values (union); [] = nothing. */
  facets: Record<string, string[] | undefined>;
  /** Per-facet match mode; "any" (union) unless an allowAll facet is set to "all". */
  modes?: Record<string, FacetMode>;
}

/** The city segment of a "City, State" sublabel (before the first comma), trimmed. */
function cityOf(row: DatasetRow): string {
  const first = (row.sublabel ?? "").split(",")[0]?.trim() ?? "";
  return first;
}

/** Distinct non-empty values in first-appearance order. */
function distinct(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

/** Facets available for a dataset, each with >= 2 distinct option values.
 *  City derives from the sublabel; Tags includes ownership and admission row tags. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const OPENS = /^Opens (\w{3}) ’(\d{2})$/;

/** Alphabetical (en-GB), except "Opens <Mon ’YY>" chips, which sort chronologically among themselves. */
function compareOptions(a: string, b: string): number {
  const ma = OPENS.exec(a);
  const mb = OPENS.exec(b);
  if (ma && mb) return Number(ma[2]) - Number(mb[2]) || MONTHS.indexOf(ma[1]) - MONTHS.indexOf(mb[1]);
  return a.localeCompare(b, "en-GB", { sensitivity: "base" });
}

export function deriveFacets(dataset: ComparativeDataset): DatasetFacet[] {
  const candidates: DatasetFacet[] = [
    { id: "city", label: "City", options: [], getValues: (r) => (cityOf(r) ? [cityOf(r)] : []) },
    { id: "tags", label: "Tags", options: [], getValues: (r) => r.tags ?? [], allowAll: true },
  ];
  return candidates
    .map((facet) => ({ ...facet, options: distinct(dataset.rows.flatMap(facet.getValues)).sort(compareOptions) }))
    .filter((facet) => facet.options.length >= 2);
}

/** Rows passing the query (case-insensitive substring over label + sublabel) AND every
 *  active facet (the row must carry at least one of that facet's selected values). */
export function filterDatasetRows(dataset: ComparativeDataset, filter: DatasetFilter): DatasetRow[] {
  const q = filter.query.trim().toLowerCase();
  const facets = deriveFacets(dataset);
  const active = facets
    .map((facet) => ({ facet, selected: filter.facets[facet.id] }))
    .filter((a): a is { facet: DatasetFacet; selected: string[] } => a.selected !== undefined);

  return dataset.rows.filter((row) => {
    if (q) {
      const haystack = `${row.label} ${row.sublabel ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return active.every(({ facet, selected }) => {
      const values = facet.getValues(row);
      return facet.allowAll && filter.modes?.[facet.id] === "all"
        ? selected.every((v) => values.includes(v))
        : values.some((v) => selected.includes(v));
    });
  });
}

/** Max characters that read cleanly on a map pin label before we prefer an abbreviation. */
export const MARKER_LABEL_FIT = 18;

/** The on-pin label for a row: city name for cities; for universities the full name when it
 *  fits, otherwise the sourced `abbr` (falling back to the full name when no abbr exists). */
export function markerLabel(row: DatasetRow, kind: DatasetKind): string {
  if (kind !== "universities") return row.label;
  if (row.label.length <= MARKER_LABEL_FIT) return row.label;
  return row.abbr ?? row.label;
}

/** 0–100 radar position of `value` within `all` values of one column (best = 100). Ranks are
 *  log-scaled so #50 vs #100 reads as a real gap next to #1,000. Missing value → null. */
export function radarAxisScore(column: DatasetColumn, value: unknown, all: number[]): number | null {
  if (typeof value !== "number" || all.length === 0) return null;
  const t = column.kind === "rank" ? (v: number) => Math.log(Math.max(v, 1)) : (v: number) => v;
  const lo = Math.min(...all.map(t));
  const hi = Math.max(...all.map(t));
  if (hi === lo) return 100;
  const share = (t(value) - lo) / (hi - lo);
  return Math.round(100 * (column.betterWhen === "low" ? 1 - share : share));
}

/** Map-pin / series letter for the i-th compared row: 0 → "A". */
export const pinLetter = (index: number) => String.fromCharCode(65 + index);
