export type LabBiomarkerKey =
  | "tsh"
  | "vitaminD3"
  | "b12"
  | "ferritin"
  | "hemoglobin";

export type LabFlag = "low" | "borderline" | "normal" | "high";

export interface LabRangeConfig {
  label: string;
  canonicalUnit: string;
  typicalRangeText: string;
  plausibleMin: number;
  plausibleMax: number;
  evaluate: (value: number) => LabFlag;
}

/**
 * Configurable sex-neutral default reference ranges for screening context.
 * Ranges vary by lab and by person; users are reminded to compare with their report.
 */
export const LAB_RANGES: Record<LabBiomarkerKey, LabRangeConfig> = {
  tsh: {
    label: "TSH",
    canonicalUnit: "mIU/L",
    typicalRangeText: "0.4 – 4.5 mIU/L",
    plausibleMin: 0,
    plausibleMax: 100,
    evaluate: (v: number): LabFlag => {
      if (v < 0.4) return "low";
      if (v > 4.5) return "high";
      return "normal";
    },
  },
  vitaminD3: {
    label: "Vitamin D3 (25-OH)",
    canonicalUnit: "ng/mL",
    typicalRangeText: "30 – 100 ng/mL (deficient < 20, insufficient 20–29)",
    plausibleMin: 0,
    plausibleMax: 200,
    evaluate: (v: number): LabFlag => {
      if (v < 20) return "low";
      if (v < 30) return "borderline";
      return "normal";
    },
  },
  b12: {
    label: "Vitamin B12",
    canonicalUnit: "pg/mL",
    typicalRangeText: "> 300 pg/mL (low < 200, borderline 200–300)",
    plausibleMin: 0,
    plausibleMax: 5000,
    evaluate: (v: number): LabFlag => {
      if (v < 200) return "low";
      if (v <= 300) return "borderline";
      return "normal";
    },
  },
  ferritin: {
    label: "Ferritin",
    canonicalUnit: "ng/mL",
    typicalRangeText: ">= 30 ng/mL (sex-neutral default)",
    plausibleMin: 0,
    plausibleMax: 5000,
    evaluate: (v: number): LabFlag => {
      if (v < 30) return "low";
      return "normal";
    },
  },
  hemoglobin: {
    label: "Hemoglobin",
    canonicalUnit: "g/dL",
    typicalRangeText: ">= 12.0 g/dL (sex-neutral default)",
    plausibleMin: 0,
    plausibleMax: 25,
    evaluate: (v: number): LabFlag => {
      if (v < 12) return "low";
      return "normal";
    },
  },
};

export function evaluateLabFlag(
  key: LabBiomarkerKey,
  value: number
): LabFlag {
  return LAB_RANGES[key].evaluate(value);
}
