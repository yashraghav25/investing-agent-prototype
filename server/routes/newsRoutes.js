// News routes
import express from "express";
import { analyzeNews, summarizeNews } from "../controllers/newsController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();
router.post("/", firebaseAuth, analyzeNews);
router.post("/summarize", firebaseAuth, summarizeNews);
export default router;
