// Handles news-based queries (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";
import translator from "../utils/translator.js";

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

    // Detect language and allow preferred_language override
    const detected = await translator.detectLanguage(text.trim());
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log("news.analyze: detected=", detected, "preferred=", preferred, "target=", targetForResponse);

    // Translate incoming text to English for ML if needed
    let textForML = text.trim();
    if (detected && detected !== "en") {
      textForML = await translator.translateText(text.trim(), "en");
      console.log("Translated news input to English for ML:", textForML);
    }

    const result = await callPythonAPI("/analyze/news", {
      text: textForML,
      openai_api_key: process.env.OPENAI_API_KEY || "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",
      session_id,
    });

    // Normalize result to a consistent shape so client can render sector analysis UI
    if (result && result.success) {
      // Python response sometimes nests payload in `data`.
      const payload = result.data || result;
      const summary = payload.summary || payload.text_report || payload.final_response || payload.text || '';
      const analysis = payload.analysis || payload.sector_analyses || payload;

      if (targetForResponse && targetForResponse !== "en") {
        try {
          const translated = await translator.translateResponseKeys({ summary, analysis }, targetForResponse);
          return res.json({ success: true, summary: translated.summary || summary, analysis: translated.analysis || analysis });
        } catch (err) {
          console.error("news.analyze translateResponseKeys failed:", err?.response?.data || err.message || err);
        }
      }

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

    const detected = await translator.detectLanguage(text.trim());
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log("summarize.news: detected=", detected, "preferred=", preferred, "target=", targetForResponse);

    // Translate to English for ML if necessary
    let textForML = text.trim();
    if (detected && detected !== "en") {
      textForML = await translator.translateText(text.trim(), "en");
    }

    const pythonPayload = {
      text: textForML,
      openai_api_key: process.env.OPENAI_API_KEY || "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",
      session_id,
    };

    console.log(`[SUMMARIZE NEWS] Sending to Python API:`, pythonPayload);

    const result = await callPythonAPI("/summarize/news", pythonPayload);
    if (result && result.success) {
      // If needed, translate fields back
      if (targetForResponse && targetForResponse !== "en") {
        try {
          const translated = await translator.translateResponseKeys({ summary: result.summary, analysis: result.analysis }, targetForResponse);
          return res.json({ success: true, summary: translated.summary || result.summary, analysis: translated.analysis || result.analysis });
        } catch (err) {
          console.error("summarize.news translateResponseKeys failed:", err?.response?.data || err.message || err);
        }
      }
      // Default: return same full structure as query summarize so client can render analysis UI
      return res.json({ success: true, summary: result.summary, analysis: result.analysis });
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

    const detected = await translator.detectLanguage(question);
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log('followUpNews: detected=', detected, 'preferred=', preferred, 'target=', targetForResponse);

    let questionForML = question;
    if (detected && detected !== 'en') questionForML = await translator.translateText(question, 'en');

    const result = await callPythonAPI('/chat/follow-up', {
      question: questionForML,
      session_id,
      openai_api_key: process.env.OPENAI_API_KEY || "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"
    });

    if (result && result.success && result.data && result.data.answer) {
      try {
        const translated = await translator.translateResponseKeys({ answer: result.data.answer }, targetForResponse);
        return res.json({ answer: translated.answer || result.data.answer, session_id: result.data.session_id });
      } catch (err) {
        console.error('followUpNews translateResponseKeys failed:', err?.response?.data || err.message || err);
        return res.json({ answer: result.data.answer, session_id: result.data.session_id });
      }
    } else {
      return res.status(400).json({ error: 'Failed to get follow-up answer for news.' });
    }
  } catch (err) {
    console.error('News follow-up error:', err);
    res.status(500).json({ message: err.message });
  }
};
