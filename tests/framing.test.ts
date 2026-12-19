import { describe, expect, it } from "vitest";
import { ConfirmedLabItem, buildLabFramingMessage } from "@/lib/labs";

describe("buildLabFramingMessage", () => {
  it("mentions only flagged values and avoids causal/diagnostic wording", () => {
    const items: ConfirmedLabItem[] = [
      {
        key: "tsh",
        label: "TSH",
        value: 6.2,
        unit: "mIU/L",
        flag: "high",
      },
      {
        key: "vitaminD3",
        label: "Vitamin D3 (25-OH)",
        value: 13,
        unit: "ng/mL",
        flag: "low",
      },
      {
        key: "hemoglobin",
        label: "Hemoglobin",
        value: 13.5,
        unit: "g/dL",
        flag: "normal",
      },
    ];

    const msg = buildLabFramingMessage(items);
    expect(msg).toContain("TSH");
    expect(msg).toContain("6.2 mIU/L");
    expect(msg).toContain("Vitamin D3");
    expect(msg).toContain("13 ng/mL");
    expect(msg).not.toContain("Hemoglobin");

    const lower = msg.toLowerCase();
    expect(lower).not.toContain("because");
    expect(lower).not.toContain("caused by");
    expect(lower).not.toContain("you have");
    expect(lower).not.toContain("depression");
    expect(lower).not.toContain("supplement");
  });

  it("produces a reassuring line when all confirmed values are normal", () => {
    const items: ConfirmedLabItem[] = [
      {
        key: "tsh",
        label: "TSH",
        value: 2.1,
        unit: "mIU/L",
        flag: "normal",
      },
      {
        key: "vitaminD3",
        label: "Vitamin D3 (25-OH)",
        value: 42,
        unit: "ng/mL",
        flag: "normal",
      },
    ];

    const msg = buildLabFramingMessage(items);
    expect(msg).toContain("within the typical default reference ranges");
    expect(msg.toLowerCase()).not.toContain("because");
    expect(msg.toLowerCase()).not.toContain("you have");
  });
});
