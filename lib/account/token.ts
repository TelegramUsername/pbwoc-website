import { createRemoteJWKSet, jwtVerify } from "jose";

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

// Google's public keys for Firebase ID tokens. Fetched once and refreshed by jose as they rotate.
const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export type Identity = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  photo: string | null;
  /** How this person can sign in: "google.com", "github.com" or "password". */
  providers: string[];
};

/**
 * Checks a Firebase ID token that the browser was given at sign-in: that Google signed it,
 * that it was issued for this project and that it has not expired. Returns who it is for,
 * or null. Only public keys are needed, so the server holds no Firebase credential.
 */
export async function identityFrom(idToken: unknown): Promise<Identity | null> {
  if (!PROJECT || typeof idToken !== "string" || idToken.length > 4096) return null;
  try {
    const { payload } = await jwtVerify(idToken, keys, {
      algorithms: ["RS256"],
      audience: PROJECT,
      issuer: `https://securetoken.google.com/${PROJECT}`,
    });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    const firebase = payload.firebase as { identities?: Record<string, unknown> } | undefined;
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email.toLowerCase() : null,
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === "string" ? payload.name : null,
      photo: typeof payload.picture === "string" ? payload.picture : null,
      // "email" here means an email and password, which Firebase calls "password" elsewhere.
      providers: Object.keys(firebase?.identities ?? {}).map((id) =>
        id === "email" ? "password" : id,
      ),
    };
  } catch {
    return null;
  }
}
