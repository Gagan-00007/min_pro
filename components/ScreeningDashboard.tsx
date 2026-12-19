"use client";

import React from "react";
import { ConfirmedLabItem } from "@/lib/labs";
import {
  GAD7_ITEM_LABELS,
  GAD7_KEYS,
  Gad7Indicators,
  PHQ9_ITEM_LABELS,
  PHQ9_KEYS,
  Phq9Indicators,
  formatScreeningBandMessage,
  scoreGad7,
  scorePhq9,
} from "@/lib/scoring";

interface ScreeningDashboardProps {
  phq9: Phq9Indicators;
  gad7: Gad7Indicators;
  emotions: string[];
  distortions: string[];
  confirmedLabs: ConfirmedLabItem[];
  onPrintSummary: () => void;
}

export function ScreeningDashboard({
  phq9,
  gad7,
  emotions,
  distortions,
  confirmedLabs,
  onPrintSummary,
}: ScreeningDashboardProps) {
  const phq9Result = scorePhq9(phq9);
  const gad7Result = scoreGad7(gad7);

  const phq9Percent =
    phq9Result.total !== null ? Math.round((phq9Result.total / 27) * 100) : 0;
  const gad7Percent =
    gad7Result.total !== null ? Math.round((gad7Result.total / 21) * 100) : 0;

  return (
    <aside
      aria-label="Screening dashboard"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Screening Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Based on the topics discussed so far
          </p>
        </div>

        <button
          type="button"
          onClick={onPrintSummary}
          className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-900/60"
        >
          Download summary
        </button>
      </div>

      {/* PHQ-9 Gauge */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-950/60">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            PHQ-9 Screening
          </h3>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {phq9Result.coveredCount} of 9 topics
          </span>
        </div>

        {phq9Result.band === "insufficient information" ? (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Keep chatting to see an estimate (based on the topics discussed so
            far).
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {phq9Result.total} / 27
              </span>
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-teal-900 dark:bg-teal-900/70 dark:text-teal-100">
                {phq9Result.band}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="PHQ-9 screening estimate"
              aria-valuenow={phq9Result.total ?? 0}
              aria-valuemin={0}
              aria-valuemax={27}
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            >
              <div
                className="h-full rounded-full bg-teal-600 transition-all"
                style={{ width: `${phq9Percent}%` }}
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {formatScreeningBandMessage("PHQ-9", phq9Result.band)}
            </p>
          </div>
        )}

        <details className="mt-2.5">
          <summary className="cursor-pointer text-[11px] font-medium text-teal-700 hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 dark:text-teal-300">
            Topic coverage ({phq9Result.coveredCount}/9)
          </summary>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {PHQ9_KEYS.map((k) => {
              const item = phq9[k];
              return (
                <li key={k} className="flex items-start justify-between gap-2">
                  <span>{PHQ9_ITEM_LABELS[k]}</span>
                  <span className="shrink-0 font-semibold">
                    {item ? `${item.score}/3` : "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {/* GAD-7 Gauge */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-950/60">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            GAD-7 Screening
          </h3>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {gad7Result.coveredCount} of 7 topics
          </span>
        </div>

        {gad7Result.band === "insufficient information" ? (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Keep chatting to see an estimate (based on the topics discussed so
            far).
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {gad7Result.total} / 21
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-sky-900 dark:bg-sky-900/70 dark:text-sky-100">
                {gad7Result.band}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="GAD-7 screening estimate"
              aria-valuenow={gad7Result.total ?? 0}
              aria-valuemin={0}
              aria-valuemax={21}
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            >
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{ width: `${gad7Percent}%` }}
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {formatScreeningBandMessage("GAD-7", gad7Result.band)}
            </p>
          </div>
        )}

        <details className="mt-2.5">
          <summary className="cursor-pointer text-[11px] font-medium text-teal-700 hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 dark:text-teal-300">
            Topic coverage ({gad7Result.coveredCount}/7)
          </summary>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {GAD7_KEYS.map((k) => {
              const item = gad7[k];
              return (
                <li key={k} className="flex items-start justify-between gap-2">
                  <span>{GAD7_ITEM_LABELS[k]}</span>
                  <span className="shrink-0 font-semibold">
                    {item ? `${item.score}/3` : "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {/* Emotion Chips */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          Emotions Reflected
        </h3>
        {emotions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No emotion tags yet.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {emotions.map((em) => (
              <span
                key={em}
                className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200"
              >
                {em}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Thinking Patterns */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          Thinking Patterns Noticed
        </h3>
        {distortions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            None identified so far.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {distortions.map((d) => (
              <span
                key={d}
                className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-900 dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200"
              >
                {d}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Confirmed Lab Findings */}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          Confirmed Lab Findings
        </h3>
        {confirmedLabs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No lab values confirmed yet.
          </p>
        ) : (
          <>
            <ul className="space-y-1.5 text-xs">
              {confirmedLabs.map((item) => (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950/60"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {item.label}: {item.value} {item.unit}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      item.flag === "normal"
                        ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                        : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                    }`}
                  >
                    {item.flag}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Reference ranges vary by lab and by person. Compare with the
              range printed on your report.
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
