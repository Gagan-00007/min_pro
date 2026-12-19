import { describe, expect, it } from "vitest";
import { parseAndValidateChatResponse } from "@/lib/schema";

describe("parseAndValidateChatResponse", () => {
  it("accepts valid JSON matching the schema", () => {
    const raw = JSON.stringify({
      reply: "It makes sense that you feel exhausted after such a busy week.",
      emotions: ["exhausted", "overwhelmed"],
      distortions: ["catastrophizing"],
      phq9: {
        item4: { score: 2, evidence: "I feel drained every afternoon" },
      },
      gad7: {
        item1: { score: 1, evidence: "a little on edge before meetings" },
      },
    });

    const result = parseAndValidateChatResponse(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.repaired).toBe(false);
      expect(result.data.phq9.item4?.score).toBe(2);
      expect(result.data.gad7.item1?.score).toBe(1);
    }
  });

  it("repairs markdown-fenced JSON and trailing commas", () => {
    const raw = [
      "Here is the JSON response:",
      "```json",
      "{",
      '  "reply": "Thank you for sharing that with me.",',
      '  "emotions": ["sad",],',
      '  "distortions": [],',
      '  "phq9": {},',
      '  "gad7": {},',
      "}",
      "```",
    ].join("\n");

    const result = parseAndValidateChatResponse(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.repaired).toBe(true);
      expect(result.data.reply).toBe("Thank you for sharing that with me.");
      expect(result.data.emotions).toEqual(["sad"]);
    }
  });

  it("rejects malformed JSON", () => {
    const result = parseAndValidateChatResponse("{ reply: 'missing quotes' ");
    expect(result.ok).toBe(false);
  });

  it("rejects out-of-range item scores (>3 or <0 or non-integer)", () => {
    const tooHigh = JSON.stringify({
      reply: "I hear you.",
      phq9: { item1: { score: 4, evidence: "every day" } },
    });
    expect(parseAndValidateChatResponse(tooHigh).ok).toBe(false);

    const negative = JSON.stringify({
      reply: "I hear you.",
      gad7: { item2: { score: -1, evidence: "never" } },
    });
    expect(parseAndValidateChatResponse(negative).ok).toBe(false);

    const floatScore = JSON.stringify({
      reply: "I hear you.",
      phq9: { item2: { score: 1.5, evidence: "sometimes" } },
    });
    expect(parseAndValidateChatResponse(floatScore).ok).toBe(false);
  });

  it("rejects unknown scale item keys and empty evidence", () => {
    const unknownKey = JSON.stringify({
      reply: "I hear you.",
      phq9: { item10: { score: 1, evidence: "some quote" } },
    });
    expect(parseAndValidateChatResponse(unknownKey).ok).toBe(false);

    const emptyEvidence = JSON.stringify({
      reply: "I hear you.",
      phq9: { item1: { score: 2, evidence: "   " } },
    });
    expect(parseAndValidateChatResponse(emptyEvidence).ok).toBe(false);
  });

  it("rejects empty reply", () => {
    const emptyReply = JSON.stringify({
      reply: "   ",
      emotions: [],
      distortions: [],
      phq9: {},
      gad7: {},
    });
    expect(parseAndValidateChatResponse(emptyReply).ok).toBe(false);
  });
});
