"use client";

import React from "react";
import { ConfirmedLabItem } from "@/lib/labs";
import {
  GAD7_KEYS,
  Gad7Indicators,
  PHQ9_KEYS,
  Phq9Indicators,
  formatScreeningBandMessage,
  scoreGad7,
  scorePhq9,
} from "@/lib/scoring";

interface PrintableSummaryProps {
  phq9: Phq9Indicators;
  gad7: Gad7Indicators;
  confirmedLabs: ConfirmedLabItem[];
}

function buildDoctorQuestions(
  phq9Band: string,
  gad7Band: string,
  confirmedLabs: ConfirmedLabItem[]
): string[] {
  const questions: string[] = [
    "Based on how I have been feeling lately, what next steps or follow-up evaluations do you recommend?",
  ];

  if (phq9Band !== "insufficient information" && phq9Band !== "minimal") {
    questions.push(
      "Could we talk about non-medication and lifestyle supports—such as counseling, sleep hygiene, or stress management—alongside any clinical options?"
    );
  }

  if (gad7Band !== "insufficient information" && gad7Band !== "minimal") {
    questions.push(
      "What evidence-based strategies (like cognitive behavioral therapy or relaxation techniques) might help with ongoing worry or restlessness?"
    );
  }

  const flaggedLabs = confirmedLabs.filter((l) => l.flag !== "normal");
  if (flaggedLabs.length > 0) {
    const names = flaggedLabs.map((l) => `${l.label} (${l.value} ${l.unit})`).join(", ");
    questions.push(
      `My recent lab report showed values outside the typical default range for ${names}. How do these compare with your lab's reference range, and could they be contributing to fatigue or low mood?`
    );
  }

  questions.push(
    "When should I schedule a follow-up visit, and what warning signs should prompt me to reach out sooner?"
  );

  return questions;
}

export function PrintableSummary({
  phq9,
  gad7,
  confirmedLabs,
}: PrintableSummaryProps) {
  const phq9Result = scorePhq9(phq9);
  const gad7Result = scoreGad7(gad7);

  const quotes: string[] = [];
  for (const k of PHQ9_KEYS) {
    const ev = phq9[k]?.evidence?.trim();
    if (ev && !quotes.includes(ev)) quotes.push(ev);
  }
  for (const k of GAD7_KEYS) {
    const ev = gad7[k]?.evidence?.trim();
    if (ev && !quotes.includes(ev)) quotes.push(ev);
  }

  const doctorQuestions = buildDoctorQuestions(
    phq9Result.band,
    gad7Result.band,
    confirmedLabs
  );

  return (
    <div className="hidden print:block print:bg-white print:p-4 print:text-slate-900">
      <div className="border-b-2 border-slate-300 pb-3">
        <h1 className="text-xl font-bold">
          Mental Health &amp; Distress Screening Summary
        </h1>
        <p className="mt-1 text-xs text-slate-700">
          This platform is an educational and screening assistant, not a medical
          device, clinical diagnostic tool, or replacement for a licensed
          healthcare provider.
        </p>
      </div>

      <section className="mt-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
          Screening Scales (Based on the Topics Discussed So Far)
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-4 text-xs">
          <div className="rounded border border-slate-300 p-3">
            <p className="font-semibold">
              PHQ-9 ({phq9Result.coveredCount} of 9 topics)
            </p>
            <p className="mt-1">
              {phq9Result.total !== null
                ? `Estimate: ${phq9Result.total} / 27 — ${formatScreeningBandMessage("PHQ-9", phq9Result.band)}`
                : "Insufficient information yet (fewer than half of topics covered)."}
            </p>
          </div>
          <div className="rounded border border-slate-300 p-3">
            <p className="font-semibold">
              GAD-7 ({gad7Result.coveredCount} of 7 topics)
            </p>
            <p className="mt-1">
              {gad7Result.total !== null
                ? `Estimate: ${gad7Result.total} / 21 — ${formatScreeningBandMessage("GAD-7", gad7Result.band)}`
                : "Insufficient information yet (fewer than half of topics covered)."}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
          Key Themes in Your Own Words
        </h2>
        {quotes.length === 0 ? (
          <p className="mt-1 text-xs text-slate-600">
            No specific symptom quotes recorded in this session.
          </p>
        ) : (
          <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
            {quotes.slice(0, 8).map((q, idx) => (
              <li key={idx}>&ldquo;{q}&rdquo;</li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
          Confirmed Lab Findings
        </h2>
        {confirmedLabs.length === 0 ? (
          <p className="mt-1 text-xs text-slate-600">
            No lab values confirmed in this session.
          </p>
        ) : (
          <>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
              {confirmedLabs.map((item) => (
                <li key={item.key}>
                  {item.label}: {item.value} {item.unit} ({item.flag})
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-slate-600">
              Reference ranges vary by lab and by person. Compare with the
              range printed on your report.
            </p>
          </>
        )}
      </section>

      <section className="mt-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
          Questions to Ask My Doctor
        </h2>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
          {doctorQuestions.map((q, idx) => (
            <li key={idx}>{q}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
