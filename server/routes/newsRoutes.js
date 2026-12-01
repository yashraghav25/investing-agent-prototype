// News routes
import express from "express";
import { analyzeNews, summarizeNews , followUpNews } from "../controllers/newsController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();

router.post("/", firebaseAuth, analyzeNews);
router.post("/summarize", firebaseAuth, summarizeNews);
router.post("/follow-up", firebaseAuth, followUpNews);
export default router;
