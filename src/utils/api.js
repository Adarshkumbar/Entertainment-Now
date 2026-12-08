// Central TMDB data access.
//
// Requests never hit TMDB directly from the browser. They go to a same-origin
// `/api/tmdb` endpoint that attaches the secret Bearer token server-side:
//   - development: Vite dev proxy (see vite.config.js)
//   - production:  Netlify function (see netlify/functions/tmdb.mjs)
// This keeps the TMDB token out of the client bundle.

import axios from "axios";

const TMDB_PROXY_PATH = "/api/tmdb";

const client = axios.create({
  timeout: 15000,
});

/**
 * Fetch data from the TMDB proxy.
 *
 * @param {string} endpoint  e.g. "/trending/all/day" or "/search/multi?query=x"
 * @param {object} [params]  additional query params (merged with any in endpoint)
 * @returns {Promise<object>} parsed response body
 */
export const fetchDataFromApi = async (endpoint = "", params = {}) => {
  const [path, queryString = ""] = String(endpoint).split("?");
  const mergedParams = {
    ...Object.fromEntries(new URLSearchParams(queryString)),
    ...params,
    endpoint: path,
  };

  try {
    const { data } = await client.get(TMDB_PROXY_PATH, { params: mergedParams });
    return data;
  } catch (error) {
    const message =
      error?.response?.data?.error ||
      error?.message ||
      "Unable to reach the entertainment service.";
    // Re-throw so callers can render an error state instead of silently
    // receiving a broken object.
    throw new Error(message);
  }
};
