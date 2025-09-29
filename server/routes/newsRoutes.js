// News routes
import express from "express";
import { analyzeNews } from "../controllers/newsController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();
router.post("/", firebaseAuth, analyzeNews);
export default router;
