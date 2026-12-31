// Client helpers for the AI backend (`/api/chat` and `/api/recommend`).
//
// Every call is authenticated with the signed-in user's Firebase ID token. The
// token is only used to authorize the request; it is never persisted here.

import { firebaseAuth } from "../utils/firebaseConfig";
import type { MediaType } from "../types/domain";
import { t } from "../i18n";

export interface ChatMessage {
  role: string;
  content: string;
}

export interface StreamChatOptions {
  messages?: ChatMessage[];
  system?: string;
  onChunk?: (chunk: string, fullText: string) => void;
  signal?: AbortSignal;
}

export interface Recommendation {
  title: string;
  mediaType: MediaType;
  reason: string;
  tmdbId?: number;
}

export interface RecommendResponse {
  source: string;
  notice?: string;
  recommendations: Recommendation[];
}

export interface RecommendOptions {
  items?: Array<Record<string, unknown> | string>;
  prompt?: string;
  limit?: number;
}

async function authHeaders(): Promise<{ Authorization: string }> {
  const user = firebaseAuth.currentUser;
  if (!user) {
    throw new Error(t("errors.signInAi"));
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const data: { error?: string } | null = await response.json();
    return data?.error || response.statusText || t("errors.requestFailed");
  } catch {
    return response.statusText || t("errors.requestFailed");
  }
}

/**
 * Streams a chat completion.
 */
export async function streamChat({
  messages,
  system,
  onChunk,
  signal,
}: StreamChatOptions = {}): Promise<string> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({ messages, system }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }

  if (!response.body) {
    return response.text();
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    fullText += chunk;
    onChunk?.(chunk, fullText);
  }

  return fullText;
}

/**
 * Fetches AI-generated movie/TV recommendations.
 */
export async function recommend({
  items,
  prompt,
  limit,
}: RecommendOptions = {}): Promise<RecommendResponse> {
  const response = await fetch("/api/recommend", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
    body: JSON.stringify({ items, prompt, limit }),
  });

  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }

  return (await response.json()) as RecommendResponse;
}
