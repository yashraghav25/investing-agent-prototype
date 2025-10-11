// Calls Python ML API (using axios/fetch)
import axios from "axios";

const PYTHON_API_BASE = process.env.PYTHON_API_BASE || "http://127.0.0.1:8000";

export const callPythonAPI = async (endpoint, data) => {
  try {
    console.log(`[PYTHON API] Calling: ${PYTHON_API_BASE}${endpoint}`, data);
    const res = await axios.post(`${PYTHON_API_BASE}${endpoint}`, data, {
      headers: { "Content-Type": "application/json" },
    });
    console.log(`[PYTHON API] Response received:`, res.data);
    return res.data;
  } catch (err) {
    console.error("[PYTHON API] Error calling Python API:", err.message);
    console.error("[PYTHON API] Response data:", err.response?.data);
    throw new Error("ML service unavailable");
  }
};
