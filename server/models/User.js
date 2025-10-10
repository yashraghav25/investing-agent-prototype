// User model
import mongoose from "mongoose";
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: "",
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
    },
    auth_provider: {
      type: String,
      enum: ["google", "password"],
      required: true,
    },
    //logic pending
    isActive: {
      type: Boolean,
      default: true,
    },
    //logic pending
    isAdmin: {
      type: Boolean,
      default: false,
    },
    lastLogin: {
      type: Date,
      default: Date.now,
    },
    session_ids: [
      {
        type: String,
        required: false,
      },
    ],
    //implement plan later
    // plan: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "Plan",
    //   required: false, // Optional: could assign "Free" by default via logic
    // },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
