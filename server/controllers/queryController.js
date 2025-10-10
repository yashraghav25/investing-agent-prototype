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

export const followUpChat = async (req, res) => {
  try {
    const { question, session_id } = req.body;
    const result = await callPythonAPI("/chat/follow-up", {
      question,
      session_id,
    });
    if (result && result.success && result.data && result.data.answer) {
      return res.json({
        answer: result.data.answer,
        session_id: result.data.session_id,
      });
    } else {
      return res.status(400).json({ error: "Failed to get follow-up answer." });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
