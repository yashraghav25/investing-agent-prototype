// Handles news-based queries (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";

export const analyzeNews = async (req, res) => {
  try {
    const { text, session_id } = req.body;

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        received: { text: text, type: typeof text }
      });
    }

    console.log(`News request received: "${text}" with session_id: ${session_id}`);
    const result = await callPythonAPI("/analyze/news", {
      text: text.trim(),
      openai_api_key: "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",
      session_id,
    });
    // Normalize result to a consistent shape so client can render sector analysis UI
    if (result && result.success) {
      // Python response sometimes nests payload in `data`.
      const payload = result.data || result;
      const summary = payload.summary || payload.text_report || payload.final_response || payload.text || '';
      const analysis = payload.analysis || payload.sector_analyses || payload;
      return res.json({ success: true, summary, analysis });
    }
    return res.json(result);
  } catch (err) {
    console.error("News analysis error:", err);
    res.status(500).json({ message: err.message });
  }
};

export const summarizeNews = async (req, res) => {
  try {
    console.log(`[SUMMARIZE NEWS] Function called at ${new Date().toISOString()}`);
    const { text, session_id } = req.body;

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      console.log(`[SUMMARIZE NEWS] Validation failed - text: ${text}, type: ${typeof text}`);
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        received: { text: text, type: typeof text }
      });
    }

    console.log(`[SUMMARIZE NEWS] Request received: "${text}" with session_id: ${session_id}`);
    console.log(`[SUMMARIZE NEWS] OPENAI_API_KEY exists: ${!!process.env.OPENAI_API_KEY}`);
    console.log(`[SUMMARIZE NEWS] OPENAI_API_KEY length: ${process.env.OPENAI_API_KEY ? process.env.OPENAI_API_KEY.length : 0}`);

    const pythonPayload = {
      text: text.trim(),
      openai_api_key: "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",
      session_id,
    };

    console.log(`[SUMMARIZE NEWS] Sending to Python API:`, pythonPayload);

    const result = await callPythonAPI("/summarize/news", pythonPayload);
    if (result && result.success) {
      // Return same full structure as query summarize so client can render analysis UI
      return res.json({
        success: true,
        summary: result.summary,
        analysis: result.analysis,
      });
    } else {
      return res.status(400).json({ error: "Failed to summarize news." });
    }
  } catch (err) {
    console.error("News summarization error:", err);
    res.status(500).json({ message: err.message });
  }
};

export const followUpNews = async (req, res) => {
  try {
    const { question, session_id } = req.body;
    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question is required for follow-up.' });
    }

    const result = await callPythonAPI('/chat/follow-up', {
      question,
      session_id,
      openai_api_key: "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"
    });

    if (result && result.success && result.data && result.data.answer) {
      return res.json({ answer: result.data.answer, session_id: result.data.session_id });
    } else {
      return res.status(400).json({ error: 'Failed to get follow-up answer for news.' });
    }
  } catch (err) {
    console.error('News follow-up error:', err);
    res.status(500).json({ message: err.message });
  }
};
