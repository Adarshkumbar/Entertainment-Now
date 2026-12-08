import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load ALL env vars (empty prefix) so the server-side TMDB token is available
  // to the dev proxy but is never inlined into the client bundle.
  const env = loadEnv(mode, process.cwd(), "");
  const tmdbToken = env.TMDB_TOKEN;

  const proxyHeaders: Record<string, string> = tmdbToken
    ? { Authorization: `Bearer ${tmdbToken}`, Accept: "application/json" }
    : {};

  return {
    plugins: [react()],
    server: {
      proxy: {
        // The browser only ever talks to same-origin /api/tmdb.
        // This dev proxy injects the secret Bearer token server-side.
        "/api/tmdb": {
          target: "https://api.themoviedb.org/3",
          changeOrigin: true,
          secure: true,
          headers: proxyHeaders,
          // Turn "/api/tmdb?endpoint=/trending/all/day&page=1"
          // into      "/trending/all/day?page=1".
          rewrite: (path: string) => {
            const incoming = new URL(path, "http://localhost");
            const endpoint = incoming.searchParams.get("endpoint") || "/";
            incoming.searchParams.delete("endpoint");
            const query = incoming.searchParams.toString();
            return `${endpoint}${query ? `?${query}` : ""}`;
          },
        },
      },
    },
  };
});
