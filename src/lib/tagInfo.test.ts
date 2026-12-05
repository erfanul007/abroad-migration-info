import { describe, it, expect } from "vitest";
import { describeTag } from "@/lib/tagInfo";
import { getDatasets } from "@/lib/data";

describe("describeTag", () => {
  it("explains every tag used in the Germany universities dataset", () => {
    const tags = new Set((getDatasets("germany").universities?.rows ?? []).flatMap((r) => r.tags ?? []));
    for (const tag of tags) expect(describeTag(tag)?.length ?? 0, tag).toBeGreaterThan(40);
  });
  it("names the month for Opens tags", () => {
    expect(describeTag("Opens Feb ’27")).toMatch(/February 2027/);
  });
  it("returns null for an unknown tag", () => {
    expect(describeTag("Nonsense")).toBeNull();
  });
});
