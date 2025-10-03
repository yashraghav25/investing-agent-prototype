import { useState, useEffect, createContext, useContext } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
} from "firebase/auth";
import type { User as FirebaseUser } from "firebase/auth";
import { AuthApi } from "../utils/api";
import toast from "react-hot-toast";

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: any | null;
  loading: boolean;
  error: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}
import { auth } from "../config/firebaseConfig";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        if (firebaseUser) {
          const idToken = await firebaseUser.getIdToken();
          const profile = await AuthApi.getUserProfile(idToken);
          setUserProfile(profile);
        } else {
          setUserProfile(null);
        }
      } catch (e) {
        // non-blocking profile fetch errors
        console.error("Failed to fetch user profile", e);
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const clearError = () => setError(null);

  const signInWithEmail = async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await result.user.getIdToken();
      await AuthApi.verifyToken(idToken);
      toast.success("Welcome back!", { id: "auth-email-success" });
    } catch (err: any) {
      // Map common Firebase auth errors to friendly toasts
      if (err?.code === "auth/invalid-credential") {
        toast.error("Invalid email or password. Please try again.", {
          id: "auth-email-invalid-credential",
        });
        setError("Invalid email or password. Please try again.");
      } else if (err?.code === "auth/user-not-found") {
        toast.error("Account not found", {
          id: "auth-email-user-not-found",
        });
        setError("No account found with this email. Please sign up first.");
      } else if (err?.code === "auth/wrong-password") {
        toast.error("Incorrect password", { id: "auth-email-wrong-password" });
        setError("Incorrect password. Please try again.");
      } else if (err?.code === "auth/invalid-email") {
        toast.error("Invalid email", { id: "auth-email-invalid" });
        setError("Please enter a valid email address.");
      } else if (err?.code === "auth/too-many-requests") {
        toast.error("Too many attempts. Try again later.", {
          id: "auth-email-too-many",
        });
        setError("Too many failed attempts. Please try again later.");
      } else {
        toast.error(err?.message || "Failed to sign in", {
          id: "auth-email-generic-error",
        });
        setError(err?.message || "Failed to sign in");
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signUpWithEmail = async (email: string, password: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      const idToken = await result.user.getIdToken();
      await AuthApi.verifyToken(idToken);
      toast.success("Account created successfully!", {
        id: "auth-signup-success",
      });
    } catch (err: any) {
      if (err?.code === "auth/email-already-in-use") {
        toast.error(
          "This email is already registered. Please log in instead.",
          { id: "auth-signup-email-in-use" },
        );
        setError(
          "This email is already registered. Please log in instead.",
        );
      } else if (err?.code === "auth/weak-password") {
        toast.error("Weak password (min 6 characters)", {
          id: "auth-signup-weak-password",
        });
        setError(
          "Password is too weak. Please choose a stronger password (at least 6 characters).",
        );
      } else if (err?.code === "auth/invalid-email") {
        toast.error("Invalid email", { id: "auth-signup-invalid-email" });
        setError("Please enter a valid email address.");
      } else {
        toast.error(err?.message || "Failed to create account", {
          id: "auth-signup-generic-error",
        });
        setError(err?.message || "Failed to create account");
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      await AuthApi.verifyToken(idToken);
      toast.success("Signed in with Google!", { id: "auth-google-success" });
    } catch (err: any) {
      if (err?.code === "auth/popup-closed-by-user") {
        toast.error("Sign-in cancelled", { id: "auth-google-popup-closed" });
        setError("Sign-in was cancelled");
      } else if (err?.code === "auth/account-exists-with-different-credential") {
        toast.error("Account exists with different method", {
          id: "auth-google-account-exists-different",
        });
        setError(
          "An account with this email already exists with a different sign-in method.",
        );
      } else {
        toast.error(err?.message || "Failed to sign in with Google", {
          id: "auth-google-generic-error",
        });
        setError(err?.message || "Failed to sign in with Google");
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      toast.success("Signed out successfully", { id: "auth-logout-success" });
    } catch (err: any) {
      setError("Failed to sign out");
      toast.error("Sign-out failed", { id: "auth-logout-failed" });
      throw err;
    }
  };

  const value: AuthContextType = {
    user,
    userProfile,
    loading,
    error,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    logout,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
