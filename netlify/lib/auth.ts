import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "./env";

// Google's public keys for Firebase Auth ID tokens. Verifying locally means we
// never need a service-account secret in the server environment.
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  )
);

export interface AuthedUser {
  uid: string;
}

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function getBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

/**
 * Verifies the Firebase ID token sent by the client and returns the caller.
 *
 * Set `MOCK_AUTH=true` to bypass verification during local testing only.
 */
export async function requireUser(request: Request): Promise<AuthedUser> {
  if (env.mockAuth) {
    return { uid: "mock-user" };
  }

  const token = getBearerToken(request);
  if (!token) {
    throw new AuthError(
      "Missing Authorization header. Send: Authorization: Bearer <firebase-id-token>"
    );
  }

  if (!env.firebaseProjectId) {
    throw new AuthError(
      "Server auth is not configured (set FIREBASE_PROJECT_ID or VITE_FIREBASE_PROJECT_ID)",
      500
    );
  }

  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${env.firebaseProjectId}`,
      audience: env.firebaseProjectId,
    });

    const uid = typeof payload.sub === "string" ? payload.sub : "";
    if (!uid) {
      throw new Error("Token is missing the sub (user id) claim");
    }
    return { uid };
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Invalid or expired Firebase ID token", 401);
  }
}
