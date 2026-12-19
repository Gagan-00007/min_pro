"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { CrisisOverlay, CrisisRegion } from "@/components/CrisisOverlay";
import { LabConfirmCard } from "@/components/LabConfirmCard";
import {
  LabUpload,
  LabUploadStage,
  validateLabFileClient,
} from "@/components/LabUpload";
import { PrintableSummary } from "@/components/PrintableSummary";
import { ScreeningDashboard } from "@/components/ScreeningDashboard";
import { Tier2SupportCard } from "@/components/Tier2SupportCard";
import { ChatTurnForSafety, detectCrisisWithContext } from "@/lib/crisis";
import {
  ConfirmedLabItem,
  ExtractedLabs,
  buildLabContextNote,
  buildLabFramingMessage,
} from "@/lib/labs";
import { MAX_SESSION_USER_TURNS, MAX_USER_MESSAGE_LENGTH } from "@/lib/prompts";
import {
  GAD7_KEYS,
  Gad7Indicators,
  PHQ9_KEYS,
  Phq9Indicators,
  mergeIndicators,
  scoreGad7,
  scorePhq9,
} from "@/lib/scoring";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export default function HomePage() {
  const [region, setRegion] = useState<CrisisRegion>("India");
  const [crisisOpen, setCrisisOpen] = useState(false);
  const [tier2Open, setTier2Open] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"chat" | "dashboard">("chat");

  // Typewriter animation state for the latest assistant message
  const [typingMessageId, setTypingMessageId] = useState<string | null>(null);
  const [visibleChars, setVisibleChars] = useState<number>(0);

  // Accumulated screening indicators in client-side session state
  const [phq9, setPhq9] = useState<Phq9Indicators>({});
  const [gad7, setGad7] = useState<Gad7Indicators>({});
  const [emotions, setEmotions] = useState<string[]>([]);
  const [distortions, setDistortions] = useState<string[]>([]);

  // Lab upload & confirmation state (client session only)
  const [labStage, setLabStage] = useState<LabUploadStage>("idle");
  const [labError, setLabError] = useState<string | null>(null);
  const [pendingLabs, setPendingLabs] = useState<ExtractedLabs | null>(null);
  const [labNotice, setLabNotice] = useState<string | null>(null);
  const [confirmedLabs, setConfirmedLabs] = useState<ConfirmedLabItem[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const userTurns = messages.filter((m) => m.role === "user").length;
  const sessionLimitReached = userTurns >= MAX_SESSION_USER_TURNS;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, visibleChars, isLoading, tier2Open, pendingLabs]);

  useEffect(() => {
    if (!typingMessageId) return;
    const target = messages.find((m) => m.id === typingMessageId);
    if (!target) {
      setTypingMessageId(null);
      return;
    }

    if (visibleChars >= target.content.length) {
      setTypingMessageId(null);
      return;
    }

    const timer = setTimeout(() => {
      setVisibleChars((prev) => Math.min(prev + 3, target.content.length));
    }, 16);

    return () => clearTimeout(timer);
  }, [typingMessageId, visibleChars, messages]);

  function handleNewSession() {
    setMessages([]);
    setInput("");
    setIsLoading(false);
    setErrorMessage(null);
    setTypingMessageId(null);
    setVisibleChars(0);
    setPhq9({});
    setGad7({});
    setEmotions([]);
    setDistortions([]);
    setTier2Open(false);
    setCrisisOpen(false);
    setLabStage("idle");
    setLabError(null);
    setPendingLabs(null);
    setLabNotice(null);
    setConfirmedLabs([]);
    setMobileTab("chat");
  }

  async function handleLabFile(file: File) {
    if (crisisOpen) return;
    setLabError(null);

    const clientValidationError = validateLabFileClient(file);
    if (clientValidationError) {
      setLabError(clientValidationError);
      return;
    }

    const isPdf =
      file.type.toLowerCase() === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    setLabStage(isPdf ? "reading_pdf" : "running_ocr");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/labs", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setLabStage("idle");
        setLabError(
          data?.error || "Could not process the lab report. Please try again."
        );
        return;
      }

      setPendingLabs(data.labs);
      setLabNotice(data.message ?? null);
      setLabStage("ready");
      setMobileTab("chat");
    } catch {
      setLabStage("idle");
      setLabError("Unable to upload the lab report right now.");
    }
  }

  function handleConfirmLabs(items: ConfirmedLabItem[]) {
    setConfirmedLabs(items);
    setPendingLabs(null);
    setLabNotice(null);
    setLabStage("idle");

    if (items.length > 0) {
      const framing = buildLabFramingMessage(items);
      const assistantMsg: ChatMessage = {
        id: `assistant-lab-${Date.now()}`,
        role: "assistant",
        content: framing,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setTypingMessageId(assistantMsg.id);
      setVisibleChars(0);
    }
  }

  function handleDiscardLabs() {
    setPendingLabs(null);
    setLabNotice(null);
    setLabStage("idle");
    setLabError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading || sessionLimitReached) return;

    setErrorMessage(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextMessages = [...messages, userMsg];
    const safetyHistory: ChatTurnForSafety[] = nextMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    // 1. Client-side Tier 1 & Tier 2 safety check runs FIRST before any API/LLM call
    const safety = detectCrisisWithContext(safetyHistory);
    if (safety.tier === 1) {
      setMessages(nextMessages);
      setInput("");
      setTier2Open(false);
      setCrisisOpen(true);
      return;
    }

    if (safety.tier === 2) {
      setMessages(nextMessages);
      setInput("");
      setTier2Open(true);
      return;
    }

    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const labContext = buildLabContextNote(confirmedLabs);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          labContext: labContext || undefined,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setErrorMessage(
          data?.error || "The assistant is unavailable right now."
        );
        return;
      }

      if (data?.tier === 1) {
        setTier2Open(false);
        setCrisisOpen(true);
        return;
      }

      if (data?.tier === 2) {
        setTier2Open(true);
        return;
      }

      const replyText =
        typeof data?.reply === "string" && data.reply.trim()
          ? data.reply
          : "I'm here with you. Could you share a bit more about how you've been feeling?";

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: replyText,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setTypingMessageId(assistantMsg.id);
      setVisibleChars(0);

      // Accumulate indicators across turns
      const nextPhq9 = mergeIndicators(phq9, data?.phq9 || {}, PHQ9_KEYS);
      const nextGad7 = mergeIndicators(gad7, data?.gad7 || {}, GAD7_KEYS);
      setPhq9(nextPhq9);
      setGad7(nextGad7);

      if (Array.isArray(data?.emotions) && data.emotions.length > 0) {
        setEmotions((prev) =>
          Array.from(new Set([...prev, ...data.emotions]))
        );
      }
      if (Array.isArray(data?.distortions) && data.distortions.length > 0) {
        setDistortions((prev) =>
          Array.from(new Set([...prev, ...data.distortions]))
        );
      }

      // Non-zero PHQ-9 item 9 triggers the crisis overlay
      const phq9Summary = scorePhq9(nextPhq9);
      if (phq9Summary.item9Triggered) {
        setCrisisOpen(true);
      }
    } catch {
      setErrorMessage("The assistant is unavailable right now.");
    } finally {
      setIsLoading(false);
    }
  }

  const phq9Summary = scorePhq9(phq9);
  const gad7Summary = scoreGad7(gad7);

  return (
    <>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 print:hidden sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-2xl">
              AI Mental Health &amp; Distress Screening Assistant
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Calm, private, local-only CBT-style active listening &amp;
              screening.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/privacy"
              className="text-xs font-medium text-teal-700 underline hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:text-teal-300 sm:text-sm"
            >
              Privacy
            </Link>

            <div className="flex items-center gap-2">
              <label
                htmlFor="header-region"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Region:
              </label>
              <select
                id="header-region"
                value={region}
                onChange={(e) => setRegion(e.target.value as CrisisRegion)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:text-sm"
              >
                <option value="India">India</option>
                <option value="US">US</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleNewSession}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
            >
              New session
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div
          role="tablist"
          aria-label="View switcher"
          className="flex gap-2 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "chat"}
            onClick={() => setMobileTab("chat")}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              mobileTab === "chat"
                ? "bg-teal-700 text-white dark:bg-teal-600"
                : "border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            Conversation
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "dashboard"}
            onClick={() => setMobileTab("dashboard")}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              mobileTab === "dashboard"
                ? "bg-teal-700 text-white dark:bg-teal-600"
                : "border border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            Dashboard ({phq9Summary.coveredCount}/9 · {gad7Summary.coveredCount}
            /7)
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Chat Column */}
          <section
            aria-label="Screening conversation"
            onDragOver={(e) => {
              if (crisisOpen) return;
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              if (crisisOpen) return;
              const file = e.dataTransfer.files?.[0];
              if (file) {
                handleLabFile(file);
              }
            }}
            className={`${
              mobileTab === "chat" ? "flex" : "hidden lg:flex"
            } min-h-[520px] flex-col justify-between rounded-2xl border bg-white/90 p-4 shadow-sm transition dark:bg-slate-900/80 sm:p-6 ${
              isDraggingOver
                ? "border-teal-500 ring-2 ring-teal-400/50"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="mb-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {messages.length === 0 && (
                <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-4 text-sm leading-relaxed text-slate-700 dark:border-teal-900/60 dark:bg-teal-950/30 dark:text-slate-300">
                  Welcome. You can share what has been on your mind lately—whether
                  it&apos;s stress, sleep, mood, or everyday worries. You can
                  also upload or drop a lab report (PDF, PNG, JPG) below.
                  Nothing is stored on any server, and crisis support is always
                  available offline.
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === "user";
                const displayedText =
                  !isUser && msg.id === typingMessageId
                    ? msg.content.slice(0, visibleChars)
                    : msg.content;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-[78%] ${
                        isUser
                          ? "bg-teal-700 text-white dark:bg-teal-600"
                          : "border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{displayedText}</p>
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex justify-start" aria-live="polite">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-teal-600" />
                      Listening and reflecting...
                    </span>
                  </div>
                </div>
              )}

              {pendingLabs && (
                <LabConfirmCard
                  initialLabs={pendingLabs}
                  notice={labNotice}
                  onConfirm={handleConfirmLabs}
                  onDiscard={handleDiscardLabs}
                />
              )}

              {tier2Open && (
                <Tier2SupportCard
                  region={region}
                  onDismiss={() => setTier2Open(false)}
                />
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                >
                  {errorMessage}
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Turn {userTurns} of {MAX_SESSION_USER_TURNS}
                </span>
                <span>
                  PHQ-9: {phq9Summary.coveredCount}/9 · GAD-7:{" "}
                  {gad7Summary.coveredCount}/7
                </span>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <label htmlFor="message-input" className="sr-only">
                  Share how you are feeling
                </label>
                <input
                  id="message-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isLoading || sessionLimitReached}
                  placeholder={
                    sessionLimitReached
                      ? "Session limit reached (30 turns). Click New session to continue."
                      : "How have you been feeling lately?"
                  }
                  maxLength={MAX_USER_MESSAGE_LENGTH}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isLoading || sessionLimitReached || !input.trim()}
                  className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-700"
                >
                  Send
                </button>
              </form>

              <LabUpload
                disabled={crisisOpen}
                stage={labStage}
                error={labError}
                onFileSelected={handleLabFile}
              />
            </div>
          </section>

          {/* Dashboard Column */}
          <div
            className={`${
              mobileTab === "dashboard" ? "block" : "hidden lg:block"
            }`}
          >
            <ScreeningDashboard
              phq9={phq9}
              gad7={gad7}
              emotions={emotions}
              distortions={distortions}
              confirmedLabs={confirmedLabs}
              onPrintSummary={() => window.print()}
            />
          </div>
        </div>

        <CrisisOverlay
          open={crisisOpen}
          region={region}
          onRegionChange={setRegion}
          onAcknowledge={() => setCrisisOpen(false)}
        />
      </div>

      {/* Print-only clean summary */}
      <PrintableSummary
        phq9={phq9}
        gad7={gad7}
        confirmedLabs={confirmedLabs}
      />
    </>
  );
}
