// Client helpers for the AI backend (`/api/chat` and `/api/recommend`).
//
// Every call is authenticated with the signed-in user's Firebase ID token. The
// token is only used to authorize the request; it is never persisted here.

import { firebaseAuth } from "../utils/firebaseConfig";

async function authHeaders() {
  const user = firebaseAuth.currentUser;
  if (!user) {
    throw new Error("Please sign in to use AI features.");
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function errorMessage(response) {
  try {
    const data = await response.json();
    return data?.error || response.statusText || "Request failed";
  } catch {
    return response.statusText || "Request failed";
  }
}

/**
 * Streams a chat completion.
 *
 * @param {object} options
 * @param {Array<{role: string, content: string}>} options.messages
 * @param {string} [options.system]
 * @param {(chunk: string, fullText: string) => void} [options.onChunk]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<string>} the full reply once the stream finishes
 */
export async function streamChat({ messages, system, onChunk, signal } = {}) {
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
 *
 * @param {object} [payload]
 * @param {Array<object|string>} [payload.items] titles already saved by the user
 * @param {string} [payload.prompt] free-form request
 * @param {number} [payload.limit] how many suggestions to return (1-10)
 * @returns {Promise<{ source: string, recommendations: Array<object> }>}
 */
export async function recommend({ items, prompt, limit } = {}) {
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

  return response.json();
}
