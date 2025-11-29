// server/app.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url"; // <--- required for ES modules
import newsRoutes from "./routes/newsRoutes.js";
import queryRoutes from "./routes/queryRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import connectDB from "./config/db.js";

// Load env from server/.env, then fallback to project root /.env
const primaryResult = dotenv.config();
if (!process.env.MONGODB_URI) {
  const rootEnvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
  dotenv.config({ path: rootEnvPath });
}

const app = express();
// connect to database ASAP
connectDB();

// derive __dirname in ES module scope
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// serve data_lake (relative to repo root)
app.use("/data_lake", express.static(path.join(__dirname, "..", "data_lake")));

app.use(cors({ origin: "*" }));
app.use(express.json());
app.use("/api/news", newsRoutes);
app.use("/api/query", queryRoutes);
app.use("/api/auth", authRoutes);

export default app;
