// server/app.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url"; // <--- required for ES modules
import newsRoutes from "./routes/newsRoutes.js";
import queryRoutes from "./routes/queryRoutes.js";

dotenv.config();

const app = express();

// derive __dirname in ES module scope
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// serve data_lake (relative to repo root)
app.use("/data_lake", express.static(path.join(__dirname, "..", "data_lake")));

app.use(cors());
app.use(express.json());
app.use("/api/news", newsRoutes);
app.use("/api/query", queryRoutes);

export default app;
