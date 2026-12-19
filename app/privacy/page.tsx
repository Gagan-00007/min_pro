import Link from "next/link";
import React from "react";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 sm:p-8">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          Privacy &amp; Data Handling
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          How your information is handled in this local screening assistant.
        </p>

        <ul className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          <li className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Nothing is stored in a database:
            </strong>{" "}
            This application runs locally without any database, user accounts,
            or server-side conversation history.
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Your conversation lives only in this browser tab:
            </strong>{" "}
            Messages, screening topic estimates, and confirmed lab values stay
            in your browser tab&apos;s memory.
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Text sent to IBM watsonx.ai:
            </strong>{" "}
            To generate supportive responses and read lab values, your chat
            messages and extracted lab report text are sent to IBM watsonx.ai
            via your configured server credentials.
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Lab report PII removal is pattern-based:
            </strong>{" "}
            Personal identifiers (names, phone numbers, emails, addresses, and
            IDs) are removed before sending lab text to the model using pattern
            matching, which is not perfect. If you prefer, you can skip
            uploading a file and enter lab numbers manually.
          </li>
          <li className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              New session erases everything:
            </strong>{" "}
            Clicking <strong>New session</strong> (or closing/refreshing the
            browser tab) immediately erases the entire conversation, screening
            indicators, and lab findings.
          </li>
        </ul>

        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:bg-teal-600 dark:hover:bg-teal-700"
          >
            Back to screening assistant
          </Link>
        </div>
      </div>
    </div>
  );
}
