// Handles query-based questions (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";

export const analyzeQuery = async (req, res) => {
  try {
    const { text, session_id } = req.body;

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        received: { text: text, type: typeof text }
      });
    }

    console.log(`Query request received: "${text}" with session_id: ${session_id}`);
    const result = await callPythonAPI("/analyze/query", {
      text: text.trim(),
      session_id,
      openai_api_key: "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"
    });
    res.json(result);
  } catch (err) {
    console.error("Query analysis error:", err);
    res.status(500).json({ message: err.message });
  }
};

export const summarizeQuery = async (req, res) => {
  try {
    const { text, session_id } = req.body;

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        received: { text: text, type: typeof text }
      });
    }

    console.log(`Query summarize request received: "${text}" with session_id: ${session_id}`);
    const result = await callPythonAPI("/summarize/query", {
      text: text.trim(),
      session_id,
      openai_api_key: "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"
    });

    if (result && result.success) {
      // Return the full response structure including analysis data
      return res.json({
        success: result.success,
        summary: result.summary,
        analysis: result.analysis
      });
    } else {
      return res.status(400).json({ error: "Failed to summarize query." });
    }
  } catch (err) {
    console.error("Query summarization error:", err);
    res.status(500).json({ message: err.message });
  }
};

export const followUpChat = async (req, res) => {
  try {
    const { question, session_id } = req.body;
    const result = await callPythonAPI("/chat/follow-up", {
      question,
      session_id,
      openai_api_key: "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"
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
