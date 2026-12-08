import type { Context } from "@netlify/functions";
import { generateText } from "ai";
import {
  RECOMMEND_SYSTEM_PROMPT,
  getLanguageModel,
  mockRecommendations,
  type Recommendation,
} from "../lib/ai";
import { AuthError, requireUser } from "../lib/auth";
import {
  badRequest,
  jsonResponse,
  methodNotAllowed,
  preflightResponse,
  serverError,
} from "../lib/http";

interface RecommendBody {
  items?: unknown;
  prompt?: unknown;
  limit?: unknown;
}

function normalizeLimit(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 5;
  return Math.min(10, Math.max(1, Math.trunc(parsed)));
}

function describeItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((entry) => {
      if (typeof entry === "string") return entry.trim();
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>;
        const title = typeof record.title === "string" ? record.title.trim() : "";
        const mediaType =
          typeof record.mediaType === "string" ? record.mediaType.trim() : "";
        return [title, mediaType].filter(Boolean).join(" ");
      }
      return "";
    })
    .filter((entry) => entry.length > 0)
    .slice(0, 40);
}

function buildPrompt(body: RecommendBody, limit: number): string {
  const lines = [`Recommend ${limit} movies or TV shows.`];

  const prompt =
    typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (prompt) lines.push(`User request: ${prompt}`);

  const items = describeItems(body.items);
  if (items.length > 0) {
    lines.push(`Do not recommend anything from this list: ${items.join("; ")}.`);
  }

  lines.push(
    `Return a JSON array of exactly ${limit} objects with keys: title, mediaType ("movie" or "tv"), reason.`
  );
  return lines.join("\n");
}

function parseRecommendations(text: string): Recommendation[] | null {
  const withoutFences = text.replace(/```(?:json)?/gi, "").trim();
  const start = withoutFences.indexOf("[");
  const end = withoutFences.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(withoutFences.slice(start, end + 1));
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) return null;

  const recommendations: Recommendation[] = [];
  for (const entry of parsed as unknown[]) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;

    const title = typeof record.title === "string" ? record.title.trim() : "";
    if (!title) continue;

    const mediaType = record.mediaType === "tv" ? "tv" : "movie";
    const reason =
      typeof record.reason === "string" ? record.reason.trim() : "";

    const item: Recommendation = { title, mediaType, reason };
    if (typeof record.tmdbId === "number" && Number.isFinite(record.tmdbId)) {
      item.tmdbId = record.tmdbId;
    }
    recommendations.push(item);
  }

  return recommendations.length > 0 ? recommendations : null;
}

export default async function handler(
  request: Request,
  _context: Context
): Promise<Response> {
  if (request.method === "OPTIONS") return preflightResponse();
  if (request.method !== "POST") return methodNotAllowed("POST");

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON");
  }

  const body = (raw ?? {}) as RecommendBody;

  try {
    await requireUser(request);
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonResponse(error.status, { error: error.message });
    }
    return serverError();
  }

  const limit = normalizeLimit(body.limit);
  const model = getLanguageModel();

  if (!model) {
    return jsonResponse(200, {
      source: "mock",
      notice:
        "No AI provider configured. Set OPENAI_API_KEY (and leave AI_MOCK unset) for live recommendations.",
      recommendations: mockRecommendations(limit),
    });
  }

  try {
    const result = await generateText({
      model,
      system: RECOMMEND_SYSTEM_PROMPT,
      prompt: buildPrompt(body, limit),
    });

    const recommendations = parseRecommendations(result.text);
    if (!recommendations) {
      return jsonResponse(200, {
        source: "ai-fallback",
        notice:
          "The model did not return parseable JSON, so mock recommendations are being served.",
        recommendations: mockRecommendations(limit),
      });
    }

    return jsonResponse(200, { source: "ai", recommendations });
  } catch (error) {
    console.error("[recommend] AI request failed", error);
    return jsonResponse(502, { error: "The AI provider request failed" });
  }
}
