import type { CityFact, DatasetRow } from "@/types";
import { formatDate, formatNumber } from "@/lib/formatters";

const fmt = (v: number | null, digits = 0) => (v == null ? "—" : formatNumber(v, digits));

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

/** Tooltip body for one city: official size, IT job market and cost-of-living figures.
 *  `profile` is the city-scoreboard row when the city has been scored; missing figures show "—". */
export function CityInfo({ fact, profile }: { fact: CityFact; profile?: DatasetRow }) {
  const pv = profile?.values ?? {};
  const num = (id: string) => (typeof pv[id] === "number" ? (pv[id] as number) : null);
  const text = (id: string) => (typeof pv[id] === "string" ? (pv[id] as string) : null);
  return (
    <div className="space-y-2">
      <div>
        <p className="font-semibold">{fact.city}</p>
        <p className="text-muted-foreground">{fact.state}</p>
      </div>
      <section>
        <p className="font-medium">Size</p>
        <dl className="space-y-0.5">
          <Row label="Population">{fmt(fact.population)}</Row>
          <Row label="Area">{fact.areaKm2 == null ? "—" : `${formatNumber(fact.areaKm2, 1)} km²`}</Row>
          <Row label="Density">{fact.densityPerKm2 == null ? "—" : `${fmt(fact.densityPerKm2)} /km²`}</Row>
        </dl>
      </section>
      <section>
        <p className="font-medium">IT job market</p>
        <dl className="space-y-0.5">
          <Row label="Registered IT vacancies">{fmt(fact.itVacancies)}</Row>
          {fact.itVacanciesScope && <p className="text-muted-foreground">{fact.itVacanciesScope}</p>}
          <Row label="Jobs score (0–100)">{fmt(num("jobs"))}</Row>
          <Row label="Typical salary">{text("salary") ?? "—"}</Row>
        </dl>
      </section>
      <section>
        <p className="font-medium">Cost of living</p>
        <dl className="space-y-0.5">
          <Row label="Rent per m²">{(fact.rentM2 ?? num("rentM2")) == null ? "—" : `€${formatNumber((fact.rentM2 ?? num("rentM2"))!, 1)}`}</Row>
          <Row label="Centre 1-bed rent">{text("rentCentre") ?? "—"}</Row>
          <Row label="Cost score (0–100)">{fmt(num("cost"))}</Row>
        </dl>
      </section>
      <p className="border-t pt-1 text-[11px] text-muted-foreground">
        Population and area: Destatis, {formatDate(fact.referenceDate)}. IT vacancies: Bundesagentur für Arbeit — only jobs reported to the agency, a small share of the real market.
        {fact.rentScope ? ` Rent: ${fact.rentScope}.` : profile ? " Rent: city scoreboard." : ""}
        {profile ? " Scores, salary and centre rent: city scoreboard." : " Not in the city scoreboard yet — scores not researched."}
      </p>
    </div>
  );
}
