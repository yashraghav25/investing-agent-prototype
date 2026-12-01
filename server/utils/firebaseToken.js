// Verifies Firebase ID tokens WITHOUT the Admin SDK or any service account.
//
// Firebase ID tokens are RS256 JWTs signed by Google. Verification needs only
// Google's public signing keys (JWKS) and the project ID, per
// https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
//
// Checks: signature, alg=RS256, exp/iat, aud == projectId,
// iss == https://securetoken.google.com/<projectId>, non-empty sub (== uid).
// Not supported without privileged credentials: revocation checks
// (checkRevoked), disabled-user checks, custom claims management.
import { createRemoteJWKSet, jwtVerify } from "jose";
import config from "../config/env.js";

const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  )
);

export async function verifyFirebaseIdToken(idToken, keyResolver = JWKS) {
  if (!config.firebaseProjectId) {
    throw new Error("FIREBASE_PROJECT_ID is not configured");
  }
  if (typeof idToken !== "string" || idToken.length === 0 || idToken.length > 8192) {
    throw new Error("Malformed token");
  }
  const { payload } = await jwtVerify(idToken, keyResolver, {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${config.firebaseProjectId}`,
    audience: config.firebaseProjectId,
  });
  if (!payload.sub || typeof payload.sub !== "string" || payload.sub.length > 128) {
    throw new Error("Invalid subject");
  }
  if (typeof payload.auth_time === "number" && payload.auth_time * 1000 > Date.now() + 60000) {
    throw new Error("auth_time in the future");
  }
  // Mirror Admin SDK's decoded token shape used by the controllers.
  return { ...payload, uid: payload.sub };
}
