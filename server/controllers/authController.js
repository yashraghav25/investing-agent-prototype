import admin from "../config/firebase.js";
import User from "../models/User.js";
import { v4 as uuidv4 } from "uuid";

export async function verifyToken(req, res) {
  const { firebaseToken } = req.body;

  try {
    const decoded = await admin.auth().verifyIdToken(firebaseToken);
    const uid = decoded.uid;
    const email = decoded.email;
    const firebaseAuthProvider = decoded.firebase.sign_in_provider;

    // Map Firebase auth provider to our enum values
    let auth_provider;
    if (firebaseAuthProvider === "google.com") {
      auth_provider = "google";
    } else if (firebaseAuthProvider === "password") {
      auth_provider = "password";
    } else {
      auth_provider = "password"; // fallback
    }

    // Check if user exists
    const existingUser = await User.findOne({ firebaseUid: uid });

    if (existingUser) {
      // User exists - update last login and append a new session_id
      const newSessionId = uuidv4();
      const user = await User.findOneAndUpdate(
        { firebaseUid: uid },
        {
          lastLogin: new Date(),
          auth_provider,
          $push: { session_ids: newSessionId },
        },
        { new: true }
      );
      res.json({
        uid: user.firebaseUid,
        email: user.email,
        isNewUser: false,
        message: "Sign in successful",
        session_id: newSessionId,
      });
    } else {
      // New user - create account with initial session_id
      const newSessionId = uuidv4();
      const user = await User.create({
        firebaseUid: uid,
        email,
        auth_provider,
        name: decoded.name || "",
        lastLogin: new Date(),
        session_ids: [newSessionId],
      });
      res.json({
        uid: user.firebaseUid,
        email: user.email,
        isNewUser: true,
        message: "Account created successfully",
        session_id: newSessionId,
      });
    }
  } catch (err) {
    console.error("Token verification error:", err);
    res.status(401).json({ error: "Invalid token" });
  }
}

export async function checkUserExists(req, res) {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });
    res.json({
      exists: !!user,
      email: email,
    });
  } catch (err) {
    console.error("Check user error:", err);
    res.status(500).json({ error: "Database error" });
  }
}

export async function getUserProfile(req, res) {
  try {
    const firebaseUid = req.user.uid;

    if (!firebaseUid) {
      return res.status(400).json({ error: "User not authenticated" });
    }

    const user = await User.findOne({ firebaseUid });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      uid: user.firebaseUid,
      email: user.email,
      name: user.name,
      auth_provider: user.auth_provider,
      isActive: user.isActive,
      isAdmin: user.isAdmin,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin,
    });
  } catch (err) {
    console.error("Get user profile error:", err);
    res.status(500).json({ error: "Database error" });
  }
}
