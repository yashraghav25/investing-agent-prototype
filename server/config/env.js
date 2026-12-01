// Central environment configuration. Loads server/.env for local development;
// in production (Render) variables come from the service environment.
import dotenv from "dotenv";

dotenv.config();

const list = (v) =>
  (v || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  // Public Firebase project ID - used only to verify ID tokens (no service account).
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
  // Base URL + shared secret for the Python ML service.
  mlApiBase: process.env.PYTHON_API_BASE || "http://127.0.0.1:8000",
  mlServiceToken: process.env.ML_SERVICE_TOKEN || "",
  // Browser origins allowed to call this API (e.g. your Vercel URL).
  corsOrigins: list(process.env.CORS_ORIGINS),
  translateApiKey: process.env.GOOGLE_TRANSLATE_API_KEY || "",
};

export function assertRequiredConfig() {
  const missing = [];
  if (!config.mongoUri) missing.push("MONGODB_URI");
  if (!config.firebaseProjectId) missing.push("FIREBASE_PROJECT_ID");
  if (config.nodeEnv === "production") {
    if (!config.mlServiceToken) missing.push("ML_SERVICE_TOKEN");
    if (!config.corsOrigins.length) missing.push("CORS_ORIGINS");
  }
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

export default config;
