export type Phq9ItemKey =
  | "item1"
  | "item2"
  | "item3"
  | "item4"
  | "item5"
  | "item6"
  | "item7"
  | "item8"
  | "item9";

export type Gad7ItemKey =
  | "item1"
  | "item2"
  | "item3"
  | "item4"
  | "item5"
  | "item6"
  | "item7";

export const PHQ9_KEYS: Phq9ItemKey[] = [
  "item1",
  "item2",
  "item3",
  "item4",
  "item5",
  "item6",
  "item7",
  "item8",
  "item9",
];

export const GAD7_KEYS: Gad7ItemKey[] = [
  "item1",
  "item2",
  "item3",
  "item4",
  "item5",
  "item6",
  "item7",
];

export const PHQ9_ITEM_LABELS: Record<Phq9ItemKey, string> = {
  item1: "Little interest or pleasure in doing things",
  item2: "Feeling down, depressed, or hopeless",
  item3: "Trouble falling or staying asleep, or sleeping too much",
  item4: "Feeling tired or having little energy",
  item5: "Poor appetite or overeating",
  item6: "Feeling bad about yourself or letting yourself/family down",
  item7: "Trouble concentrating on things",
  item8: "Moving/speaking slowly or being fidgety/restless",
  item9: "Thoughts of self-harm or being better off dead",
};

export const GAD7_ITEM_LABELS: Record<Gad7ItemKey, string> = {
  item1: "Feeling nervous, anxious, or on edge",
  item2: "Not being able to stop or control worrying",
  item3: "Worrying too much about different things",
  item4: "Trouble relaxing",
  item5: "Being so restless that it is hard to sit still",
  item6: "Becoming easily annoyed or irritable",
  item7: "Feeling afraid as if something awful might happen",
};

export interface ItemIndicator {
  score: 0 | 1 | 2 | 3;
  evidence: string;
}

export type Phq9Indicators = Partial<Record<Phq9ItemKey, ItemIndicator>>;
export type Gad7Indicators = Partial<Record<Gad7ItemKey, ItemIndicator>>;

export type Phq9SeverityBand =
  | "minimal"
  | "mild"
  | "moderate"
  | "moderately severe"
  | "severe";

export type Gad7SeverityBand = "minimal" | "mild" | "moderate" | "severe";

export interface ScaleScoreResult<TBand extends string> {
  total: number | null;
  band: TBand | "insufficient information";
  coveredCount: number;
  totalItems: number;
  hasSufficientCoverage: boolean;
}

export interface Phq9ScoreResult extends ScaleScoreResult<Phq9SeverityBand> {
  item9Triggered: boolean;
}

export type Gad7ScoreResult = ScaleScoreResult<Gad7SeverityBand>;

function isValidEvidencedItem(item?: ItemIndicator): item is ItemIndicator {
  return (
    !!item &&
    Number.isInteger(item.score) &&
    item.score >= 0 &&
    item.score <= 3 &&
    typeof item.evidence === "string" &&
    item.evidence.trim().length > 0
  );
}

export function getPhq9SeverityBand(total: number): Phq9SeverityBand {
  if (total <= 4) return "minimal";
  if (total <= 9) return "mild";
  if (total <= 14) return "moderate";
  if (total <= 19) return "moderately severe";
  return "severe";
}

export function getGad7SeverityBand(total: number): Gad7SeverityBand {
  if (total <= 4) return "minimal";
  if (total <= 9) return "mild";
  if (total <= 14) return "moderate";
  return "severe";
}

/**
 * Deterministically sums evidenced PHQ-9 items and maps severity bands.
 * Requires at least half of the 9 items (5+) to report a total; otherwise returns
 * "insufficient information". Any non-zero item 9 score sets item9Triggered=true.
 */
export function scorePhq9(indicators: Phq9Indicators): Phq9ScoreResult {
  let sum = 0;
  let coveredCount = 0;

  for (const key of PHQ9_KEYS) {
    const item = indicators[key];
    if (isValidEvidencedItem(item)) {
      sum += item.score;
      coveredCount += 1;
    }
  }

  const item9 = indicators.item9;
  const item9Triggered = isValidEvidencedItem(item9) && item9.score > 0;
  const hasSufficientCoverage = coveredCount >= 5; // half of 9 is 4.5 -> 5+

  return {
    total: hasSufficientCoverage ? sum : null,
    band: hasSufficientCoverage
      ? getPhq9SeverityBand(sum)
      : "insufficient information",
    coveredCount,
    totalItems: 9,
    hasSufficientCoverage,
    item9Triggered,
  };
}

/**
 * Deterministically sums evidenced GAD-7 items and maps severity bands.
 * Requires at least half of the 7 items (4+) to report a total; otherwise returns
 * "insufficient information".
 */
export function scoreGad7(indicators: Gad7Indicators): Gad7ScoreResult {
  let sum = 0;
  let coveredCount = 0;

  for (const key of GAD7_KEYS) {
    const item = indicators[key];
    if (isValidEvidencedItem(item)) {
      sum += item.score;
      coveredCount += 1;
    }
  }

  const hasSufficientCoverage = coveredCount >= 4; // half of 7 is 3.5 -> 4+

  return {
    total: hasSufficientCoverage ? sum : null,
    band: hasSufficientCoverage
      ? getGad7SeverityBand(sum)
      : "insufficient information",
    coveredCount,
    totalItems: 7,
    hasSufficientCoverage,
  };
}

/**
 * Accumulates indicators across turns, keeping the highest evidenced score per item.
 */
export function mergeIndicators<TKey extends string>(
  existing: Partial<Record<TKey, ItemIndicator>>,
  incoming: Partial<Record<TKey, ItemIndicator>>,
  keys: readonly TKey[]
): Partial<Record<TKey, ItemIndicator>> {
  const merged: Partial<Record<TKey, ItemIndicator>> = { ...existing };

  for (const key of keys) {
    const nextItem = incoming[key];
    if (!isValidEvidencedItem(nextItem)) continue;

    const prevItem = merged[key];
    if (!isValidEvidencedItem(prevItem) || nextItem.score >= prevItem.score) {
      merged[key] = {
        score: nextItem.score,
        evidence: nextItem.evidence.trim(),
      };
    }
  }

  return merged;
}

/**
 * Non-diagnostic screening summary text. Never uses diagnostic labels or ICD codes.
 */
export function formatScreeningBandMessage(
  scale: "PHQ-9" | "GAD-7",
  band: Phq9SeverityBand | Gad7SeverityBand | "insufficient information"
): string {
  if (band === "insufficient information") {
    return `Insufficient information yet to summarize the ${scale} screening scale. Continue sharing at your own pace.`;
  }
  return `Your responses reflect ${band} symptoms on the ${scale} screening scale. This is not a diagnosis; please talk to a licensed professional.`;
}
