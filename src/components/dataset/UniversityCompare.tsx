import { useMemo, useState } from "react";
import { ChevronsUpDown, ExternalLink, Plus, X } from "lucide-react";
import { Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ComparativeDataset, DatasetColumn, DatasetRow } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/formatters";
import { pinLetter, radarAxisScore } from "@/lib/datasets";
import { SERIES } from "@/lib/palette";
import { UniversityCompareMap } from "@/components/dataset/UniversityCompareMap";
import { DeadlineText } from "@/components/dataset/DatasetTable";

const MAX_SELECTED = 5;

const valueText = (value: string | number | undefined, column: DatasetColumn) => {
  if (value == null || value === "") return "—";
  if (typeof value !== "number") return value;
  if (column.kind === "rank") return `#${formatNumber(value)}`;
  if (column.id === "nonEuTuition" || column.id === "applicationFee") return `€${formatNumber(value)}`;
  return `${formatNumber(value)}${column.unit ? ` ${column.unit}` : ""}`;
};

/** Best numeric value in a column among the selected rows; null when fewer than two can be compared. */
function bestOf(rows: DatasetRow[], column: DatasetColumn) {
  const nums = rows.map((row) => row.values[column.id]).filter((v): v is number => typeof v === "number");
  if (nums.length < 2) return null;
  return column.betterWhen === "low" ? Math.min(...nums) : Math.max(...nums);
}

export function UniversityCompare({ dataset }: { dataset: ComparativeDataset }) {
  const sorted = useMemo(() => [...dataset.rows].sort((a, b) => a.label.localeCompare(b.label, "en-GB")), [dataset.rows]);
  const [ids, setIds] = useState<string[]>(() => (dataset.rows[0] ? [dataset.rows[0].id] : []));
  const selected = ids.flatMap((id) => dataset.rows.find((row) => row.id === id) ?? []);

  if (selected.length === 0) return <p className="text-sm text-muted-foreground">No universities to compare.</p>;

  const ranks = dataset.columns.filter((column) => column.kind === "rank");
  const facts = dataset.columns.filter((column) => column.kind !== "rank");
  const nextFree = sorted.find((row) => !ids.includes(row.id));

  const header = (first: string) => (
    <TableHeader><TableRow><TableHead>{first}</TableHead>{selected.map((u, i) => <TableHead key={u.id}>{pinLetter(i)}: {u.label}</TableHead>)}</TableRow></TableHeader>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        {selected.map((university, i) => (
          <UniversityPicker
            key={university.id}
            label={`University ${pinLetter(i)}`}
            color={SERIES[i % SERIES.length]}
            value={university}
            rows={sorted.filter((row) => row.id === university.id || !ids.includes(row.id))}
            onChange={(id) => setIds(ids.map((current, j) => (j === i ? id : current)))}
            onRemove={ids.length > 1 ? () => setIds(ids.filter((_, j) => j !== i)) : undefined}
          />
        ))}
        {ids.length < MAX_SELECTED && nextFree && (
          <Button variant="outline" onClick={() => setIds([...ids, nextFree.id])}>
            <Plus aria-hidden /> Add university
          </Button>
        )}
        <span className="text-xs text-muted-foreground">{ids.length}/{MAX_SELECTED} selected</span>
      </div>

      <UniversityCompareMap rows={selected} />

      <UniversityRadar dataset={dataset} rows={selected} />

      <section>
        <h3 className="mb-2 font-semibold">Subject ranks</h3>
        <div className="overflow-x-auto rounded-lg border">
          <Table aria-label="University subject rank comparison">
            {header("Subject")}
            <TableBody>{ranks.map((column) => {
              const best = bestOf(selected, column);
              return <TableRow key={column.id}>
                <TableCell className="font-medium">{column.label}</TableCell>
                {selected.map((u) => <TableCell key={u.id}><span className={cn("tabular-nums", best != null && u.values[column.id] === best && "font-semibold text-primary")}>{valueText(u.values[column.id], column)}</span></TableCell>)}
              </TableRow>;
            })}</TableBody>
          </Table>
        </div>
      </section>

      {facts.length > 0 && <section>
        <h3 className="mb-2 font-semibold">Admissions and costs</h3>
        <div className="overflow-x-auto rounded-lg border">
          <Table aria-label="University admissions comparison">
            {header("Fact")}
            <TableBody>{facts.map((column) => {
              const best = bestOf(selected, column);
              return <TableRow key={column.id}>
                <TableCell className="font-medium">{column.label}</TableCell>
                {selected.map((u) => <TableCell key={u.id} className="min-w-64 whitespace-normal">{column.id.endsWith("Deadline") ? <DeadlineText value={String(u.values[column.id] ?? "")} /> : <span className={cn("tabular-nums", best != null && u.values[column.id] === best && "font-semibold text-primary")}>{valueText(u.values[column.id], column)}</span>}</TableCell>)}
              </TableRow>;
            })}</TableBody>
          </Table>
        </div>
      </section>}

      <section>
        <h3 className="mb-2 font-semibold">International-student perspective</h3>
        <div className="grid gap-4 lg:grid-cols-2">{selected.map((u) => <Narrative key={u.id} university={u} />)}</div>
      </section>
    </div>
  );
}

function UniversityPicker({ label, color, value, rows, onChange, onRemove }: {
  label: string; color: string; value: DatasetRow; rows: DatasetRow[]; onChange: (id: string) => void; onRemove?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = q ? rows.filter((row) => `${row.label} ${row.sublabel ?? ""}`.toLowerCase().includes(q)) : rows;

  return (
    <div className="space-y-1">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />{label}</span>
      <div className="flex items-center gap-1">
        <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}>
          <PopoverTrigger asChild>
            <Button variant="outline" role="combobox" aria-expanded={open} aria-label={label} className="w-72 max-w-full justify-between font-normal">
              <span className="truncate">{value.label}</span><ChevronsUpDown className="opacity-50" aria-hidden />
            </Button>
          </PopoverTrigger>
          {/* z above Leaflet panes/controls (≤1000) so the list never renders under the map */}
          <PopoverContent align="start" className="z-[1100] w-80 p-2">
            <Input autoFocus placeholder="Search universities or cities…" aria-label="Search universities" value={query} onChange={(e) => setQuery(e.target.value)} />
            <ul role="listbox" aria-label={label} className="max-h-72 overflow-y-auto">
              {matches.map((row) => (
                <li key={row.id} role="option" aria-selected={row.id === value.id}>
                  <button type="button" onClick={() => { onChange(row.id); setOpen(false); setQuery(""); }}
                    className={cn("w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none", row.id === value.id && "font-semibold text-primary")}>
                    {row.label}{row.sublabel && <span className="block text-xs text-muted-foreground">{row.sublabel}</span>}
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">No matches</li>}
            </ul>
          </PopoverContent>
        </Popover>
        {onRemove && <Button variant="ghost" size="icon" aria-label={`Remove ${value.label}`} onClick={onRemove}><X aria-hidden /></Button>}
      </div>
    </div>
  );
}

function UniversityRadar({ dataset, rows }: { dataset: ComparativeDataset; rows: DatasetRow[] }) {
  const axes = dataset.columns.filter((c) => (c.kind === "rank" || c.kind === "number") && dataset.rows.some((r) => typeof r.values[c.id] === "number"));
  if (axes.length < 3) return null;
  const data = axes.map((column) => {
    const all = dataset.rows.map((r) => r.values[column.id]).filter((v): v is number => typeof v === "number");
    const point: Record<string, string | number> = { axis: column.shortLabel ?? column.label };
    for (const row of rows) {
      point[row.id] = radarAxisScore(column, row.values[column.id], all) ?? 0;
      point[`raw:${row.id}`] = valueText(row.values[column.id], column);
    }
    return point;
  });

  return (
    <section>
      <h3 className="font-semibold">Metric profile</h3>
      <p className="mb-2 text-xs text-muted-foreground">Further out is better. Each axis is scaled against every university in this list (ranks on a log scale); missing values sit at the centre. Hover for the actual figure.</p>
      <figure className="m-0" role="img" aria-label={`Metric radar for ${rows.map((r) => r.label).join(", ")}`}>
        <ResponsiveContainer width="100%" height={380}>
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            {rows.map((row, i) => (
              <Radar key={row.id} name={`${pinLetter(i)}: ${row.label}`} dataKey={row.id} stroke={SERIES[i % SERIES.length]} fill={SERIES[i % SERIES.length]} fillOpacity={0.15} />
            ))}
            <Tooltip formatter={(_value, name, item) => [String((item.payload as Record<string, unknown>)[`raw:${String(item.dataKey)}`]), name]} />
            <Legend />
          </RadarChart>
        </ResponsiveContainer>
      </figure>
    </section>
  );
}

function Narrative({ university }: { university: DatasetRow }) {
  const detail = university.detail;
  return <article className="space-y-3 rounded-lg border p-4">
    <div><h4 className="font-semibold">{university.label}</h4>{university.sublabel && <p className="text-xs text-muted-foreground">{university.sublabel}</p>}</div>
    {detail?.summary && <p className="text-muted-foreground">{detail.summary}</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {detail?.pros?.length ? <div><h5 className="mb-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Pros</h5><ul className="space-y-1">{detail.pros.map((item, index) => <li key={index} className="flex gap-2"><span className="text-emerald-600">+</span><span>{item.text}</span></li>)}</ul></div> : null}
      {detail?.cons?.length ? <div><h5 className="mb-1 text-xs font-semibold text-rose-700 dark:text-rose-400">Cons</h5><ul className="space-y-1">{detail.cons.map((item, index) => <li key={index} className="flex gap-2"><span className="text-rose-600">−</span><span>{item.text}</span></li>)}</ul></div> : null}
    </div>
    {detail?.note && <p><span className="font-medium">Profile check: </span>{detail.note}</p>}
    {detail?.links?.length ? <div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-3">{detail.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink className="size-3" aria-hidden />{link.title}</a>)}</div> : null}
  </article>;
}
