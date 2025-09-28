// Handles news-based queries (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";

export const analyzeNews = async (req, res) => {
  try {
    const { text } = req.body;
    const result = await callPythonAPI("/analyze/news", { text });
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
