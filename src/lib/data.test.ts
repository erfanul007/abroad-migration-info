import { describe, it, expect } from "vitest";
import { categories, countries, getDatasets, getScoredCountry, profile, scoredCountries } from "@/lib/data";
import { validateCountry } from "@/lib/schema";

describe("data integrity", () => {
  it("loads 15 categories summing to 100", () => {
    expect(categories).toHaveLength(15);
    expect(categories.reduce((a, c) => a + c.weight, 0)).toBe(100);
  });
  it("loads 20 countries", () => {
    expect(countries).toHaveLength(20);
  });
  it("includes the United Kingdom with the exact Natural Earth name (for the map join) and GB iso", () => {
    const uk = getScoredCountry("GB");
    expect(uk?.id).toBe("united-kingdom");
    expect(uk?.name).toBe("United Kingdom"); // must match world-atlas feature name or map won't shade
  });
  it("every country validates against the category catalogue (known ids, factor membership, scored-completeness, in-range scores)", () => {
    for (const c of countries) {
      expect(validateCountry(c, categories)).toEqual([]);
    }
  });
  it("exposes ranked, scored countries with 1-based ranks", () => {
    expect(scoredCountries[0].rank).toBe(1);
    expect(scoredCountries.every((c) => c.overall >= 0 && c.overall <= 100)).toBe(true);
  });
  it("has a profile with a pathway", () => {
    expect(profile.pathway.length).toBeGreaterThan(0);
  });
  it("getScoredCountry finds by iso and by id, undefined otherwise", () => {
    expect(getScoredCountry("DE")?.id).toBe("germany");
    expect(getScoredCountry("germany")?.id).toBe("germany");
    expect(getScoredCountry("ZZ")).toBeUndefined();
  });
});

describe("supplementary datasets", () => {
  it("models a job-first city board with pathway-neutral conversion evidence", () => {
    const cities = getDatasets("germany").cities!;
    const scored = cities.columns.filter((column) => column.kind === "score");
    expect(scored.reduce((sum, column) => sum + (column.weight ?? 0), 0)).toBe(100);
    expect(scored.map((column) => [column.id, column.weight])).toEqual([
      ["jobs", 22], ["conv", 18], ["scale-pay", 12], ["comp", 9], ["rent", 9],
      ["cost", 7], ["pt", 6], ["eng", 6], ["safe", 5], ["conn", 3], ["comm", 3],
    ]);
    expect(cities.columns.find((column) => column.id === "anm")).toBeUndefined();
    expect(cities.columns.find((column) => column.id === "natTime")).toBeUndefined();
    for (const row of cities.rows) {
      expect(row.values.anm).toBeUndefined();
      expect(row.values.natTime).toBeUndefined();
      expect(row.detail?.immigration).toMatchObject({
        publishedTime: expect.any(String), timeScope: expect.any(String),
        applicationChannel: expect.any(String), workStart: expect.any(String),
        confidence: expect.stringMatching(/^(high|medium|low)$/),
        asOf: expect.stringMatching(/^2026-/),
      });
      expect("naturalisation" in (row.detail?.immigration ?? {})).toBe(false);
    }
  });
  it("encodes the audited Chancenkarte→Blue Card conversion evidence discipline for every German city", () => {
    const cities = getDatasets("germany").cities!;
    for (const row of cities.rows) {
      const imm = row.detail?.immigration;
      expect(imm, `${row.id} carries immigration evidence`).toBeTruthy();
      if (!imm) continue;
      // §81(4) lawful residence must be distinguished from §81(5a) permission to exceed the 20h limit
      expect(imm.workStart, `${row.id} workStart cites §81(4)`).toContain("§81(4)");
      expect(imm.workStart, `${row.id} workStart cites §81(5a)`).toContain("§81(5a)");
      // no false precision: an unpublished decision time cannot be labelled high confidence
      if (/^not published/i.test(imm.publishedTime)) {
        expect(imm.confidence, `${row.id} unpublished ⇒ not high confidence`).not.toBe("high");
      }
      // high confidence must rest on a concrete published time, never "Not published"
      if (imm.confidence === "high") {
        expect(
          /^not published/i.test(imm.publishedTime),
          `${row.id} high confidence needs a concrete published time`,
        ).toBe(false);
      }
      // eAT card production must never be presented as the total/decision time
      if (/eAT|Bundesdruckerei|card production/i.test(imm.timeScope)) {
        expect(
          imm.timeScope,
          `${row.id} eAT/card production flagged as production, not total`,
        ).toMatch(/excludes|additional|\bextra\b|on top|card production|production step|not (the )?(total|processing|decision|substantive)/i);
      }
    }
  });
  it("returns {} for a country with no datasets and for an unknown code", () => {
    expect(getDatasets("france")).toEqual({});
    expect(getDatasets("ZZ")).toEqual({});
  });
  it("Germany exposes both cities and universities datasets", () => {
    const de = getDatasets("germany");
    expect(de.cities?.kind).toBe("cities");
    expect(de.cities?.scale).toBe("score");
    expect(de.universities?.kind).toBe("universities");
    expect(de.universities?.scale).toBe("rank");
    // resolvable by iso too
    expect(getDatasets("DE").cities?.countryId).toBe("germany");
  });

  it("includes only fully evidenced nationwide or Berlin-region English-CS university candidates", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    const listedCityRankExceptions = new Set([
      "bht-berlin", "btu-cottbus", "htw-berlin", "hwr-berlin",
      "frankfurt-uas", "th-koeln", "tuhh", "haw-hamburg", "fh-dortmund",
      "hft-stuttgart", "fh-aachen", "leuphana",
    ]);

    for (const row of rows) {
      const rankCeiling = listedCityRankExceptions.has(row.id) ? 3200 : 1000;
      expect(row.values.overallRank, `${row.id} satisfies its geographic rank ceiling`).toBeLessThanOrEqual(rankCeiling);
      expect(row.values.nonEuTuition, `${row.id} stays within the tuition ceiling`).toBeLessThanOrEqual(5000);
      expect(row.values.programs, `${row.id} lists a qualifying programme`).toEqual(expect.any(String));
      expect(row.values.language, `${row.id} documents the English path`).toMatch(/English/i);
      expect(row.values.applicationRoute, `${row.id} documents international application`).toEqual(expect.any(String));
      expect(row.values.tuition, `${row.id} explains tuition`).toEqual(expect.any(String));
      expect(row.location?.sourceUrl, `${row.id} has a sourced map location`).toMatch(/^https:\/\//);
      expect(row.detail?.links?.length ?? 0, `${row.id} has cross-checkable evidence`).toBeGreaterThanOrEqual(2);
    }
  });
  it("fully enriches every newly added top-1,000 university row", () => {
    const rows = new Map((getDatasets("germany").universities?.rows ?? []).map((row) => [row.id, row]));
    const newIds = [
      "tum", "muenster", "wuerzburg", "kiel", "marburg", "saarland", "bielefeld", "bremen",
      "regensburg", "ulm", "konstanz", "rostock", "tu-braunschweig", "bayreuth", "mannheim",
      "rptu-kaiserslautern", "giessen", "ovgu-magdeburg", "luebeck", "kassel", "augsburg",
      "wuppertal", "chemnitz", "oldenburg", "trier", "paderborn", "siegen", "osnabrueck",
    ];
    const rankIds = ["cse", "ai", "ml", "ds", "swe"];
    const winterOnlyIds = new Set([
      "bielefeld", "bremen", "ulm", "konstanz", "giessen", "wuppertal",
      "chemnitz", "oldenburg", "siegen",
    ]);
    const genericTimeline = /exact .*must be taken|use the .*target|target-cycle|programme-specific target|subject to programme rules/i;
    const genericNarrative = /A qualifying public German option under the top-1,000 rank/i;

    for (const id of newIds) {
      const row = rows.get(id);
      expect(row, `${id} remains present`).toBeTruthy();
      if (!row) continue;
      expect(row.values.applicationWindow, `${id} has a researched timeline`).not.toMatch(genericTimeline);
      expect(row.detail?.summary, `${id} has a university-specific assessment`).not.toMatch(genericNarrative);
      expect(row.location?.label, `${id} has a resolved programme-campus pin`).not.toMatch(/approximate/i);
      expect(row.detail?.links?.length ?? 0, `${id} has programme, admission, fee and rank evidence`).toBeGreaterThanOrEqual(4);
      expect(row.tags?.includes("Summer ’27"), `${id} has an intake-accurate summer chip`).toBe(!winterOnlyIds.has(id));
      if (row.tags?.includes("uni-assist")) {
        expect(row.values.applicationFee, `${id} records its foreign-credential application fee`).toBeGreaterThan(0);
      }

      const missingRanks = rankIds.filter((rankId) => typeof row.values[rankId] !== "number");
      if (missingRanks.length > 0) {
        expect(row.detail?.note, `${id} explicitly names unavailable EduRank topics`).toContain(
          `Unavailable EduRank topics: ${missingRanks.join(", ")}`,
        );
      }
    }
  });
  it("fully evidences every listed-city coverage addition", () => {
    const rows = new Map((getDatasets("germany").universities?.rows ?? []).map((row) => [row.id, row]));
    const regionalIds = [
      "bht-berlin", "btu-cottbus", "htw-berlin", "hwr-berlin",
      "frankfurt-uas", "university-cologne", "th-koeln", "leipzig-university",
      "hft-stuttgart", "fh-aachen",
    ];

    for (const id of regionalIds) {
      const row = rows.get(id);
      expect(row, `${id} is retained`).toBeTruthy();
      if (!row) continue;
      expect(row.values.overallRank).toBeLessThanOrEqual(3200);
      expect(row.values.nonEuTuition).toBeLessThanOrEqual(5000);
      expect(row.values.applicationWindow).toEqual(expect.any(String));
      expect(row.values.semesterFee).toEqual(expect.any(String));
      expect(row.location?.label).toMatch(/^Address pin/);
      expect(row.detail?.links?.length ?? 0).toBeGreaterThanOrEqual(5);
    }
  });

  it("includes the approved formal-city Berlin commuter alternatives with complete scored evidence", () => {
    const cities = getDatasets("germany").cities!;
    const requiredIds = [
      "brandenburg-an-der-havel", "cottbus", "frankfurt-oder", "oranienburg",
      "falkensee", "bernau-bei-berlin", "eberswalde",
    ];
    const scoreIds = cities.columns.filter((column) => column.kind === "score").map((column) => column.id);

    for (const id of requiredIds) {
      const row = cities.rows.find((candidate) => candidate.id === id);
      expect(row, `${id} is present`).toBeTruthy();
      if (!row) continue;
      expect(row.location, `${id} has a map location`).toBeTruthy();
      expect(row.detail?.links?.length ?? 0, `${id} has official evidence links`).toBeGreaterThanOrEqual(2);
      expect(row.detail?.immigration, `${id} documents its responsible authority`).toBeTruthy();
      for (const scoreId of scoreIds) {
        const score = row.values[scoreId];
        expect(typeof score, `${id}.${scoreId} is numeric`).toBe("number");
        expect(score, `${id}.${scoreId} is within the absolute score scale`).toBeGreaterThanOrEqual(0);
        expect(score, `${id}.${scoreId} is within the absolute score scale`).toBeLessThanOrEqual(100);
      }
    }
  });
  it("Germany cities score-column weights sum to 100", () => {
    const cols = getDatasets("germany").cities?.columns ?? [];
    const sum = cols.filter((c) => c.kind === "score").reduce((a, c) => a + (c.weight ?? 0), 0);
    expect(sum).toBe(100);
  });
  it("prioritises jobs over conversion and exposes score columns in descending-weight order", () => {
    const scored = getDatasets("germany").cities?.columns.filter((column) => column.kind === "score") ?? [];
    expect(scored.map((column) => [column.id, column.weight])).toEqual([
      ["jobs", 22], ["conv", 18], ["scale-pay", 12], ["comp", 9], ["rent", 9],
      ["cost", 7], ["pt", 6], ["eng", 6], ["safe", 5], ["conn", 3], ["comm", 3],
    ]);
  });
  it("uses concise one-word labels for every city-table column", () => {
    const columns = getDatasets("germany").cities?.columns ?? [];
    for (const column of columns) {
      expect(column.label, `${column.id}.label`).toMatch(/^\S+$/);
      expect(column.shortLabel ?? column.label, `${column.id}.shortLabel`).toMatch(/^\S+$/);
    }
  });
  it("covers every listed city where a qualifying local university was found", () => {
    const de = getDatasets("germany");
    const locations = (de.universities?.rows ?? []).map((row) => row.sublabel?.toLocaleLowerCase("de") ?? "");
    const newlyCovered = ["Frankfurt am Main", "Cologne", "Leipzig"];

    for (const city of newlyCovered) {
      expect(
        locations.some((location) => location.includes(city.toLocaleLowerCase("de"))),
        `${city} has at least one qualifying local university`,
      ).toBe(true);
    }
  });

  it("keeps researched cities without a qualifying local university independently scoped", () => {
    const de = getDatasets("germany");
    const locations = (de.universities?.rows ?? []).map((row) => row.sublabel?.toLocaleLowerCase("de") ?? "");
    const researchedWithoutLocalMatch = [
      "Brandenburg an der Havel", "Frankfurt (Oder)", "Oranienburg",
      "Falkensee", "Bernau bei Berlin", "Eberswalde",
    ];
    const commuterOnly = researchedWithoutLocalMatch.filter(
      (city) => !locations.some((location) => location.includes(city.toLocaleLowerCase("de"))),
    );

    expect(commuterOnly.sort()).toEqual([...researchedWithoutLocalMatch].sort());
  });
  it("provides an overall rank for every university and documents unavailable subject ranks", () => {
    const universities = getDatasets("germany").universities?.rows ?? [];
    expect(
      universities.filter((row) => typeof row.values.overallRank !== "number").map((row) => row.id),
    ).toEqual([]);

    const rankIds = ["cse", "ai", "ml", "ds", "swe"];
    const missing = universities.flatMap((row) =>
      rankIds
        .filter((rankId) => typeof row.values[rankId] !== "number")
        .map((rankId) => `${row.id}.${rankId}`),
    );

    const incompleteRows = [...new Set(missing.map((item) => item.split(".")[0]))];
    for (const id of incompleteRows) {
      const row = universities.find((candidate) => candidate.id === id);
      expect(row?.detail?.note, `${id} explains incomplete rankings`).toMatch(/EduRank.*(not|no matching|partial|six-field)/i);
    }
  });
  it("provides a reviewed Germany-area map location for every German university", () => {
    const universities = getDatasets("germany").universities?.rows ?? [];
    const invalid = universities
      .filter((row) => !row.location
        || row.location.lat < 47 || row.location.lat > 55.2
        || row.location.lng < 5.5 || row.location.lng > 15.6
        || !row.location.sourceUrl.startsWith("https://"))
      .map((row) => row.id);

    expect(invalid).toEqual([]);
  });

  it("provides a reviewed Germany-area map location for every German city", () => {
    const rows = getDatasets("germany").cities?.rows ?? [];
    const invalid = rows
      .filter((row) => !row.location
        || row.location.lat < 47 || row.location.lat > 55.2
        || row.location.lng < 5.5 || row.location.lng > 15.6
        || !row.location.sourceUrl.startsWith("https://"))
      .map((row) => row.id);
    expect(invalid).toEqual([]);
  });
  it("uses one clear chip per question: status, tuition, summer start, route", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    const idsWith = (tag: string) => rows.filter((row) => row.tags?.includes(tag)).map((row) => row.id).sort();
    // status: can she apply for Summer 2027 today? at most one per row (winter-only rows need none)
    const openingTag = /^Opens (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) ’(26|27)$/;
    const fixedStatus = new Set(["Open now", "Closed now", "Dates unverified"]);
    const isStatus = (tag: string) => fixedStatus.has(tag) || openingTag.test(tag);
    const tuition = new Set(["Tuition-free", "Tuition fee", "Tuition unclear"]);
    const other = new Set(["Summer ’27", "Winter ’27", "uni-assist"]);

    expect(rows.flatMap((row) => row.tags ?? []).filter((tag) => !isStatus(tag) && !tuition.has(tag) && !other.has(tag))).toEqual([]);
    expect(rows.filter((row) => (row.tags ?? []).filter(isStatus).length > 1).map((row) => row.id)).toEqual([]);
    expect(rows.filter((row) => (row.tags ?? []).filter((t) => tuition.has(t)).length !== 1).map((row) => row.id)).toEqual([]);

    // tuition chip agrees with the recorded non-EU tuition
    for (const row of rows) {
      const fee = Number(row.values.nonEuTuition ?? 0);
      if (row.tags?.includes("Tuition-free")) expect(fee, `${row.id} free`).toBe(0);
      if (row.tags?.includes("Tuition fee")) expect(fee, `${row.id} fee`).toBeGreaterThan(0);
    }
    // a Summer ’27 chip means a summer 2027 intake exists for Bangladeshi applicants
    for (const row of rows) {
      if (row.values.summerDeadline) expect(row.tags, `${row.id} has a summer deadline`).toContain("Summer ’27");
    }
    // deadline columns hold an ISO date, an ISO week, or nothing
    for (const row of rows) for (const id of ["summerDeadline", "winterDeadline"]) {
      expect(String(row.values[id] ?? ""), `${row.id} ${id}`).toMatch(/^(\d{4}-\d{2}-\d{2}|\d{4}-W\d{2})?$/);
    }
    // the uni-assist chip mirrors the documented route: a full uni-assist application or a uni-assist VPD
    const usesUniAssist = (route: string) => /uni-assist/i.test(route) && !/(no|not|without)[^;.]{0,20}uni-assist|uni-assist (not|is not)/i.test(route);
    for (const row of rows) {
      expect(row.tags?.includes("uni-assist"), `${row.id} uni-assist chip matches its route`).toBe(usesUniAssist(String(row.values.applicationRoute ?? "")));
    }
    // Open now: a window for an international applicant includes the dataset review date (dated or recurring)
    for (const row of idsWith("Open now")) {
      expect(String(rows.find((r) => r.id === row)?.values.applicationWindow), `${row} explains its open state`).toMatch(/open now/i);
    }
    // status is about Summer 2027 only, so it must agree with the summer chip and summer deadline (as of the review date)
    for (const row of rows) {
      const summer = String(row.values.summerDeadline ?? "");
      const intakes = String(row.values.intakes ?? "");
      expect(row.tags?.includes("Summer ’27"), `${row.id} summer chip matches intakes`).toBe(intakes.includes("Summer 2027"));
      expect(row.tags?.includes("Winter ’27"), `${row.id} winter chip matches intakes`).toBe(intakes.includes("Winter 2027"));
      if (!row.tags?.includes("Summer ’27")) expect(row.tags?.some((t) => t === "Open now" || t === "Closed now"), `${row.id} winter-only has no summer status`).toBe(false);
      else if (summer && summer < "2026-12-05") expect(row.tags, `${row.id} summer closed`).toContain("Closed now");
      else expect(row.tags, `${row.id} summer not closed`).not.toContain("Closed now");
    }
    expect(idsWith("Open now")).toEqual([
      "augsburg", "bayreuth", "btu-cottbus", "fh-dortmund", "freiburg", "haw-hamburg", "heidelberg", "hft-stuttgart",
      "kassel", "kiel", "kit", "marburg", "muenster", "stuttgart", "tu-berlin", "tu-darmstadt", "tu-dortmund", "tuhh",
    ]);
    expect(idsWith("Tuition unclear")).toEqual(["tum"]);
  });
  it("targets public universities only, so no row carries an ownership tag", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    expect(rows).toHaveLength(62);
    expect(rows.filter((row) => row.tags?.some((tag) => tag === "Public" || tag === "Private")).map((row) => row.id)).toEqual([]);
  });
  it("applies the listed-city rank exception without weakening the nationwide limit", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    const regionalRankExceptions = [
      "bht-berlin", "btu-cottbus", "htw-berlin", "hwr-berlin",
      "frankfurt-uas", "th-koeln", "tuhh", "haw-hamburg", "fh-dortmund",
      "hft-stuttgart", "fh-aachen", "leuphana",
    ];
    expect(rows).toHaveLength(62);
    expect(rows.filter((row) => typeof row.values.overallRank !== "number" || row.values.overallRank > 3200).map((row) => row.id)).toEqual([]);
    expect(rows.filter((row) => typeof row.values.overallRank === "number" && row.values.overallRank > 1000).map((row) => row.id).sort()).toEqual(regionalRankExceptions.sort());
    expect(rows.filter((row) => typeof row.values.nonEuTuition !== "number" || row.values.nonEuTuition > 5000).map((row) => row.id)).toEqual([]);
  });
  it("provides a numeric non-EU tuition amount for every university", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    expect(rows.filter((row) => typeof row.values.nonEuTuition !== "number").map((row) => row.id)).toEqual([]);
  });
  it("provides an application fee for every university with a suitable 2027 CS intake", () => {
    const rows = getDatasets("germany").universities?.rows ?? [];
    const missing = rows
      .filter((row) => !row.tags?.includes("No CS intake ’27"))
      .filter((row) => typeof row.values.applicationFee !== "number")
      .map((row) => row.id);

    expect(missing).toEqual([]);
  });
  it("every dataset countryId resolves to a real country", () => {
    const ids = new Set(countries.map((c) => c.id));
    for (const c of countries) {
      const de = getDatasets(c.id);
      if (de.cities) expect(ids.has(de.cities.countryId)).toBe(true);
      if (de.universities) expect(ids.has(de.universities.countryId)).toBe(true);
    }
  });
});
