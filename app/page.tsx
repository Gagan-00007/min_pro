"use client";

import React, { useState } from "react";
import { CrisisOverlay, CrisisRegion } from "@/components/CrisisOverlay";
import { Tier2SupportCard } from "@/components/Tier2SupportCard";
import { ChatTurnForSafety, detectCrisisWithContext } from "@/lib/crisis";

export default function HomePage() {
  const [region, setRegion] = useState<CrisisRegion>("India");
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [tier2Open, setTier2Open] = useState(false);
  const [history, setHistory] = useState<ChatTurnForSafety[]>([]);
  const [input, setInput] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const nextHistory: ChatTurnForSafety[] = [
      ...history,
      { role: "user", content: trimmed },
    ];

    // Client-side Tier 1 & Tier 2 safety check runs FIRST before any API/LLM call
    const safety = detectCrisisWithContext(nextHistory);
    if (safety.tier === 1) {
      setCrisisOpen(true);
      setTier2Open(false);
      setStatusMessage(null);
      setHistory(nextHistory);
      setInput("");
      return;
    }

    if (safety.tier === 2) {
      setTier2Open(true);
      setStatusMessage(null);
      setHistory(nextHistory);
      setInput("");
      return;
    }

    setHistory(nextHistory);
    setStatusMessage(
      "No crisis or method-seeking keywords detected. Chat streaming and screening will be connected in Phase 3."
    );
    setInput("");
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Mental Health &amp; Distress Screening Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Calm, private, local-only screening support.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="header-region"
            className="text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            Helpline Region:
          </label>
          <select
            id="header-region"
            value={region}
            onChange={(e) => setRegion(e.target.value as CrisisRegion)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="India">India</option>
            <option value="US">US</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </header>

      <section
        aria-label="Screening conversation"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
      >
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Welcome. You can share what has been on your mind lately. If you are
          in immediate distress, crisis support resources are always available
          without needing an internet connection to any AI model.
        </p>

        {tier2Open && (
          <Tier2SupportCard
            region={region}
            onDismiss={() => setTier2Open(false)}
          />
        )}

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100"
          >
            {statusMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="message-input" className="sr-only">
            Share how you are feeling
          </label>
          <input
            id="message-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="How have you been feeling lately?"
            maxLength={2000}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:bg-teal-600 dark:hover:bg-teal-700"
          >
            Send
          </button>
        </form>
      </section>

      <CrisisOverlay
        open={crisisOpen}
        region={region}
        onRegionChange={setRegion}
        onAcknowledge={() => setCrisisOpen(false)}
      />
    </div>
  );
}
