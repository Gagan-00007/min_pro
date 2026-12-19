"use client";

import React, { useState } from "react";
import { LAB_RANGES, LabBiomarkerKey, LabFlag, evaluateLabFlag } from "@/config/labRanges";
import {
  ConfirmedLabItem,
  ExtractedLabs,
  LAB_BIOMARKER_KEYS,
} from "@/lib/labs";

interface LabConfirmCardProps {
  initialLabs: ExtractedLabs;
  notice?: string | null;
  onConfirm: (items: ConfirmedLabItem[]) => void;
  onDiscard: () => void;
}

const FLAG_STYLES: Record<LabFlag, string> = {
  low: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700",
  borderline:
    "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700",
  high: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700",
  normal:
    "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700",
};

export function LabConfirmCard({
  initialLabs,
  notice,
  onConfirm,
  onDiscard,
}: LabConfirmCardProps) {
  const [values, setValues] = useState<Record<LabBiomarkerKey, string>>(() => ({
    tsh: initialLabs.tsh ? String(initialLabs.tsh.value) : "",
    vitaminD3: initialLabs.vitaminD3 ? String(initialLabs.vitaminD3.value) : "",
    b12: initialLabs.b12 ? String(initialLabs.b12.value) : "",
    ferritin: initialLabs.ferritin ? String(initialLabs.ferritin.value) : "",
    hemoglobin: initialLabs.hemoglobin
      ? String(initialLabs.hemoglobin.value)
      : "",
  }));

  function handleConfirm() {
    const confirmed: ConfirmedLabItem[] = [];
    for (const key of LAB_BIOMARKER_KEYS) {
      const raw = values[key].trim();
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) continue;
      const range = LAB_RANGES[key];
      confirmed.push({
        key,
        label: range.label,
        value: num,
        unit: range.canonicalUnit,
        flag: evaluateLabFlag(key, num),
      });
    }
    onConfirm(confirmed);
  }

  return (
    <div
      role="region"
      aria-label="Confirm extracted lab values"
      className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 shadow-sm dark:border-teal-800 dark:bg-slate-900/90 sm:p-5"
    >
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
          Confirm Lab Report Values
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Review or edit the values below before using them in your conversation.
          Reference ranges vary by lab and by person. Compare with the range
          printed on your report.
        </p>
        {notice && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
            {notice}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {LAB_BIOMARKER_KEYS.map((key) => {
          const range = LAB_RANGES[key];
          const raw = values[key].trim();
          const parsedNum = raw ? Number(raw) : NaN;
          const hasValidNum = Number.isFinite(parsedNum) && parsedNum >= 0;
          const flag = hasValidNum ? evaluateLabFlag(key, parsedNum) : null;

          return (
            <div
              key={key}
              className="flex flex-col justify-between gap-1.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/80"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`lab-input-${key}`}
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {range.label}
                </label>
                {flag && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${FLAG_STYLES[flag]}`}
                  >
                    {flag}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id={`lab-input-${key}`}
                  type="number"
                  step="any"
                  min={range.plausibleMin}
                  max={range.plausibleMax}
                  value={values[key]}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder="Not listed"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {range.canonicalUnit}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Typical: {range.typicalRangeText}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:bg-teal-600 dark:hover:bg-teal-700 sm:text-sm"
        >
          Confirm and use in chat
        </button>
      </div>
    </div>
  );
}
