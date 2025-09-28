// Calls Python ML API (using axios/fetch)
import axios from "axios";

const PYTHON_API_BASE = process.env.PYTHON_API_BASE || "http://localhost:8000";

export const callPythonAPI = async (endpoint, data) => {
  try {
    const res = await axios.post(`${PYTHON_API_BASE}${endpoint}`, data);
    return res.data;
  } catch (err) {
    console.error("Error calling Python API:", err.message);
    throw new Error("ML service unavailable");
  }
};
