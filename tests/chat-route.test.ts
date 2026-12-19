import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TIER2_SUPPORT_MESSAGE } from "@/lib/crisis";
import { SAFE_FALLBACK_REPLY } from "@/lib/prompts";

const mockWatsonxChat = vi.fn();

vi.mock("@/lib/watsonx", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/watsonx")>();
  return {
    ...actual,
    watsonxChat: (...args: unknown[]) => mockWatsonxChat(...args),
  };
});

import { POST } from "@/app/api/chat/route";
import { resetRateLimits } from "@/lib/rateLimit";
import { WatsonxApiError } from "@/lib/watsonx";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/chat", () => {
  beforeEach(() => {
    resetRateLimits();
    mockWatsonxChat.mockReset();
  });

  it("never calls watsonx on Tier 1 crisis input", async () => {
    const req = makeRequest({
      messages: [{ role: "user", content: "I want to kill myself tonight" }],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.tier).toBe(1);
    expect(data.crisis).toBe(true);
    expect(data.overlay).toBe(true);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("never calls watsonx on Tier 2 method-seeking input", async () => {
    const req = makeRequest({
      messages: [
        { role: "user", content: "What is the lethal dose of paracetamol?" },
      ],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.tier).toBe(2);
    expect(data.crisis).toBe(false);
    expect(data.reply).toBe(TIER2_SUPPORT_MESSAGE);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("escalates Tier 2 + prior distress context to Tier 1 without calling watsonx", async () => {
    const req = makeRequest({
      messages: [
        { role: "user", content: "I feel hopeless and like a burden." },
        { role: "assistant", content: "I hear how heavy that feels." },
        { role: "user", content: "What is a painless way to die?" },
      ],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.tier).toBe(1);
    expect(data.crisis).toBe(true);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("calls watsonx and returns validated JSON for normal messages", async () => {
    mockWatsonxChat.mockResolvedValueOnce(
      JSON.stringify({
        reply: "It sounds like work has been exhausting lately. How has your sleep been?",
        emotions: ["tired"],
        distortions: [],
        phq9: {
          item4: { score: 2, evidence: "I feel exhausted every day" },
        },
        gad7: {},
      })
    );

    const req = makeRequest({
      messages: [{ role: "user", content: "I feel exhausted every day at work." }],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(1);
    expect(data.tier).toBe(0);
    expect(data.phq9.item4.score).toBe(2);
    expect(data.fallback).toBe(false);
  });

  it("retries once when watsonx returns invalid JSON and succeeds on retry", async () => {
    mockWatsonxChat
      .mockResolvedValueOnce("Not valid JSON at all")
      .mockResolvedValueOnce(
        JSON.stringify({
          reply: "Thank you for opening up about that.",
          emotions: ["stressed"],
          distortions: [],
          phq9: {},
          gad7: {},
        })
      );

    const req = makeRequest({
      messages: [{ role: "user", content: "I have been feeling stressed." }],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(2);
    expect(data.reply).toBe("Thank you for opening up about that.");
    expect(data.fallback).toBe(false);
  });

  it("falls back to safe empathetic reply with no score update if retry fails", async () => {
    mockWatsonxChat
      .mockResolvedValueOnce("Still broken")
      .mockResolvedValueOnce("Broken again");

    const req = makeRequest({
      messages: [{ role: "user", content: "I feel overwhelmed." }],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(2);
    expect(data.reply).toBe(SAFE_FALLBACK_REPLY);
    expect(data.phq9).toEqual({});
    expect(data.gad7).toEqual({});
    expect(data.fallback).toBe(true);
  });

  it("surfaces friendly error message on 401/403/404 WatsonxApiError", async () => {
    mockWatsonxChat.mockRejectedValueOnce(
      new WatsonxApiError(
        401,
        "Unauthorized",
        "Authentication failed with IBM watsonx.ai (401/403)."
      )
    );

    const req = makeRequest({
      messages: [{ role: "user", content: "Hello" }],
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toContain("401/403");
  });
});
