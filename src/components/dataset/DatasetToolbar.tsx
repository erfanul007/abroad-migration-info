import type { ComparativeDataset } from "@/types";
import type { DatasetFacet, DatasetFilter } from "@/lib/datasets";
import { SearchBox } from "@/components/leaderboard/SearchBox";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown, Info, X } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const kindLabel: Record<ComparativeDataset["kind"], string> = {
  universities: "universities",
  cities: "cities",
};

const plural: Record<string, string> = { city: "cities", tags: "tags" };

/** Search + multi-select facet toolbar for a dataset table. Within a facet any selected value
 *  matches (OR); facets combine with the search (AND). When the dataset yields no facets
 *  (e.g. cities) only the search box and result count render. */
export function DatasetToolbar({
  dataset,
  facets,
  filter,
  onFilterChange,
  total,
  matched,
  describe,
}: {
  dataset: ComparativeDataset;
  facets: DatasetFacet[];
  filter: DatasetFilter;
  onFilterChange: (next: DatasetFilter) => void;
  total: number;
  matched: number;
  /** Optional rich explanation for a facet value, shown from an info icon beside it. */
  describe?: (facetId: string, option: string) => ReactNode | null;
}) {
  const hasActive = filter.query.trim() !== "" || Object.values(filter.facets).some((v) => v !== undefined);

  // Excel-style: undefined = every value ticked. Ticking the last missing value returns to undefined.
  const setFacet = (facet: DatasetFacet, next: string[] | undefined) =>
    onFilterChange({
      ...filter,
      facets: { ...filter.facets, [facet.id]: next && next.length === facet.options.length ? undefined : next },
    });

  const toggle = (facet: DatasetFacet, option: string) => {
    const current = filter.facets[facet.id] ?? facet.options;
    setFacet(facet, current.includes(option) ? current.filter((v) => v !== option) : [...current, option]);
  };

  return (
    <TooltipProvider delayDuration={150}>
    <div className="flex flex-wrap items-center gap-2">
      <SearchBox
        value={filter.query}
        onChange={(query) => onFilterChange({ ...filter, query })}
        placeholder={`Search ${kindLabel[dataset.kind]}…`}
      />

      {facets.map((facet) => {
        const picked = filter.facets[facet.id];
        const isChecked = (opt: string) => picked === undefined || picked.includes(opt);
        const noun = plural[facet.id] ?? facet.label.toLowerCase();
        const summary = picked === undefined ? `All ${noun}`
          : picked.length === 0 ? `No ${noun}`
          : picked.length === 1 ? picked[0]
          : `${picked.length} ${noun}`;
        const mode = filter.modes?.[facet.id] ?? "any";
        const label = facet.allowAll && mode === "all" && picked !== undefined ? `${summary} · all` : summary;
        const partial = picked !== undefined && picked.length > 0;
        return (
          <Popover key={facet.id}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-44 justify-between font-normal">
                <span className="truncate">{label}</span>
                <ChevronDown className="size-4 opacity-50" aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="max-h-80 w-64 overflow-y-auto p-2">
              {facet.allowAll && (
                <div className="mb-2 flex items-center gap-2 px-2 text-xs text-muted-foreground">
                  <span>Match</span>
                  <div className="inline-flex rounded-md border p-0.5">
                    {(["any", "all"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        aria-label={m === "any" ? "Match any" : "Match all"}
                        title={m === "any" ? "Rows with at least one ticked tag" : "Rows with every ticked tag"}
                        onClick={() => onFilterChange({ ...filter, modes: { ...filter.modes, [facet.id]: m } })}
                        className={cn("rounded px-2 py-0.5 capitalize", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-accent")}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <fieldset className="space-y-1">
                <legend className="sr-only">{facet.label}</legend>
                <label className="flex cursor-pointer items-center gap-2 rounded border-b px-2 py-1 pb-2 text-sm font-medium hover:bg-accent">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={picked === undefined}
                    ref={(el) => { if (el) el.indeterminate = partial; }}
                    onChange={() => setFacet(facet, picked === undefined ? [] : undefined)}
                  />
                  Select all
                </label>
                {facet.options.map((opt) => {
                  const info = describe?.(facet.id, opt);
                  return (
                    <div key={opt} className="flex items-center gap-1 rounded hover:bg-accent">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-1 text-sm">
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-primary"
                          checked={isChecked(opt)}
                          onChange={() => toggle(facet, opt)}
                        />
                        <span className="truncate">{opt}</span>
                      </label>
                      {info && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              aria-label={`About ${opt}`}
                              className="mr-1 shrink-0 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <Info className="size-3.5" aria-hidden />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="right" align="start" className="block w-72 max-w-72 bg-popover p-3 text-xs text-popover-foreground shadow-md ring-1 ring-border">
                            {info}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  );
                })}
              </fieldset>
            </PopoverContent>
          </Popover>
        );
      })}

      <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {matched} of {total}
      </span>

      {hasActive && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onFilterChange({ query: "", facets: {}, modes: {} })}
        >
          <X className="size-4" aria-hidden />
          Clear
        </Button>
      )}
    </div>
    </TooltipProvider>
  );
}
