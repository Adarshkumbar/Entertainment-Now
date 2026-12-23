import type { Handler, HandlerEvent } from "@netlify/functions";
import { env } from "../lib/env";

// Serverless TMDB proxy for production (Netlify Functions).
// The secret TMDB token lives in the Netlify environment (TMDB_TOKEN) and is
// never shipped to the browser. Only a small allow-list of read endpoints is
// exposed to prevent the function from becoming an open proxy.

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

const ALLOWED_ROOTS = new Set([
  "configuration",
  "genre",
  "trending",
  "movie",
  "tv",
  "discover",
  "search",
  "person",
  "collection",
  "watch",
]);

interface JsonResult {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const json = (
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {}
): JsonResult => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60",
    ...extraHeaders,
  },
  body: typeof payload === "string" ? payload : JSON.stringify(payload),
});

export const handler: Handler = async (event: HandlerEvent): Promise<JsonResult> => {
  if (event.httpMethod !== "GET") {
    return json(405, { error: "Method Not Allowed" }, { Allow: "GET" });
  }

  const token = env.tmdbToken;
  if (!token) {
    return json(500, { error: "Server is not configured (TMDB_TOKEN missing)" });
  }

  const params = event.queryStringParameters ?? {};
  const rawEndpoint = params.endpoint ?? "";
  const endpoint = rawEndpoint.split("?")[0].trim();

  // Normalize to "/resource/..." and validate against the allow-list.
  const normalized = endpoint.replace(/^\/+|\/+$/g, "");
  const root = normalized.split("/")[0];
  if (!normalized || !ALLOWED_ROOTS.has(root)) {
    return json(400, { error: "Invalid or disallowed endpoint" });
  }

  // Forward every query param except our internal `endpoint` marker.
  const forwardParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "endpoint" || value == null) continue;
    forwardParams.set(key, value);
  }
  const query = forwardParams.toString();
  const targetUrl = `${TMDB_BASE_URL}/${normalized}${query ? `?${query}` : ""}`;

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });
    const body = await upstream.text();
    return {
      statusCode: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60",
      },
      body,
    };
  } catch {
    return json(502, { error: "Upstream request to TMDB failed" });
  }
};
