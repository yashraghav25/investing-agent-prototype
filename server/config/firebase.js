import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

let serviceAccount = null;

// Prefer explicit environment-provided JSON (raw or base64). This is safer for CI/CD
if (process.env.FIREBASE_ADMIN_JSON) {
  try {
    serviceAccount = JSON.parse(process.env.FIREBASE_ADMIN_JSON);
  } catch (e) {
    console.error("Invalid JSON in FIREBASE_ADMIN_JSON");
  }
} else if (process.env.FIREBASE_ADMIN_JSON_BASE64) {
  try {
    const decoded = Buffer.from(
      process.env.FIREBASE_ADMIN_JSON_BASE64,
      "base64"
    ).toString("utf8");
    serviceAccount = JSON.parse(decoded);
  } catch (e) {
    console.error("Invalid base64 in FIREBASE_ADMIN_JSON_BASE64");
  }
} else {
  // Fallback to local file (only for local dev or if the file is provided on the server)
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const localPath = path.join(
      __dirname,
      "macrowise-prototype-firebase-adminsdk-fbsvc-2c42522b64.json"
    );
    if (fs.existsSync(localPath)) {
      const raw = fs.readFileSync(localPath, "utf8");
      serviceAccount = JSON.parse(raw);
    }
  } catch (e) {
    console.warn(
      "No local Firebase service account found, and none provided via env."
    );
  }
}

if (serviceAccount) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log("Firebase admin initialized");
  } catch (e) {
    console.error("Failed to initialize Firebase admin:", e.message || e);
  }
} else {
  console.warn(
    "Firebase admin NOT initialized. Set FIREBASE_ADMIN_JSON or FIREBASE_ADMIN_JSON_BASE64 for production."
  );
}

export default admin;
