// Small response helpers for Netlify Functions v2 (Request/Response).

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export function jsonResponse(
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export function textResponse(
  status: number,
  body: string,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export function preflightResponse(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function methodNotAllowed(allow: string): Response {
  return jsonResponse(405, { error: "Method Not Allowed" }, { Allow: allow });
}

export function badRequest(message: string): Response {
  return jsonResponse(400, { error: message });
}

export function unauthorized(message = "Unauthorized"): Response {
  return jsonResponse(401, { error: message });
}

export function serverError(message = "Internal Server Error"): Response {
  return jsonResponse(500, { error: message });
}
