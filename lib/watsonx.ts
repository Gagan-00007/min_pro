export type WatsonxContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface WatsonxMessage {
  role: "system" | "user" | "assistant";
  content: string | WatsonxContentPart[];
}

export interface WatsonxChatOptions {
  messages: WatsonxMessage[];
  maxCompletionTokens?: number;
  temperature?: number;
  modelIdOverride?: string;
}

export class WatsonxApiError extends Error {
  status: number;
  userMessage: string;

  constructor(status: number, message: string, userMessage: string) {
    super(message);
    this.name = "WatsonxApiError";
    this.status = status;
    this.userMessage = userMessage;
  }
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000; // Refresh 5 minutes before expiry

function getWatsonxConfig() {
  const apiKey = process.env.WATSONX_APIKEY?.trim();
  const projectId = process.env.WATSONX_PROJECT_ID?.trim();
  const baseUrl = (
    process.env.WATSONX_URL?.trim() || "https://us-south.ml.cloud.ibm.com"
  ).replace(/\/+$/, "");
  const modelId =
    process.env.WATSONX_MODEL?.trim() || "ibm/granite-4-h-small";

  if (!apiKey || !projectId) {
    throw new WatsonxApiError(
      401,
      "Missing WATSONX_APIKEY or WATSONX_PROJECT_ID in environment.",
      "The assistant is not configured yet. Please add WATSONX_APIKEY and WATSONX_PROJECT_ID to .env.local."
    );
  }

  return { apiKey, projectId, baseUrl, modelId };
}

/**
 * Exchanges the IBM Cloud API key for an IAM bearer token and caches it in
 * server memory, refreshing 5 minutes before expiration.
 */
export async function getIamBearerToken(apiKey: string): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < cachedToken.expiresAtMs - TOKEN_REFRESH_BUFFER_MS) {
    return cachedToken.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: "urn:ibm:params:oauth:grant-type:apikey",
    apikey: apiKey,
  });

  const res = await fetch("https://iam.cloud.ibm.com/identity/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new WatsonxApiError(
        res.status,
        `IAM token exchange failed with status ${res.status}`,
        "The IBM watsonx.ai API key appears invalid or unauthorized (401/403). Please check WATSONX_APIKEY in .env.local."
      );
    }
    throw new WatsonxApiError(
      res.status,
      `IAM token exchange failed with status ${res.status}`,
      "The assistant is unavailable right now."
    );
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    throw new WatsonxApiError(
      502,
      "IAM token response missing access_token",
      "The assistant is unavailable right now."
    );
  }

  const expiresInMs = (data.expires_in ?? 3600) * 1000;
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: now + expiresInMs,
  };

  return cachedToken.accessToken;
}

/**
 * Calls IBM watsonx.ai non-streaming chat endpoint (/ml/v1/text/chat).
 */
export async function watsonxChat(
  options: WatsonxChatOptions
): Promise<string> {
  const { apiKey, projectId, baseUrl, modelId: defaultModelId } =
    getWatsonxConfig();
  const modelId = options.modelIdOverride?.trim() || defaultModelId;
  const token = await getIamBearerToken(apiKey);

  const url = `${baseUrl}/ml/v1/text/chat?version=2024-05-31`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      model_id: modelId,
      project_id: projectId,
      messages: options.messages.map((m) => ({
        role: m.role.toLowerCase(),
        content: m.content,
      })),
      max_completion_tokens: options.maxCompletionTokens ?? 700,
      temperature: options.temperature ?? 0.3,
    }),
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      cachedToken = null;
      throw new WatsonxApiError(
        res.status,
        `watsonx chat failed with status ${res.status}`,
        "Authentication failed with IBM watsonx.ai (401/403). Please check WATSONX_APIKEY and WATSONX_PROJECT_ID."
      );
    }
    if (res.status === 404) {
      throw new WatsonxApiError(
        404,
        `watsonx chat returned 404 for model ${modelId}`,
        `The configured model or endpoint was not found (404). Please verify WATSONX_MODEL ("${modelId}") and WATSONX_URL.`
      );
    }
    throw new WatsonxApiError(
      res.status,
      `watsonx chat failed with status ${res.status}`,
      "The assistant is unavailable right now."
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new WatsonxApiError(
      502,
      "watsonx chat response missing message content",
      "The assistant is unavailable right now."
    );
  }

  return content;
}

/**
 * Clears the cached IAM token (useful for testing).
 */
export function clearTokenCache() {
  cachedToken = null;
}
