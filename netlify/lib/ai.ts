import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { env, hasAiProvider } from "./env";

type OpenAIProvider = ReturnType<typeof createOpenAI>;

let provider: OpenAIProvider | null = null;

/**
 * Returns the configured language model, or `null` when no AI provider is set
 * up. Callers should fall back to the mock helpers below when this is `null`.
 */
export function getLanguageModel(): LanguageModel | null {
  if (!hasAiProvider()) return null;

  if (!provider) {
    provider = createOpenAI({
      apiKey: env.openaiApiKey,
      baseURL: env.openaiBaseUrl,
    });
  }

  return provider(env.openaiModel);
}

export const CHAT_SYSTEM_PROMPT = [
  'You are "Entertainment Now AI", a friendly movie and TV show assistant.',
  "Help the user discover titles, compare shows, and explain plot points without major spoilers unless asked.",
  "Keep answers concise and practical. When recommending titles, include the title, whether it is a movie or TV show, and a one-line reason.",
].join(" ");

export const RECOMMEND_SYSTEM_PROMPT = [
  "You are a movie and TV recommendation engine.",
  "Respond with ONLY a valid JSON array (no prose, no markdown fences).",
  'Each element must look like: {"title": string, "mediaType": "movie" | "tv", "reason": string}.',
  "Never include titles the user already has in their list.",
].join(" ");

export interface Recommendation {
  title: string;
  mediaType: "movie" | "tv";
  reason: string;
  tmdbId?: number;
}

export const MOCK_AI_NOTICE =
  "[mock mode] No AI provider is configured. Set OPENAI_API_KEY (and leave AI_MOCK unset) to enable live responses.";

const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {
    title: "Dark",
    mediaType: "tv",
    reason: "A time-bending mystery with the same slow-burn tension as many fan favourites.",
    tmdbId: 70523,
  },
  {
    title: "Arrival",
    mediaType: "movie",
    reason: "Cerebral science fiction anchored by an emotional, human story.",
    tmdbId: 329865,
  },
  {
    title: "Severance",
    mediaType: "tv",
    reason: "A high-concept workplace thriller with a twisty, bingeable plot.",
    tmdbId: 95396,
  },
  {
    title: "Everything Everywhere All at Once",
    mediaType: "movie",
    reason: "Inventive multiverse storytelling with warmth and humour.",
    tmdbId: 545611,
  },
  {
    title: "The Bear",
    mediaType: "tv",
    reason: "Tense, character-driven drama with sharp writing and pacing.",
    tmdbId: 136315,
  },
];

export function mockChatReply(prompt: string): string {
  const trimmed = prompt.trim();
  const context = trimmed
    ? `You asked: "${trimmed}".`
    : "You didn't send a prompt, so here's a sample reply.";

  return [
    MOCK_AI_NOTICE,
    "",
    context,
    "",
    "This deterministic placeholder proves the endpoint, Firebase auth check, and streaming wiring all work.",
    "Once you add a real API key, this text will be replaced by the model's answer.",
    "",
    "Try asking: \"Recommend a sci-fi show like Dark.\"",
  ].join("\n");
}

export function mockRecommendations(limit = 3): Recommendation[] {
  const safeLimit = Math.min(
    Math.max(1, Math.trunc(limit)),
    MOCK_RECOMMENDATIONS.length
  );
  return MOCK_RECOMMENDATIONS.slice(0, safeLimit);
}
