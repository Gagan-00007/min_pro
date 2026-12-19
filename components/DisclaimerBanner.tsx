import React from "react";

export function DisclaimerBanner() {
  return (
    <div
      role="region"
      aria-label="Medical disclaimer"
      className="w-full border-b border-teal-200/80 bg-teal-50/90 px-4 py-2.5 text-center text-xs font-medium text-teal-950 print:hidden dark:border-teal-800/70 dark:bg-teal-950/80 dark:text-teal-100 sm:text-sm"
    >
      <p className="mx-auto max-w-5xl leading-relaxed">
        This platform is an educational and screening assistant, not a medical
        device, clinical diagnostic tool, or replacement for a licensed
        healthcare provider.
      </p>
    </div>
  );
}
