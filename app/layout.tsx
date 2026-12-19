import type { Metadata } from "next";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Mental Health & Distress Screening Assistant",
  description:
    "A calm, empathetic educational and screening assistant using CBT-style active listening.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gradient-to-b from-slate-50 via-teal-50/30 to-sky-50/40 text-slate-900 antialiased dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
        <div className="flex min-h-screen flex-col">
          <DisclaimerBanner />
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
