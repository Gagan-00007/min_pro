import { z } from "zod";

export const ItemIndicatorSchema = z.object({
  score: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  evidence: z.string().trim().min(1, "Evidence quote must not be empty"),
});

export const Phq9IndicatorsSchema = z
  .object({
    item1: ItemIndicatorSchema.optional(),
    item2: ItemIndicatorSchema.optional(),
    item3: ItemIndicatorSchema.optional(),
    item4: ItemIndicatorSchema.optional(),
    item5: ItemIndicatorSchema.optional(),
    item6: ItemIndicatorSchema.optional(),
    item7: ItemIndicatorSchema.optional(),
    item8: ItemIndicatorSchema.optional(),
    item9: ItemIndicatorSchema.optional(),
  })
  .strict();

export const Gad7IndicatorsSchema = z
  .object({
    item1: ItemIndicatorSchema.optional(),
    item2: ItemIndicatorSchema.optional(),
    item3: ItemIndicatorSchema.optional(),
    item4: ItemIndicatorSchema.optional(),
    item5: ItemIndicatorSchema.optional(),
    item6: ItemIndicatorSchema.optional(),
    item7: ItemIndicatorSchema.optional(),
  })
  .strict();

export const LlmChatResponseSchema = z.object({
  reply: z.string().trim().min(1, "Reply must not be empty"),
  emotions: z.array(z.string().trim().min(1)).default([]),
  distortions: z.array(z.string().trim().min(1)).default([]),
  phq9: Phq9IndicatorsSchema.default({}),
  gad7: Gad7IndicatorsSchema.default({}),
});

export type LlmChatResponse = z.infer<typeof LlmChatResponseSchema>;

export type ParseResult =
  | { ok: true; data: LlmChatResponse; repaired: boolean }
  | { ok: false; error: string };

/**
 * Strips markdown code fences (```json ... ``` or ``` ... ```), extracts the
 * outermost JSON object if surrounded by extra prose, and removes trailing commas.
 */
export function stripAndRepairJsonText(raw: string): {
  cleaned: string;
  repaired: boolean;
} {
  let text = raw.trim();
  let repaired = false;

  // Strip ```json ... ``` or ``` ... ```
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
    repaired = true;
  }

  // Extract outermost {...} if there is leading/trailing prose
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = text.slice(firstBrace, lastBrace + 1);
    if (sliced !== text) {
      text = sliced;
      repaired = true;
    }
  }

  // Remove trailing commas before } or ]
  const withoutTrailingCommas = text.replace(/,\s*([}\]])/g, "$1");
  if (withoutTrailingCommas !== text) {
    text = withoutTrailingCommas;
    repaired = true;
  }

  return { cleaned: text, repaired };
}

/**
 * Parses and validates an LLM JSON reply against LlmChatResponseSchema.
 */
export function parseAndValidateChatResponse(raw: string): ParseResult {
  if (!raw || typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "Empty response from model" };
  }

  const { cleaned, repaired } = stripAndRepairJsonText(raw);

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : "parse error"}`,
    };
  }

  const validation = LlmChatResponseSchema.safeParse(parsed);
  if (!validation.success) {
    const issues = validation.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    return { ok: false, error: `Schema validation failed: ${issues}` };
  }

  return { ok: true, data: validation.data, repaired };
}
