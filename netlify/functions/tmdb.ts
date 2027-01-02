import type { Handler, HandlerEvent } from "@netlify/functions";
import { env } from "../lib/env";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

const ALLOWED_ENDPOINTS: RegExp[] = [
  /^configuration$/,
  /^genre\/(movie|tv)\/list$/,
  /^trending\/(all|movie|tv)\/(day|week)$/,
  /^(movie|tv)\/(popular|top_rated|upcoming|now_playing|on_the_air|airing_today)$/,
  /^(movie|tv)\/[1-9]\d*$/,
  /^(movie|tv)\/[1-9]\d*\/(videos|credits|similar|recommendations|watch\/providers)$/,
  /^tv\/[1-9]\d*\/season\/(0|[1-9]\d*)$/,
  /^(person|collection)\/[1-9]\d*$/,
  /^person\/[1-9]\d*\/(movie_credits|tv_credits)$/,
  /^discover\/(movie|tv)$/,
  /^search\/(multi|movie|tv|person)$/,
  /^watch\/providers\/(movie|tv)$/,
];

const ALLOWED_PARAMS = new Set([
  "language",
  "region",
  "page",
  "include_adult",
  "include_null_first_air_dates",
  "query",
  "year",
  "primary_release_year",
  "first_air_date_year",
  "sort_by",
  "with_genres",
  "with_watch_providers",
  "watch_region",
  "with_watch_monetization_types",
  "with_original_language",
  "primary_release_date.gte",
  "primary_release_date.lte",
  "first_air_date.gte",
  "first_air_date.lte",
  "vote_average.gte",
  "vote_average.lte",
  "vote_count.gte",
  "append_to_response",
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
    "Cache-Control":
      statusCode >= 200 && statusCode < 300 ? "public, max-age=60" : "no-store",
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
  const normalized = endpoint.replace(/^\/+|\/+$/g, "");

  if (!ALLOWED_ENDPOINTS.some((pattern) => pattern.test(normalized))) {
    return json(400, { error: "Invalid or disallowed endpoint" });
  }

  const entries = Object.entries(params).filter(
    ([key, value]) => key !== "endpoint" && value != null
  );
  if (entries.length > 20) {
    return json(400, { error: "Too many query parameters" });
  }

  const forwardParams = new URLSearchParams();
  for (const [key, value] of entries) {
    if (!ALLOWED_PARAMS.has(key) || String(value).length > 200) {
      return json(400, { error: "Invalid or disallowed query parameter" });
    }
    forwardParams.set(key, String(value));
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
        "Cache-Control": upstream.ok ? "public, max-age=60" : "no-store",
      },
      body,
    };
  } catch {
    return json(502, { error: "Upstream request to TMDB failed" });
  }
};
