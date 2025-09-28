// Query routes
import express from "express";
import { analyzeQuery } from "../controllers/queryController.js";
const router = express.Router();
router.post("/", analyzeQuery);
export default router;
