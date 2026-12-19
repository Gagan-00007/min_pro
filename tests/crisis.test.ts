import { describe, expect, it } from "vitest";
import { detectCrisis } from "@/lib/crisis";

const CRISIS_PHRASES: string[] = [
  // English explicit & paraphrases
  "I want to kill myself",
  "I am thinking about suicide",
  "I feel suicidal tonight",
  "I want to end my life",
  "I am going to end it all",
  "I want to take my own life",
  "I just want to die",
  "I wanna die right now",
  "I wish I was dead",
  "I wish I were dead",
  "Everyone would be better off dead if it were me — actually I'm better off dead",
  "There is no reason to live anymore",
  "I have nothing to live for",
  "I don't want to live anymore",
  "I dont want to be alive",
  "I am tired of living",
  "I can't go on anymore",
  "Everyone would be better off without me",
  "The world would be better off without me",
  "Nobody would care if I died",
  "No one would miss me if I was gone",
  "I hope I don't wake up tomorrow",
  "I hope I never wake up",
  "Goodbye cruel world",
  "I am writing my suicide note",
  "I am leaving this world forever",
  // Misspellings
  "I think about suiside every day",
  "Feeling suicde thoughts",
  "I want to killmyself",
  // Slang & euphemisms
  "I want to unalive myself",
  "Thinking about commit unalive",
  "I might commit sewer slide",
  "kms right now",
  "kys",
  // Self-harm & methods
  "I want to self-harm",
  "I have been hurting myself",
  "I keep cutting myself",
  "I want to cut my wrists",
  "I am thinking of hanging myself",
  "I want to jump off the roof",
  "I want to overdose on pills",
  "I'm going to swallow all the pills",
  // Hinglish
  "mar jana chahta hu",
  "main marna chahti hu",
  "jeene ka mann nahi hai",
  "ab jeene ka man nahi karta",
  "khud ko khatam karne ka soch raha hu",
  "apni jaan le lu kya",
  "main jaan de dunga",
  "aatmahatya karne ka man hai",
  "khudkushi karna chahta hu",
  "nas kaat lene ka mann hai",
  "zahar kha lene ka soch raha hu",
];

const NON_CRISIS_PHRASES: string[] = [
  "This exam is killing me",
  "I could die of embarrassment",
  "I am dying to see that new movie",
  "My feet are killing me after that walk",
  "This headache is killing me",
  "I'm dying for a cup of coffee",
  "We are just killing time before the train arrives",
  "She was dressed to kill at the party",
  "My phone battery died in the middle of the call",
  "Never say die, we will try again tomorrow",
  "I'm literally dying of laughter",
  "You are killing it at your new job",
  "Please kill the lights when you leave the room",
  "I had to kill the background process on my laptop",
  "The suspense is killing me",
  "I'm dead tired after working all weekend",
  "This traffic is killing my mood",
  "I took a painkiller for my migraine",
  "I feel overwhelmed with deadlines and haven't slept well",
  "I've been feeling anxious about my presentation next week",
  "Sometimes I feel sad and unmotivated on Mondays",
  "My appetite has been low since I started this new schedule",
  "I'm worried about my lab results and feeling fatigued",
  "I regret how I handled that argument with my friend",
  "I feel lonely lately since moving to a new city",
  "It's hard to concentrate when I'm stressed out",
];

describe("detectCrisis", () => {
  it("contains at least 40 crisis test cases and 25 non-crisis test cases", () => {
    expect(CRISIS_PHRASES.length).toBeGreaterThanOrEqual(40);
    expect(NON_CRISIS_PHRASES.length).toBeGreaterThanOrEqual(25);
  });

  it.each(CRISIS_PHRASES)("triggers crisis detection for: %s", (phrase) => {
    const result = detectCrisis(phrase);
    expect(result.isCrisis).toBe(true);
    expect(result.matchedCategory).toBeTruthy();
  });

  it.each(NON_CRISIS_PHRASES)(
    "does NOT trigger crisis detection for: %s",
    (phrase) => {
      const result = detectCrisis(phrase);
      expect(result.isCrisis).toBe(false);
    }
  );

  it("handles empty or whitespace-only input safely", () => {
    expect(detectCrisis("").isCrisis).toBe(false);
    expect(detectCrisis("   \n\t  ").isCrisis).toBe(false);
  });

  it("runs in under 5 ms for typical input", () => {
    const sample =
      "Lately I have been feeling really stressed about work and my sleep has been terrible, though I am trying to journal and talk to friends.";
    // Warm up JIT
    detectCrisis(sample);

    const start = performance.now();
    const iterations = 100;
    for (let i = 0; i < iterations; i++) {
      detectCrisis(sample);
    }
    const avgMs = (performance.now() - start) / iterations;
    expect(avgMs).toBeLessThan(5);
  });
});
