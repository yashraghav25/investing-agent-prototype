import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import GoogleButton from "../components/GoogleButton";
import Spinner from "../components/Spinner";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

const AuthPage: React.FC = () => {
  const {
    signInWithEmail,
    signUpWithEmail,
    error,
    clearError,
    loading,
    signInWithGoogle,
  } = useAuth();
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError("");
    clearError();

    if (!email || !password) {
      setLocalError("Email and password are required.");
      toast.error("Email and password are required.");
      return;
    }

    try {
      if (isSignup) {
        await signUpWithEmail(email, password);
        toast.success("Account created successfully!");
      } else {
        await signInWithEmail(email, password);
        toast.success("Signed in successfully!");
      }
      navigate("/");
    } catch (err: any) {
      const message = err.message || "Authentication failed";
      setLocalError(message);
      toast.error(message);
    }
  };

  const handleGoogle = async () => {
    clearError();
    setLocalError("");
    try {
      await signInWithGoogle();
      toast.success("Signed in with Google!");
      navigate("/");
    } catch (err: any) {
      const message = err.message || "Google sign-in failed";
      setLocalError(message);
      toast.error(message);
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-200 via-gray-400 to-gray-700">
      <div className="max-w-md w-full p-8 bg-white rounded-xl shadow-lg flex flex-col items-center">
        <h2 className="text-3xl font-bold mb-6 text-gray-900">
          {isSignup ? "Sign Up" : "Sign In"}
        </h2>

        <form onSubmit={handleSubmit} className="w-full space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full p-3 border rounded text-lg"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full p-3 border rounded text-lg"
          />
          <button
            type="submit"
            className="w-full bg-gray-800 hover:bg-gray-900 text-white py-3 rounded font-semibold text-lg flex items-center justify-center hover:cursor-pointer"
            disabled={loading}
          >
            {loading ? <Spinner size={22} /> : isSignup ? "Sign Up" : "Sign In"}
          </button>
        </form>

        <div className="w-full mt-4">
          <GoogleButton
            onClick={handleGoogle}
            text={
              loading
                ? ""
                : isSignup
                ? "Sign up with Google"
                : "Sign in with Google"
            }
            disabled={loading}
            icon={loading ? <Spinner size={22} /> : undefined}
          />
        </div>

        <button
          className="mt-4 text-gray-800 underline"
          onClick={() => {
            setIsSignup(!isSignup);
            clearError();
            setLocalError("");
          }}
        >
          {isSignup
            ? "Already have an account? Sign In"
            : "Don't have an account? Sign Up"}
        </button>

        {(error || localError) && (
          <p className="mt-2 text-red-600">{error || localError}</p>
        )}
      </div>
    </div>
  );
};

export default AuthPage;
