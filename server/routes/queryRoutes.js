// Query routes
import express from "express";
import { analyzeQuery } from "../controllers/queryController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";
const router = express.Router();
router.post("/", firebaseAuth, analyzeQuery);
export default router;
