// News routes
import express from "express";
import { analyzeNews } from "../controllers/newsController.js";
const router = express.Router();
router.post("/", analyzeNews);
export default router;
