import { describe, expect, it } from "vitest";
import {
  GAD7_KEYS,
  Gad7Indicators,
  PHQ9_KEYS,
  Phq9Indicators,
  formatScreeningBandMessage,
  getGad7SeverityBand,
  getPhq9SeverityBand,
  mergeIndicators,
  scoreGad7,
  scorePhq9,
} from "@/lib/scoring";

function makePhq9WithSum(
  scores: Partial<Record<(typeof PHQ9_KEYS)[number], 0 | 1 | 2 | 3>>
): Phq9Indicators {
  const out: Phq9Indicators = {};
  for (const [k, v] of Object.entries(scores)) {
    if (v !== undefined) {
      out[k as (typeof PHQ9_KEYS)[number]] = {
        score: v,
        evidence: `User quote for ${k}`,
      };
    }
  }
  return out;
}

function makeGad7WithSum(
  scores: Partial<Record<(typeof GAD7_KEYS)[number], 0 | 1 | 2 | 3>>
): Gad7Indicators {
  const out: Gad7Indicators = {};
  for (const [k, v] of Object.entries(scores)) {
    if (v !== undefined) {
      out[k as (typeof GAD7_KEYS)[number]] = {
        score: v,
        evidence: `User quote for ${k}`,
      };
    }
  }
  return out;
}

describe("PHQ-9 scoring and severity bands", () => {
  it("maps exact PHQ-9 band boundaries", () => {
    expect(getPhq9SeverityBand(0)).toBe("minimal");
    expect(getPhq9SeverityBand(4)).toBe("minimal");
    expect(getPhq9SeverityBand(5)).toBe("mild");
    expect(getPhq9SeverityBand(9)).toBe("mild");
    expect(getPhq9SeverityBand(10)).toBe("moderate");
    expect(getPhq9SeverityBand(14)).toBe("moderate");
    expect(getPhq9SeverityBand(15)).toBe("moderately severe");
    expect(getPhq9SeverityBand(19)).toBe("moderately severe");
    expect(getPhq9SeverityBand(20)).toBe("severe");
    expect(getPhq9SeverityBand(27)).toBe("severe");
  });

  it("returns insufficient information when fewer than 5 of 9 items are covered", () => {
    const partial = makePhq9WithSum({
      item1: 2,
      item2: 2,
      item3: 3,
      item4: 2,
    });
    const res = scorePhq9(partial);
    expect(res.coveredCount).toBe(4);
    expect(res.hasSufficientCoverage).toBe(false);
    expect(res.total).toBeNull();
    expect(res.band).toBe("insufficient information");
  });

  it("computes total and band once 5 or more items are covered", () => {
    const covered = makePhq9WithSum({
      item1: 2,
      item2: 2,
      item3: 2,
      item4: 2,
      item5: 2,
    });
    const res = scorePhq9(covered);
    expect(res.coveredCount).toBe(5);
    expect(res.hasSufficientCoverage).toBe(true);
    expect(res.total).toBe(10);
    expect(res.band).toBe("moderate");
  });

  it("triggers item-9 escalation on any non-zero item9 score, even with partial coverage or all other items 0", () => {
    const resZero = scorePhq9(
      makePhq9WithSum({
        item1: 0,
        item2: 0,
        item3: 0,
        item4: 0,
        item5: 0,
        item9: 0,
      })
    );
    expect(resZero.total).toBe(0);
    expect(resZero.band).toBe("minimal");
    expect(resZero.item9Triggered).toBe(false);

    const resPartial = scorePhq9(makePhq9WithSum({ item9: 1 }));
    expect(resPartial.item9Triggered).toBe(true);
    expect(resPartial.total).toBeNull();
    expect(resPartial.band).toBe("insufficient information");

    const resOnlyItem9NonZero = scorePhq9(
      makePhq9WithSum({
        item1: 0,
        item2: 0,
        item3: 0,
        item4: 0,
        item5: 0,
        item9: 1,
      })
    );
    expect(resOnlyItem9NonZero.item9Triggered).toBe(true);
    expect(resOnlyItem9NonZero.total).toBe(1);
    expect(resOnlyItem9NonZero.band).toBe("minimal");
  });

  it.each([
    {
      scores: { item1: 0, item2: 0, item3: 0, item4: 0, item5: 0 },
      expectedTotal: 0,
      expectedBand: "minimal",
    },
    {
      scores: { item1: 1, item2: 1, item3: 1, item4: 1, item5: 0 },
      expectedTotal: 4,
      expectedBand: "minimal",
    },
    {
      scores: { item1: 1, item2: 1, item3: 1, item4: 1, item5: 1 },
      expectedTotal: 5,
      expectedBand: "mild",
    },
    {
      scores: { item1: 2, item2: 2, item3: 2, item4: 2, item5: 1 },
      expectedTotal: 9,
      expectedBand: "mild",
    },
    {
      scores: { item1: 2, item2: 2, item3: 2, item4: 2, item5: 2 },
      expectedTotal: 10,
      expectedBand: "moderate",
    },
    {
      scores: { item1: 3, item2: 3, item3: 3, item4: 3, item5: 2 },
      expectedTotal: 14,
      expectedBand: "moderate",
    },
    {
      scores: { item1: 3, item2: 3, item3: 3, item4: 3, item5: 3 },
      expectedTotal: 15,
      expectedBand: "moderately severe",
    },
    {
      scores: {
        item1: 3,
        item2: 3,
        item3: 3,
        item4: 3,
        item5: 3,
        item6: 2,
        item7: 2,
      },
      expectedTotal: 19,
      expectedBand: "moderately severe",
    },
    {
      scores: {
        item1: 3,
        item2: 3,
        item3: 3,
        item4: 3,
        item5: 3,
        item6: 3,
        item7: 2,
      },
      expectedTotal: 20,
      expectedBand: "severe",
    },
    {
      scores: {
        item1: 3,
        item2: 3,
        item3: 3,
        item4: 3,
        item5: 3,
        item6: 3,
        item7: 3,
        item8: 3,
        item9: 3,
      },
      expectedTotal: 27,
      expectedBand: "severe",
    },
  ] as const)(
    "scores PHQ-9 boundary total $expectedTotal as $expectedBand",
    ({ scores, expectedTotal, expectedBand }) => {
      const res = scorePhq9(makePhq9WithSum(scores));
      expect(res.total).toBe(expectedTotal);
      expect(res.band).toBe(expectedBand);
    }
  );
});

describe("GAD-7 scoring and severity bands", () => {
  it("maps exact GAD-7 band boundaries", () => {
    expect(getGad7SeverityBand(0)).toBe("minimal");
    expect(getGad7SeverityBand(4)).toBe("minimal");
    expect(getGad7SeverityBand(5)).toBe("mild");
    expect(getGad7SeverityBand(9)).toBe("mild");
    expect(getGad7SeverityBand(10)).toBe("moderate");
    expect(getGad7SeverityBand(14)).toBe("moderate");
    expect(getGad7SeverityBand(15)).toBe("severe");
    expect(getGad7SeverityBand(21)).toBe("severe");
  });

  it("returns insufficient information when fewer than 4 of 7 items are covered", () => {
    const partial = makeGad7WithSum({
      item1: 3,
      item2: 3,
      item3: 3,
    });
    const res = scoreGad7(partial);
    expect(res.coveredCount).toBe(3);
    expect(res.hasSufficientCoverage).toBe(false);
    expect(res.total).toBeNull();
    expect(res.band).toBe("insufficient information");
  });

  it("computes total and band once 4 or more items are covered", () => {
    const covered = makeGad7WithSum({
      item1: 2,
      item2: 1,
      item3: 1,
      item4: 1,
    });
    const res = scoreGad7(covered);
    expect(res.coveredCount).toBe(4);
    expect(res.hasSufficientCoverage).toBe(true);
    expect(res.total).toBe(5);
    expect(res.band).toBe("mild");
  });

  it.each([
    {
      scores: { item1: 0, item2: 0, item3: 0, item4: 0 },
      expectedTotal: 0,
      expectedBand: "minimal",
    },
    {
      scores: { item1: 1, item2: 1, item3: 1, item4: 1 },
      expectedTotal: 4,
      expectedBand: "minimal",
    },
    {
      scores: { item1: 2, item2: 1, item3: 1, item4: 1 },
      expectedTotal: 5,
      expectedBand: "mild",
    },
    {
      scores: { item1: 3, item2: 2, item3: 2, item4: 2 },
      expectedTotal: 9,
      expectedBand: "mild",
    },
    {
      scores: { item1: 3, item2: 3, item3: 2, item4: 2 },
      expectedTotal: 10,
      expectedBand: "moderate",
    },
    {
      scores: { item1: 3, item2: 3, item3: 3, item4: 3, item5: 2 },
      expectedTotal: 14,
      expectedBand: "moderate",
    },
    {
      scores: { item1: 3, item2: 3, item3: 3, item4: 3, item5: 3 },
      expectedTotal: 15,
      expectedBand: "severe",
    },
    {
      scores: {
        item1: 3,
        item2: 3,
        item3: 3,
        item4: 3,
        item5: 3,
        item6: 3,
        item7: 3,
      },
      expectedTotal: 21,
      expectedBand: "severe",
    },
  ] as const)(
    "scores GAD-7 boundary total $expectedTotal as $expectedBand",
    ({ scores, expectedTotal, expectedBand }) => {
      const res = scoreGad7(makeGad7WithSum(scores));
      expect(res.total).toBe(expectedTotal);
      expect(res.band).toBe(expectedBand);
    }
  );
});

describe("mergeIndicators & screening language", () => {
  it("keeps the highest evidenced score per item across turns", () => {
    const turn1: Phq9Indicators = {
      item1: { score: 2, evidence: "barely enjoy anything" },
      item3: { score: 1, evidence: "waking up early" },
    };
    const turn2: Phq9Indicators = {
      item1: { score: 1, evidence: "a bit tired of hobbies" },
      item3: { score: 3, evidence: "no sleep all week" },
      item4: { score: 2, evidence: "exhausted daily" },
    };

    const merged = mergeIndicators(turn1, turn2, PHQ9_KEYS);
    expect(merged.item1?.score).toBe(2);
    expect(merged.item3?.score).toBe(3);
    expect(merged.item4?.score).toBe(2);
  });

  it("formats non-diagnostic screening language", () => {
    const msg = formatScreeningBandMessage("PHQ-9", "moderate");
    expect(msg).toContain("moderate symptoms on the PHQ-9 screening scale");
    expect(msg).toContain("not a diagnosis");
    expect(msg.toLowerCase()).not.toContain("you have depression");
  });
});
