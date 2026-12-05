import type { ComparativeDataset } from "@/types";
import type { DatasetFacet, DatasetFilter } from "@/lib/datasets";
import { SearchBox } from "@/components/leaderboard/SearchBox";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown, X } from "lucide-react";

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
}: {
  dataset: ComparativeDataset;
  facets: DatasetFacet[];
  filter: DatasetFilter;
  onFilterChange: (next: DatasetFilter) => void;
  total: number;
  matched: number;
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
        const partial = picked !== undefined && picked.length > 0;
        return (
          <Popover key={facet.id}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-44 justify-between font-normal">
                <span className="truncate">{summary}</span>
                <ChevronDown className="size-4 opacity-50" aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="max-h-80 w-64 overflow-y-auto p-2">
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
                {facet.options.map((opt) => (
                  <label key={opt} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={isChecked(opt)}
                      onChange={() => toggle(facet, opt)}
                    />
                    {opt}
                  </label>
                ))}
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
          onClick={() => onFilterChange({ query: "", facets: {} })}
        >
          <X className="size-4" aria-hidden />
          Clear
        </Button>
      )}
    </div>
  );
}
