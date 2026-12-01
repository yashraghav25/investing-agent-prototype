import express from "express";
import {
  verifyToken,
  getUserProfile,
} from "../controllers/authController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/verify", verifyToken);
router.get("/profile", firebaseAuth, getUserProfile);

export default router;
