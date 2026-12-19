"use client";

import React from "react";
import { CrisisRegion } from "@/components/CrisisOverlay";
import { TIER2_SUPPORT_MESSAGE } from "@/lib/crisis";

interface Tier2SupportCardProps {
  region: CrisisRegion;
  onDismiss: () => void;
}

export function Tier2SupportCard({
  region,
  onDismiss,
}: Tier2SupportCardProps) {
  return (
    <div
      role="region"
      aria-label="Safety support message"
      className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-slate-900 shadow-sm dark:border-amber-800 dark:bg-amber-950/50 dark:text-slate-100"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed font-medium">
          {TIER2_SUPPORT_MESSAGE}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss support card"
          className="shrink-0 rounded-lg border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/60"
        >
          Dismiss
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-amber-200/80 pt-3 text-xs dark:border-amber-800/70">
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          Free, confidential support ({region}):
        </span>
        <a
          href="tel:14416"
          className="rounded-md bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-xs ring-1 ring-amber-300 hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-300 dark:ring-amber-700"
        >
          India Tele-MANAS: 14416
        </a>
        <a
          href="tel:18005990019"
          className="rounded-md bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-xs ring-1 ring-amber-300 hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-300 dark:ring-amber-700"
        >
          India KIRAN: 1800-599-0019
        </a>
        <a
          href="tel:988"
          className="rounded-md bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-xs ring-1 ring-amber-300 hover:bg-rose-50 dark:bg-slate-900 dark:text-rose-300 dark:ring-amber-700"
        >
          US: 988
        </a>
      </div>
    </div>
  );
}
