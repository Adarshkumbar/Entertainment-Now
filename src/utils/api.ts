// Central TMDB data access.
//
// Requests never hit TMDB directly from the browser. They go to a same-origin
// `/api/tmdb` endpoint that attaches the secret Bearer token server-side:
//   - development: Vite dev proxy (see vite.config.ts)
//   - production:  Netlify function (see netlify/functions/tmdb.ts)
// This keeps the TMDB token out of the client bundle.

import axios from "axios";

import { getTmdbLanguage, t } from "../i18n";

const TMDB_PROXY_PATH = "/api/tmdb";

const client = axios.create({
  timeout: 15000,
});

export type ApiParams = Record<string, string | number | boolean | undefined>;

/**
 * Fetch data from the TMDB proxy.
 *
 * @param endpoint  e.g. "/trending/all/day" or "/search/multi?query=x"
 * @param params    additional query params (merged with any in endpoint)
 * @returns parsed response body
 */
export const fetchDataFromApi = async <T = unknown>(
  endpoint = "",
  params: ApiParams = {}
): Promise<T> => {
  const [path, queryString = ""] = String(endpoint).split("?");
  const mergedParams = {
    language: getTmdbLanguage(),
    ...Object.fromEntries(new URLSearchParams(queryString)),
    ...params,
    endpoint: path,
  };

  try {
    const { data } = await client.get<T>(TMDB_PROXY_PATH, {
      params: mergedParams,
    });
    return data;
  } catch (error) {
    const message = axios.isAxiosError<{ error?: string }>(error)
      ? error.response?.data?.error ||
        error.message ||
        t("common.unableToReach")
      : error instanceof Error && error.message
      ? error.message
      : t("common.unableToReach");
    // Re-throw so callers can render an error state instead of silently
    // receiving a broken object.
    throw new Error(message);
  }
};
