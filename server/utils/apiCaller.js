// Calls Python ML API (using axios/fetch)
import axios from "axios";

const PYTHON_API_BASE = process.env.PYTHON_API_BASE || "http://127.0.0.1:8000";

export const callPythonAPI = async (endpoint, data) => {
  try {
    console.log(`[PYTHON API] Calling: ${PYTHON_API_BASE}${endpoint}`, data);
    const res = await axios.post(`${PYTHON_API_BASE}${endpoint}`, data, {
      headers: { "Content-Type": "application/json" },
      timeout: 300000, // 5 minutes timeout for long-running ML operations
    });
    console.log(`[PYTHON API] Response received:`, res.data);
    return res.data;
  } catch (err) {
    console.error("[PYTHON API] Error calling Python API:");
    console.error("[PYTHON API] Error message:", err.message);
    console.error("[PYTHON API] Error code:", err.code);
    console.error("[PYTHON API] Response status:", err.response?.status);
    console.error("[PYTHON API] Response data:", err.response?.data);
    
    // Construct a detailed error message
    let errorMessage = "ML service error";
    
    if (err.code === 'ECONNREFUSED') {
      errorMessage = `Cannot connect to ML service at ${PYTHON_API_BASE}. Please check if PYTHON_API_BASE environment variable is set correctly.`;
    } else if (err.code === 'ETIMEDOUT' || err.code === 'ECONNABORTED') {
      errorMessage = "ML service request timed out. The analysis is taking longer than expected.";
    } else if (err.response) {
      // Server responded with error status
      errorMessage = err.response.data?.message || err.response.data?.error || `ML service returned error: ${err.response.status}`;
    } else if (err.request) {
      // Request made but no response
      errorMessage = `No response from ML service at ${PYTHON_API_BASE}. Please verify the service is running.`;
    } else {
      // Something else happened
      errorMessage = err.message || "Unknown error occurred while calling ML service";
    }
    
    const error = new Error(errorMessage);
    error.originalError = err;
    throw error;
  }
};
