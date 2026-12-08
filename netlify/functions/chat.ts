import type { Context } from "@netlify/functions";
import {
  createTextStreamResponse,
  streamText,
  type ModelMessage,
} from "ai";
import {
  CHAT_SYSTEM_PROMPT,
  getLanguageModel,
  mockChatReply,
} from "../lib/ai";
import { AuthError, requireUser } from "../lib/auth";
import {
  CORS_HEADERS,
  badRequest,
  jsonResponse,
  methodNotAllowed,
  preflightResponse,
  serverError,
  textResponse,
} from "../lib/http";

interface ChatBody {
  messages?: unknown;
  prompt?: unknown;
  system?: unknown;
}

function toModelMessages(body: ChatBody): ModelMessage[] {
  const messages: ModelMessage[] = [];

  if (Array.isArray(body.messages)) {
    for (const entry of body.messages as unknown[]) {
      if (!entry || typeof entry !== "object") continue;
      const { role, content } = entry as {
        role?: unknown;
        content?: unknown;
      };
      if (role !== "user" && role !== "assistant" && role !== "system") {
        continue;
      }
      if (typeof content !== "string" || !content.trim()) continue;
      messages.push({ role, content });
    }
  } else if (typeof body.prompt === "string" && body.prompt.trim()) {
    messages.push({ role: "user", content: body.prompt });
  }

  return messages;
}

function lastUserPrompt(messages: ModelMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === "user" && typeof message.content === "string") {
      return message.content;
    }
  }
  return "";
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

  const body = (raw ?? {}) as ChatBody;

  try {
    await requireUser(request);
  } catch (error) {
    if (error instanceof AuthError) {
      return jsonResponse(error.status, { error: error.message });
    }
    return serverError();
  }

  const messages = toModelMessages(body);
  if (messages.length === 0) {
    return badRequest("Send at least one message (messages[] or prompt).");
  }

  const model = getLanguageModel();
  if (!model) {
    return textResponse(200, mockChatReply(lastUserPrompt(messages)));
  }

  const system =
    typeof body.system === "string" && body.system.trim()
      ? body.system
      : CHAT_SYSTEM_PROMPT;

  try {
    const result = streamText({ model, system, messages });
    return createTextStreamResponse({
      stream: result.textStream,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[chat] AI request failed", error);
    return jsonResponse(502, { error: "The AI provider request failed" });
  }
}
