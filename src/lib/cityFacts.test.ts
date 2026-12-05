import { describe, it, expect } from "vitest";
import { getCityFacts, getDatasets } from "@/lib/data";
import { cityFactsSchema } from "@/lib/schema";
import raw from "@/data/city-facts/germany.json";

describe("city facts", () => {
  it("validates against the schema", () => {
    expect(cityFactsSchema.safeParse(raw).success).toBe(true);
  });
  it("covers every city facet value of the Germany university list", () => {
    const facts = getCityFacts("germany");
    const cities = new Set((getDatasets("germany").universities?.rows ?? []).map((r) => (r.sublabel ?? "").split(",")[0].trim()));
    for (const city of cities) {
      const names = city.split(" / ");
      for (const name of names) expect(facts.find((f) => f.city === name), name).toBeTruthy();
    }
  });
  it("links profiled cities to the city scoreboard", () => {
    const facts = getCityFacts("germany");
    const ids = new Set((getDatasets("germany").cities?.rows ?? []).map((r) => r.id));
    for (const f of facts.filter((x) => x.profileId)) expect(ids.has(f.profileId!), f.city).toBe(true);
    expect(facts.find((f) => f.city === "Hamburg")?.profileId).toBe("hamburg");
  });
  it("records official population and area for Berlin", () => {
    const berlin = getCityFacts("germany").find((f) => f.city === "Berlin");
    expect(berlin?.population).toBe(3700577);
    expect(berlin?.areaKm2).toBeCloseTo(891.12);
  });
});
