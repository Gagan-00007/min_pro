import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { TIER2_SUPPORT_MESSAGE, detectCrisisWithContext } from "@/lib/crisis";
import {
  MAX_SESSION_USER_TURNS,
  SAFE_FALLBACK_REPLY,
  buildCbtSystemPrompt,
  sanitizeUserInput,
} from "@/lib/prompts";
import {
  CHAT_RATE_LIMIT,
  RATE_LIMIT_WINDOW_MS,
  checkRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import { parseAndValidateChatResponse } from "@/lib/schema";
import { WatsonxApiError, WatsonxMessage, watsonxChat } from "@/lib/watsonx";

export const maxDuration = 60;

const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .min(1, "At least one message is required"),
  labContext: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsedReq = ChatRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return NextResponse.json(
        { error: "Invalid chat request payload." },
        { status: 400 }
      );
    }

    const { messages, labContext } = parsedReq.data;

    // 1. NON-NEGOTIABLE: Run Tier 1 & Tier 2 safety check FIRST, before any LLM call
    const safety = detectCrisisWithContext(messages);
    if (safety.tier === 1) {
      return NextResponse.json({
        tier: 1,
        crisis: true,
        overlay: true,
        matchedCategory: safety.matchedCategory,
      });
    }

    if (safety.tier === 2) {
      return NextResponse.json({
        tier: 2,
        crisis: false,
        reply: TIER2_SUPPORT_MESSAGE,
        matchedCategory: safety.matchedCategory,
      });
    }

    // 2. Best-effort per-IP rate limiting (runs AFTER crisis checks so safety is never blocked)
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`chat:${ip}`, CHAT_RATE_LIMIT, RATE_LIMIT_WINDOW_MS);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "You're sending messages very quickly. Please wait a few minutes before continuing.",
        },
        { status: 429 }
      );
    }

    // 3. Enforce 30-turn session limit
    const userTurnCount = messages.filter((m) => m.role === "user").length;
    if (userTurnCount > MAX_SESSION_USER_TURNS) {
      return NextResponse.json(
        {
          error:
            "This session has reached the 30-turn limit. Please start a new session to continue.",
        },
        { status: 429 }
      );
    }

    // 3. Sanitize and keep last 12 turns
    const recentMessages: WatsonxMessage[] = messages
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.role === "user" ? sanitizeUserInput(m.content) : m.content,
      }))
      .filter((m) => m.content.length > 0);

    if (recentMessages.length === 0) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    const systemPrompt = buildCbtSystemPrompt(labContext);
    const llmMessages: WatsonxMessage[] = [
      { role: "system", content: systemPrompt },
      ...recentMessages,
    ];

    // 4. Call watsonx (non-streaming) and validate JSON
    const rawReply = await watsonxChat({ messages: llmMessages });
    let validated = parseAndValidateChatResponse(rawReply);

    // 5. Retry ONCE if JSON is invalid
    if (!validated.ok) {
      const retryMessages: WatsonxMessage[] = [
        ...llmMessages,
        { role: "assistant", content: rawReply },
        {
          role: "user",
          content:
            "Your previous response was not valid JSON matching the required schema. Fix your JSON and return ONLY a single valid JSON object with no markdown fences or extra text.",
        },
      ];
      const retryRaw = await watsonxChat({
        messages: retryMessages,
        temperature: 0.1,
      });
      validated = parseAndValidateChatResponse(retryRaw);
    }

    // 6. Safe empathetic fallback if retry still fails
    if (!validated.ok) {
      return NextResponse.json({
        tier: 0,
        reply: SAFE_FALLBACK_REPLY,
        emotions: [],
        distortions: [],
        phq9: {},
        gad7: {},
        fallback: true,
      });
    }

    return NextResponse.json({
      tier: 0,
      reply: validated.data.reply,
      emotions: validated.data.emotions,
      distortions: validated.data.distortions,
      phq9: validated.data.phq9,
      gad7: validated.data.gad7,
      fallback: false,
    });
  } catch (err) {
    if (err instanceof WatsonxApiError) {
      return NextResponse.json(
        { error: err.userMessage },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502 }
      );
    }
    return NextResponse.json(
      { error: "The assistant is unavailable right now." },
      { status: 500 }
    );
  }
}
