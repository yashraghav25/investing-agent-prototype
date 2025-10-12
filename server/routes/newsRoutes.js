// News routes
import express from "express";
import { analyzeNews, summarizeNews , followUpNews } from "../controllers/newsController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();

// Add debugging middleware
router.use((req, res, next) => {
  console.log(`[NEWS ROUTES] ${req.method} ${req.path} - ${new Date().toISOString()}`);
  next();
});

router.post("/", firebaseAuth, analyzeNews);
console.log("News routes hit");
router.post("/summarize", firebaseAuth, summarizeNews);
router.post("/follow-up", firebaseAuth, followUpNews);
export default router;
