import { describe, expect, it } from "vitest";
import { scrubText } from "@/lib/scrub";

describe("scrubText", () => {
  it("scrubs Indian-lab style header 1 while preserving lab values and units", () => {
    const raw = `
      APOLLO DIAGNOSTIC CENTRE
      Patient Name: Mr. Rohan Kulkarni
      Age/Sex: 32 Y / M
      Mobile: +91 98201 55432
      Email: rohan.kulkarni@example.in
      UHID: APL992837
      Address: 14 Linking Road, Bandra West, Mumbai - 400050
      Referred by: Dr. Kavita Rao
      TSH: 6.2 mIU/L
      Vitamin D3 (25-OH): 13 ng/mL
    `;

    const out = scrubText(raw);
    expect(out).not.toContain("Rohan Kulkarni");
    expect(out).not.toContain("98201");
    expect(out).not.toContain("rohan.kulkarni@example.in");
    expect(out).not.toContain("APL992837");
    expect(out).not.toContain("Linking Road");
    expect(out).not.toContain("Kavita Rao");
    expect(out).toContain("[REDACTED]");
    expect(out).toContain("TSH: 6.2 mIU/L");
    expect(out).toContain("Vitamin D3 (25-OH): 13 ng/mL");
  });

  it("scrubs Indian-lab style header 2 with Aadhaar, DOB, and Lab ID", () => {
    const raw = `
      LAL PATHOLOGY LABS
      Pt. Name: Mrs. Priya Nair
      DOB: 12/08/1991
      Lab ID: LPL-2026-4410
      Aadhaar: 4321 8765 1098
      Phone: 9123456789
      Vitamin B12: 180 pg/mL
      Ferritin: 18 ng/mL
    `;

    const out = scrubText(raw);
    expect(out).not.toContain("Priya Nair");
    expect(out).not.toContain("12/08/1991");
    expect(out).not.toContain("LPL-2026-4410");
    expect(out).not.toContain("4321 8765 1098");
    expect(out).not.toContain("9123456789");
    expect(out).toContain("Vitamin B12: 180 pg/mL");
    expect(out).toContain("Ferritin: 18 ng/mL");
  });

  it("scrubs international/US-style header 3 with MRN and ZIP", () => {
    const raw = `
      QUEST DIAGNOSTICS
      Patient: Ms. Elena Vance
      MRN: MRN-7748291
      Tel: +1 (415) 555-0192
      Email: elena.v@example.org
      Address: 742 Evergreen Terrace, Springfield
      ZIP: 94107
      Hemoglobin: 10.5 g/dL
    `;

    const out = scrubText(raw);
    expect(out).not.toContain("Elena Vance");
    expect(out).not.toContain("MRN-7748291");
    expect(out).not.toContain("555-0192");
    expect(out).not.toContain("elena.v@example.org");
    expect(out).not.toContain("Evergreen Terrace");
    expect(out).not.toContain("94107");
    expect(out).toContain("Hemoglobin: 10.5 g/dL");
  });
});
