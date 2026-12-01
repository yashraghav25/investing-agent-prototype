// server/app.js
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import config from "./config/env.js";
import newsRoutes from "./routes/newsRoutes.js";
import queryRoutes from "./routes/queryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
// Render terminates TLS at a proxy; needed for correct client IPs in rate limiting.
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// CORS: explicit allowlist from CORS_ORIGINS (your Vercel URL(s)). No wildcard.
// Requests with no Origin header (curl, server-to-server, health checks) are allowed
// through CORS but still need a valid Firebase token for protected routes.
const localOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
const allowedOrigins = new Set([
  ...config.corsOrigins,
  ...(config.nodeEnv === "production" ? [] : localOrigins),
]);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error("Not allowed by CORS"));
    },
  })
);

app.use(express.json({ limit: "100kb" }));

// Health check for Render (no auth, no secrets).
app.get("/health", (req, res) => res.json({ status: "ok" }));

// Public sample market data used by the frontend charts.
app.use("/data_lake", express.static(path.join(__dirname, "..", "data_lake")));

const apiLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false });
// Analysis calls are expensive (LLM cost), so limit them more tightly.
const analysisLimiter = rateLimit({ windowMs: 60_000, limit: 15, standardHeaders: true, legacyHeaders: false });

app.use("/api/auth", apiLimiter, authRoutes);
app.use("/api/news", analysisLimiter, newsRoutes);
app.use("/api/query", analysisLimiter, queryRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
