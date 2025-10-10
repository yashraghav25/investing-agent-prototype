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

export const summarizeNews = async (req, res) => {
  try {
    const { text, session_id } = req.body;
    const result = await callPythonAPI("/summarise/news", { text, session_id });
    if (result && result.success && typeof result.summary === "string") {
      return res.json({ summary: result.summary });
    } else {
      return res.status(400).json({ error: "Failed to summarize news." });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
