"use client";

import React, { useEffect, useRef } from "react";

export type CrisisRegion = "India" | "US" | "Other";

interface CrisisOverlayProps {
  open: boolean;
  region: CrisisRegion;
  onRegionChange: (region: CrisisRegion) => void;
  onAcknowledge: () => void;
}

export function CrisisOverlay({
  open,
  region,
  onRegionChange,
  onAcknowledge,
}: CrisisOverlayProps) {
  const acknowledgeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      acknowledgeBtnRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="crisis-overlay-title"
      aria-describedby="crisis-overlay-description"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl rounded-2xl border border-rose-300 bg-white p-6 shadow-2xl dark:border-rose-800 dark:bg-slate-900 sm:p-8">
        <div className="mb-4 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
              />
            </svg>
          </span>
          <h2
            id="crisis-overlay-title"
            className="text-xl font-semibold text-slate-900 dark:text-slate-50"
          >
            Immediate Support Is Available
          </h2>
        </div>

        <p
          id="crisis-overlay-description"
          className="mb-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200 sm:text-base"
        >
          It sounds like you may be going through a very difficult moment. You
          do not have to carry this alone. Please contact local emergency
          services or someone you trust right now.
        </p>

        <div className="mb-5">
          <label
            htmlFor="crisis-region-select"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
          >
            Select Your Region
          </label>
          <div className="flex gap-2" id="crisis-region-select">
            {(["India", "US", "Other"] as CrisisRegion[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRegionChange(r)}
                aria-pressed={region === r}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  region === r
                    ? "bg-teal-700 text-white dark:bg-teal-600"
                    : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
          {region === "India" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Tele-MANAS (India, 24/7)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    National Mental Health Helpline
                  </p>
                </div>
                <a
                  href="tel:14416"
                  className="inline-flex items-center rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  Call 14416
                </a>
              </div>
              <div className="border-t border-slate-200 pt-3 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    KIRAN (India, 24/7)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Ministry of Social Justice &amp; Empowerment
                  </p>
                </div>
                <a
                  href="tel:18005990019"
                  className="inline-flex items-center rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  Call 1800-599-0019
                </a>
              </div>
            </>
          )}

          {region === "US" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  988 Suicide &amp; Crisis Lifeline (US, 24/7)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Free, confidential support by call or text
                </p>
              </div>
              <a
                href="tel:988"
                className="inline-flex items-center rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                Call 988
              </a>
            </div>
          )}

          {region === "Other" && (
            <div className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                International &amp; Local Emergency Support
              </p>
              <p>
                Please call your local emergency number (such as{" "}
                <a
                  href="tel:112"
                  className="font-semibold text-rose-700 underline dark:text-rose-300"
                >
                  112
                </a>{" "}
                or{" "}
                <a
                  href="tel:911"
                  className="font-semibold text-rose-700 underline dark:text-rose-300"
                >
                  911
                </a>
                ) or visit{" "}
                <a
                  href="https://findahelpline.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-teal-700 underline dark:text-teal-300"
                >
                  findahelpline.com
                </a>{" "}
                for free, confidential crisis lines in your country.
              </p>
            </div>
          )}

          <div className="border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <span className="font-semibold">Quick reference:</span> India
            Tele-MANAS{" "}
            <a href="tel:14416" className="underline">
              14416
            </a>{" "}
            | KIRAN{" "}
            <a href="tel:18005990019" className="underline">
              1800-599-0019
            </a>{" "}
            | US{" "}
            <a href="tel:988" className="underline">
              988
            </a>
          </div>
        </div>

        <button
          ref={acknowledgeBtnRef}
          type="button"
          onClick={onAcknowledge}
          className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          I have read this
        </button>
      </div>
    </div>
  );
}
