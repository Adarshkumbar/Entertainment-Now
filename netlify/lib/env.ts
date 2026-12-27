// Server-side environment access for Netlify Functions.
//
// These values are read on the server only. Never import this module from the
// browser bundle, and never prefix secret keys with VITE_ (that would inline
// them into client code).

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export const env = {
  // TMDB
  tmdbToken: clean(process.env.TMDB_TOKEN),

  // AI provider (OpenAI-compatible)
  openaiApiKey: clean(process.env.OPENAI_API_KEY),
  openaiBaseUrl: clean(process.env.OPENAI_BASE_URL),
  openaiModel: clean(process.env.OPENAI_MODEL) ?? "gpt-4o-mini",

  // Firebase (the project id is public; it is only used to verify ID tokens)
  firebaseProjectId:
    clean(process.env.FIREBASE_PROJECT_ID) ??
    clean(process.env.VITE_FIREBASE_PROJECT_ID),

  // Local/testing toggles (auth bypass is never allowed outside local dev)
  mockAuth:
    (process.env.NETLIFY_DEV === "true" || process.env.CONTEXT === "dev") &&
    process.env.MOCK_AUTH === "true",
  aiMock: process.env.AI_MOCK === "true",
} as const;

export function hasTmdbToken(): boolean {
  return Boolean(env.tmdbToken);
}

export function hasAiProvider(): boolean {
  return Boolean(env.openaiApiKey) && !env.aiMock;
}
