// Query routes
import express from "express";
import { analyzeQuery, followUpChat, summarizeQuery } from "../controllers/queryController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();
router.post("/", firebaseAuth, analyzeQuery);
router.post("/summarize", firebaseAuth, summarizeQuery);
router.post("/follow-up", firebaseAuth, followUpChat);
export default router;
