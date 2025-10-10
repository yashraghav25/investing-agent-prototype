// Query routes
import express from "express";
import { analyzeQuery, followUpChat } from "../controllers/queryController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();
router.post("/", firebaseAuth, analyzeQuery);
router.post("/follow-up", firebaseAuth, followUpChat);
export default router;
