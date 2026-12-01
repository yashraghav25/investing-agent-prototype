// Calls the Python ML service (server-to-server, authenticated with a shared secret).
import axios from "axios";
import config from "../config/env.js";

export const callPythonAPI = async (endpoint, data) => {
  try {
    const res = await axios.post(`${config.mlApiBase}${endpoint}`, data, {
      headers: {
        "Content-Type": "application/json",
        ...(config.mlServiceToken ? { "X-ML-Service-Token": config.mlServiceToken } : {}),
      },
      timeout: 300000, // long-running ML operations
    });
    return res.data;
  } catch (err) {
    // Log details server-side only; do not include request data (may contain user text).
    console.error("[ML API] call failed:", endpoint, err.code, err.response?.status);
    const error = new Error("ML service error");
    error.status = err.code === "ECONNABORTED" || err.code === "ETIMEDOUT" ? 504 : 502;
    throw error;
  }
};
