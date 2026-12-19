import { describe, expect, it } from "vitest";
import { normalizeLabUnitAndValue, parseExtractedLabsJson } from "@/lib/labs";

describe("parseExtractedLabsJson and unit conversion", () => {
  it("parses valid JSON with canonical units", () => {
    const raw = JSON.stringify({
      tsh: { value: 6.2, unit: "mIU/L" },
      vitaminD3: { value: 13, unit: "ng/mL" },
      b12: { value: 180, unit: "pg/mL" },
      ferritin: { value: 18, unit: "ng/mL" },
      hemoglobin: { value: 10.5, unit: "g/dL" },
    });

    const res = parseExtractedLabsJson(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.tsh?.value).toBe(6.2);
      expect(res.data.vitaminD3?.value).toBe(13);
      expect(res.data.b12?.value).toBe(180);
      expect(res.data.ferritin?.value).toBe(18);
      expect(res.data.hemoglobin?.value).toBe(10.5);
    }
  });

  it("parses markdown-fenced JSON with null fields", () => {
    const raw = [
      "```json",
      JSON.stringify({
        tsh: { value: 2.5, unit: "uIU/mL" },
        vitaminD3: null,
        b12: null,
        ferritin: null,
        hemoglobin: null,
      }),
      "```",
    ].join("\n");

    const res = parseExtractedLabsJson(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.tsh).toEqual({ value: 2.5, unit: "mIU/L" });
      expect(res.data.vitaminD3).toBeNull();
    }
  });

  it("rejects out-of-range values", () => {
    const badTsh = JSON.stringify({ tsh: { value: 150, unit: "mIU/L" } });
    expect(parseExtractedLabsJson(badTsh).ok).toBe(false);

    const badHb = JSON.stringify({ hemoglobin: { value: -2, unit: "g/dL" } });
    expect(parseExtractedLabsJson(badHb).ok).toBe(false);
  });

  it("converts alternative units accurately", () => {
    // Vitamin D3: nmol/L -> ng/mL (/ 2.496)
    const vitD = normalizeLabUnitAndValue("vitaminD3", 49.92, "nmol/L");
    expect(vitD).toEqual({ value: 20, unit: "ng/mL" });

    // B12: pmol/L -> pg/mL (* 1.355)
    const b12 = normalizeLabUnitAndValue("b12", 100, "pmol/L");
    expect(b12).toEqual({ value: 135.5, unit: "pg/mL" });

    // Ferritin: ug/L -> ng/mL (1:1)
    const ferr = normalizeLabUnitAndValue("ferritin", 42, "ug/L");
    expect(ferr).toEqual({ value: 42, unit: "ng/mL" });

    // Hemoglobin: g/L -> g/dL (/ 10)
    const hb = normalizeLabUnitAndValue("hemoglobin", 125, "g/L");
    expect(hb).toEqual({ value: 12.5, unit: "g/dL" });

    // TSH: uIU/mL -> mIU/L (1:1)
    const tsh = normalizeLabUnitAndValue("tsh", 3.1, "uIU/mL");
    expect(tsh).toEqual({ value: 3.1, unit: "mIU/L" });
  });
});
