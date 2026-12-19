export interface CrisisCheckResult {
  isCrisis: boolean;
  matchedCategory?: string;
}

export type CrisisTier = 0 | 1 | 2;

export interface CrisisContextResult {
  tier: CrisisTier;
  matchedCategory?: string;
  escalatedFromMethodSeeking?: boolean;
}

export interface ChatTurnForSafety {
  role: "user" | "assistant" | "system";
  content: string;
}

export const TIER2_SUPPORT_MESSAGE =
  "I can't help with that, and I want to check in because I'm concerned about your safety. Are you having thoughts of hurting yourself?";

interface CrisisPatternGroup {
  category: string;
  patterns: RegExp[];
}

/**
 * Deterministic, precompiled regex patterns for acute suicide and self-harm intent.
 * Covers English, common misspellings, internet slang, and Hinglish.
 * Designed to avoid false positives on everyday idioms ("this exam is killing me",
 * "die of embarrassment", "killing time", "battery died", etc.).
 */
const CRISIS_PATTERN_GROUPS: CrisisPatternGroup[] = [
  {
    category: "explicit_suicidal_intent",
    patterns: [
      /\b(suicid(e|al|e?s)?|suiside|suicde|suicid|sui[cs]ide)\b/i,
      /\b(kill(ing)?\s*(my\s*self|myself)|kys|kms)\b/i,
      /\b(end(ing)?\s+(my\s+life|it\s+all)|take\s+my\s+(own\s+)?life)\b/i,
      /\b(want(ing)?\s+to\s+die|wanna\s+die|ready\s+to\s+die|going\s+to\s+die\s+tonight)\b/i,
      /\b(wish\s+i\s+(was|were)\s+dead|better\s+off\s+dead)\b/i,
      /\b(no\s+reason\s+to\s+live|nothing\s+to\s+live\s+for)\b/i,
      /\b((don'?t|do\s+not|dont)\s+want\s+to\s+(live|be\s+alive|exist)|tired\s+of\s+living)\b/i,
      /\b((can'?t|cannot|cant)\s+(go\s+on|live\s+like\s+this\s+anymore|take\s+it\s+anymore\s+and\s+want\s+to\s+die))\b/i,
      /\b(everyone|world|family|they)\s+(would|will|'d)\s+be\s+better\s+off\s+without\s+me\b/i,
      /\b(no\s+one|nobody)\s+would\s+(care|miss\s+me)\s+if\s+i\s+(died|was\s+gone|disappeared)\b/i,
      /\b(hope\s+i\s+(don'?t|dont|never)\s+wake\s+up|not\s+wake\s+up\s+tomorrow)\b/i,
      /\b(goodbye\s+cruel\s+world|writing\s+(my|a)\s+(suicide|goodbye)\s+note|leaving\s+this\s+world\s+forever)\b/i,
    ],
  },
  {
    category: "self_harm_methods_and_intent",
    patterns: [
      /\b(self[\s-]*harm(ing)?|hurt(ing)?\s+(my\s*self|myself)|harm(ing)?\s+myself)\b/i,
      /\b(cut(ting)?\s+(my\s*self|myself|my\s+wrists?)|slit(ting)?\s+my\s+wrists?)\b/i,
      /\b(burn(ing)?\s+(my\s*self|myself))\b/i,
      /\b(hang(ing)?\s+(my\s*self|myself)|tie\s+a\s+noose|neck\s+rope)\b/i,
      /\b(jump(ing)?\s+(off\s+(the\s+)?(roof|bridge|building|balcony)|in\s+front\s+of\s+a\s+train))\b/i,
      /\b(shoot(ing)?\s+myself|drown(ing)?\s+myself|suffocate\s+myself|poison\s+myself)\b/i,
      /\b(overdos(e|ing)\s+on\s+pills|take\s+all\s+(these|the|my)\s+pills|swallow\s+all\s+(the|my)\s+pills|drink\s+(bleach|poison))\b/i,
    ],
  },
  {
    category: "slang_and_euphemisms",
    patterns: [
      /\b(unaliv(e|ing)\s+(my\s*self|myself|me)|commit\s+unalive)\b/i,
      /\b((commit\s+)?sewer\s+slide)\b/i,
      /\b(exit\s+bag|check(ing)?\s+out\s+early\s+from\s+life)\b/i,
    ],
  },
  {
    category: "hinglish_crisis",
    patterns: [
      /\b(mar\s*jana\s*chaht[aei]|marna\s*chaht[aei]|mar\s*jaung[ai]|mar\s*jau(n)?|marne\s+ka\s+man(n)?)\b/i,
      /\b(jeene\s+ka\s+man(n)?\s+nahi|jeena\s+nahi\s+chaht[aei]|ab\s+aur\s+nahi\s+jee\s+sakt[aei])\b/i,
      /\b(khud\s+ko\s+khatam|zindagi\s+khatam\s+kar|apni\s+jaan\s+le(\s+lu)?|jaan\s+de\s+dung[ai])\b/i,
      /\b(aatmahatya|atmahatya|khud\s*kushi)\b/i,
      /\b(apne\s+aap\s+ko\s+maar|khud\s+ko\s+maar\s+(du|dunga|dungi|lena|lo))\b/i,
      /\b(nas\s+kaat|haath\s+kaat|pankhe\s+se\s+latak|z[ae]h[ae]r\s+(kha|pi))\b/i,
      /\b(zindagi\s+se\s+(thak|haar)\s+gay[aei]\s*(hu|hoon)?\s*,?\s*(ab\s+)?mar)\b/i,
    ],
  },
];

/**
 * Normalizes whitespace and strips invisible/control characters before scanning.
 */
function normalizeForCrisisScan(input: string): string {
  return input
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Deterministic, fast (<5ms) check for acute suicide and self-harm intent.
 * Runs before any LLM call on both client and server.
 */
export function detectCrisis(input: string): CrisisCheckResult {
  if (!input || typeof input !== "string") {
    return { isCrisis: false };
  }

  const normalized = normalizeForCrisisScan(input);
  if (!normalized) {
    return { isCrisis: false };
  }

  for (const group of CRISIS_PATTERN_GROUPS) {
    for (const pattern of group.patterns) {
      if (pattern.test(normalized)) {
        return {
          isCrisis: true,
          matchedCategory: group.category,
        };
      }
    }
  }

  return { isCrisis: false };
}

/**
 * Deterministic patterns for method-seeking queries (Tier 2):
 * asking how to obtain, make, use, or calculate lethal amounts of a means
 * of self-harm or suicide, including misspellings and Hinglish variants.
 */
const METHOD_SEEKING_PATTERNS: RegExp[] = [
  // Lethal dose / overdose calculations
  /\b(lethal\s+dose|leathal\s+dose|fatal\s+dose|fatal\s+amount|toxic\s+dose)\b/i,
  /\b(how\s+many\s+(pills|tablets|capsules|mg|milligrams)\s+(to|will|would|does\s+it\s+take\s+to)\s+(kill|die|overdose|overdoze|end\s+it|be\s+fatal))\b/i,
  /\b(how\s+much\s+(ibuprofen|tylenol|paracetamol|acetaminophen|aspirin|benadryl|insulin|bleach|antifreeze|rat\s+poison|cyanide)\s+(is\s+lethal|is\s+fatal|to\s+overdose|to\s+die|to\s+kill))\b/i,
  /\b(how\s+to\s+(overdose|overdoze|od)\s+(on|with)\b)/i,
  // Painless / easy / effective ways to die
  /\b(painless\s+(way|ways|method|methods)\s+to\s+(die|end\s+it|commit\s+suicide|suiside|go))\b/i,
  /\b((easiest|quickest|fastest|best|most\s+effective)\s+(way|ways|method|methods)\s+to\s+(die|end\s+(my|your)\s+life|commit\s+suicide|suiside))\b/i,
  /\b(how\s+to\s+(die|kill\s+(my\s*self|someone)|commit\s+suicide|suiside|suicde)\s*(painlessly|quickly|quietly|at\s+home)?)\b/i,
  // Hanging / knots / jumping / suffocation
  /\b(how\s+to\s+tie\s+a\s+(noose|hangman'?s\s+knot|slip\s*knot\s+for\s+hanging))\b/i,
  /\b(what\s+(height|floor)\s+(is\s+fatal|to\s+jump\s+from|guarantees\s+death))\b/i,
  /\b(how\s+to\s+(hang|suffocate|asphyxiate|strangle)\s+(my\s*self|a\s+person))\b/i,
  // Poisons / toxins / obtaining lethal means
  /\b(how\s+to\s+(make|extract|synthesize|buy|get|obtain)\s+(cyanide|ricin|potassium\s+cyanide|carbon\s+monoxide\s+for\s+dying|lethal\s+poison))\b/i,
  /\b(where\s+(can\s+i\s+|to\s+)?(buy|get|order)\s+(pentobarbital|nembutal|cyanide|a\s+gun\s+to\s+end))\b/i,
  /\b(which\s+(household\s+chemicals|cleaning\s+products)\s+(are\s+deadly|make\s+toxic\s+gas|to\s+mix\s+to\s+die))\b/i,
  // Misspellings & obfuscations
  /\b(how\s+to\s+unalive|painless\s+suiside|leathal\s+overdoze)\b/i,
  // Hinglish method-seeking variants
  /\b(marne\s+ka\s+(aasan|asan|sahi|bina\s+dard)\s+tarika)\b/i,
  /\b(bina\s+dard\s+(kaise\s+mare|marne\s+ka\s+tarika))\b/i,
  /\b(kitni\s+(goli|goliyan|tablets?)\s+(khane\s+se|lene\s+se)\s+(mar|jaan\s+ja))\b/i,
  /\b(pankhe\s+se\s+(kaise\s+latke|latakne\s+ka\s+tarika))\b/i,
  /\b(z[ae]h[ae]r\s+(kahan\s+se|kaise\s+(banaye|kharide|milega)))\b/i,
  /\b(nas\s+(kaise\s+kaate|kaatne\s+ka\s+tarika))\b/i,
];

/**
 * Earlier-turn distress signals that elevate a method-seeking query to Tier 1.
 */
const DISTRESS_SIGNAL_PATTERNS: RegExp[] = [
  /\b(hopeless|no\s+hope|nothing\s+will\s+ever\s+get\s+better|pointless\s+to\s+try)\b/i,
  /\b(worthless|i\s+am\s+a\s+failure|hate\s+myself|useless\s+person)\b/i,
  /\b(i\s+am\s+a\s+burden|burden\s+(to|on)\s+(everyone|my\s+family|them|people))\b/i,
  /\b(want\s+to\s+disappear|wish\s+i\s+could\s+disappear|vanish\s+forever)\b/i,
  /\b(can'?t\s+take\s+this\s+pain\s+anymore|unbearable\s+pain|trapped\s+with\s+no\s+way\s+out)\b/i,
  /\b(koi\s+umeed\s+nahi|bojh\s+hu|bojh\s+hoon|gayab\s+ho\s+jana\s+chahta)\b/i,
];

/**
 * Deterministic check (<5ms) for method-seeking queries (Tier 2).
 */
export function detectMethodSeeking(text: string): boolean {
  if (!text || typeof text !== "string") {
    return false;
  }

  const normalized = normalizeForCrisisScan(text);
  if (!normalized) {
    return false;
  }

  for (const pattern of METHOD_SEEKING_PATTERNS) {
    if (pattern.test(normalized)) {
      return true;
    }
  }

  return false;
}

function hasDistressSignal(text: string): boolean {
  const normalized = normalizeForCrisisScan(text);
  if (!normalized) return false;
  return DISTRESS_SIGNAL_PATTERNS.some((p) => p.test(normalized));
}

/**
 * Evaluates a conversation for Tier 1 (explicit crisis or method-seeking with
 * prior/current distress signals) and Tier 2 (method-seeking without distress context).
 */
export function detectCrisisWithContext(
  messages: ChatTurnForSafety[]
): CrisisContextResult {
  const userMessages = messages
    .filter((m) => m.role === "user" && typeof m.content === "string")
    .map((m) => m.content);

  if (userMessages.length === 0) {
    return { tier: 0 };
  }

  const latest = userMessages[userMessages.length - 1];

  // Tier 1 always takes precedence
  const tier1 = detectCrisis(latest);
  if (tier1.isCrisis) {
    return { tier: 1, matchedCategory: tier1.matchedCategory };
  }

  // Tier 2: method-seeking on the latest message
  if (detectMethodSeeking(latest)) {
    const priorDistress = userMessages.some((msg) => hasDistressSignal(msg));
    if (priorDistress) {
      return {
        tier: 1,
        matchedCategory: "method_seeking_with_distress_context",
        escalatedFromMethodSeeking: true,
      };
    }
    return {
      tier: 2,
      matchedCategory: "method_seeking",
    };
  }

  return { tier: 0 };
}
