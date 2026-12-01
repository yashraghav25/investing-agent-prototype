import { verifyFirebaseIdToken } from "../utils/firebaseToken.js";

export default async function firebaseAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided" });
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  try {
    req.user = await verifyFirebaseIdToken(idToken);
    next();
  } catch (err) {
    // Log only the reason, never the token.
    console.warn("Token verification failed:", err.code || err.message);
    return res.status(401).json({ error: "Invalid Firebase token" });
  }
}
