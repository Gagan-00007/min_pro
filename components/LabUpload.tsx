"use client";

import React, { useRef } from "react";

export type LabUploadStage =
  | "idle"
  | "reading_pdf"
  | "running_ocr"
  | "ready";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
]);

export function validateLabFileClient(file: File): string | null {
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_BYTES) {
    return "File exceeds the 4 MB maximum size limit.";
  }
  const type = file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const validExt =
    ext === "pdf" || ext === "png" || ext === "jpg" || ext === "jpeg";
  if (!ACCEPTED_TYPES.has(type) && !validExt) {
    return "Please select a PDF, PNG, or JPG file.";
  }
  return null;
}

interface LabUploadProps {
  disabled: boolean;
  stage: LabUploadStage;
  error: string | null;
  onFileSelected: (file: File) => void;
}

export function LabUpload({
  disabled,
  stage,
  error,
  onFileSelected,
}: LabUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const isBusy = stage === "reading_pdf" || stage === "running_ocr";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          disabled={disabled || isBusy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onFileSelected(file);
            }
            e.target.value = "";
          }}
          className="sr-only"
          id="lab-report-file-input"
        />
        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-900/60 sm:text-sm"
        >
          {stage === "reading_pdf" && "Reading text from your PDF..."}
          {stage === "running_ocr" &&
            "Running OCR on your image (this can take 10-20 seconds)..."}
          {(stage === "idle" || stage === "ready") && "Upload lab report"}
        </button>

        {stage === "ready" && (
          <span className="text-xs font-medium text-teal-700 dark:text-teal-300">
            Ready to confirm below
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Your report is read by IBM watsonx.ai to extract the values. Names,
        phone numbers, emails and addresses are removed first. Nothing is saved.
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Tip: Text PDFs downloaded from your lab&apos;s website work best of all
        (PDF, PNG, JPG up to 4 MB). For scanned or phone-photo files, a clear,
        straight, well-lit photo of a single page works best.
      </p>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}
    </div>
  );
}
