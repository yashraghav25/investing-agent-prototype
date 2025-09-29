import express from "express";
import {
  verifyToken,
  checkUserExists,
  getUserProfile,
} from "../controllers/authController.js";
import firebaseAuth from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/verify", verifyToken);
router.post("/check-user", checkUserExists);
router.get("/profile", firebaseAuth, getUserProfile);

export default router;
