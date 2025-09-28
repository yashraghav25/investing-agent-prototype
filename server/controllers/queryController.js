// Handles query-based questions (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";

export const analyzeQuery = async (req, res) => {
  try {
    const { text } = req.body;
    const result = await callPythonAPI("/analyze/query", { text });
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
