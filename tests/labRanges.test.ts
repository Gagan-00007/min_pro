import { describe, expect, it } from "vitest";
import { evaluateLabFlag } from "@/config/labRanges";

describe("evaluateLabFlag boundaries", () => {
  it("evaluates TSH boundaries (low <0.4, normal 0.4-4.5, high >4.5)", () => {
    expect(evaluateLabFlag("tsh", 0.39)).toBe("low");
    expect(evaluateLabFlag("tsh", 0.4)).toBe("normal");
    expect(evaluateLabFlag("tsh", 4.5)).toBe("normal");
    expect(evaluateLabFlag("tsh", 4.51)).toBe("high");
  });

  it("evaluates Vitamin D3 boundaries (low <20, borderline 20-29.x, normal >=30)", () => {
    expect(evaluateLabFlag("vitaminD3", 19.9)).toBe("low");
    expect(evaluateLabFlag("vitaminD3", 20)).toBe("borderline");
    expect(evaluateLabFlag("vitaminD3", 29)).toBe("borderline");
    expect(evaluateLabFlag("vitaminD3", 30)).toBe("normal");
  });

  it("evaluates Vitamin B12 boundaries (low <200, borderline 200-300, normal >300)", () => {
    expect(evaluateLabFlag("b12", 199)).toBe("low");
    expect(evaluateLabFlag("b12", 200)).toBe("borderline");
    expect(evaluateLabFlag("b12", 300)).toBe("borderline");
    expect(evaluateLabFlag("b12", 301)).toBe("normal");
  });

  it("evaluates Ferritin boundaries (low <30, normal >=30)", () => {
    expect(evaluateLabFlag("ferritin", 29.9)).toBe("low");
    expect(evaluateLabFlag("ferritin", 30)).toBe("normal");
  });

  it("evaluates Hemoglobin boundaries (low <12, normal >=12)", () => {
    expect(evaluateLabFlag("hemoglobin", 11.9)).toBe("low");
    expect(evaluateLabFlag("hemoglobin", 12)).toBe("normal");
  });
});
