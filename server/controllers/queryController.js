// Handles query-based questions (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";
import translator from "../utils/translator.js";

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

    // Auto-detect language of incoming text
    const detected = await translator.detectLanguage(text.trim());
    // Client may send a preferred_language override (e.g., 'hi','mr','gu' or 'auto')
    const preferred = req.body.preferred_language || "auto";
    // Decide which language to use when translating responses back to user
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log("language: detected=", detected, "preferred=", preferred, "targetForResponse=", targetForResponse);

    // If detected language is not English, translate to English before sending to ML
    let textForML = text.trim();
    if (detected && detected !== "en") {
      textForML = await translator.translateText(text.trim(), "en");
      console.log("Translated incoming query to English for ML:", textForML);
    }

    const result = await callPythonAPI("/analyze/query", {
      text: textForML,
      session_id,
      openai_api_key: process.env.OPENAI_API_KEY || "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"
    });

    // If ML returned data, translate key text fields back to user's language (targetForResponse)
    if (targetForResponse && targetForResponse !== "en" && result) {
      try {
        const translated = await translator.translateResponseKeys(result, targetForResponse);
        return res.json(translated);
      } catch (err) {
        console.error("translateResponseKeys failed:", err?.response?.data || err.message || err);
      }
    }

    // Default: return raw ML result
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

    const detected = await translator.detectLanguage(text.trim());
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log("summarize: detected=", detected, "preferred=", preferred, "target=", targetForResponse);
    let textForML = text.trim();
    if (detected && detected !== "en") {
      textForML = await translator.translateText(text.trim(), "en");
    }

    const result = await callPythonAPI("/summarize/query", {
      text: textForML,
      session_id,
      openai_api_key: process.env.OPENAI_API_KEY || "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"
    });

    if (result && result.success) {
      // If needed, translate fields back to detected language
      if (targetForResponse && targetForResponse !== "en") {
        try {
          const translated = await translator.translateResponseKeys({ success: result.success, summary: result.summary, analysis: result.analysis }, targetForResponse);
          return res.json({ success: translated.success || result.success, summary: translated.summary || result.summary, analysis: translated.analysis || result.analysis });
        } catch (err) {
          console.error("translateResponseKeys failed:", err?.response?.data || err.message || err);
        }
      }
      // Default: return as-is
      return res.json({ success: result.success, summary: result.summary, analysis: result.analysis });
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
  // Detect language and translate question to English if needed
  const detected = await translator.detectLanguage(question);
  const preferred = req.body.preferred_language || "auto";
  const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
  console.log("followUpChat: detected=", detected, "preferred=", preferred, "target=", targetForResponse);
  let questionForML = question;
  if (detected && detected !== "en") questionForML = await translator.translateText(question, "en");

    const result = await callPythonAPI("/chat/follow-up", {
      question: questionForML,
      session_id,
      openai_api_key: process.env.OPENAI_API_KEY || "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"
    });

    if (result && result.success && result.data && result.data.answer) {
      try {
        const translated = await translator.translateResponseKeys({ answer: result.data.answer }, targetForResponse);
        return res.json({ answer: translated.answer || result.data.answer, session_id: result.data.session_id });
      } catch (err) {
        console.error("translateResponseKeys failed:", err?.response?.data || err.message || err);
        return res.json({ answer: result.data.answer, session_id: result.data.session_id });
      }
    } else {
      return res.status(400).json({ error: "Failed to get follow-up answer." });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
