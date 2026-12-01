// Handles news-based queries (calls ML endpoint)
import { callPythonAPI } from "../utils/apiCaller.js";
import translator from "../utils/translator.js";
import { isValidSessionId, scopedSessionId } from "../utils/sessionId.js";

export const analyzeNews = async (req, res) => {
  try {
    const { text, session_id } = req.body;
    if (session_id !== undefined && session_id !== null && !isValidSessionId(session_id)) {
      return res.status(400).json({ error: "Invalid session_id" });
    }
    const sid = scopedSessionId(req.user.uid, session_id || undefined);

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0 || text.length > 8000) {
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        
      });
    }


    // Detect language and allow preferred_language override
    const detected = await translator.detectLanguage(text.trim());
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log("news.analyze: detected=", detected, "preferred=", preferred, "target=", targetForResponse);

    // Translate incoming text to English for ML if needed
    let textForML = text.trim();
    if (detected && detected !== "en") {
      textForML = await translator.translateText(text.trim(), "en");
    }

    const result = await callPythonAPI("/analyze/news", {
      text: textForML,
      session_id: sid,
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
    res.status(err.status || 500).json({ error: "Request failed" });
  }
};

export const summarizeNews = async (req, res) => {
  try {
    console.log(`[SUMMARIZE NEWS] Function called at ${new Date().toISOString()}`);
    const { text, session_id } = req.body;
    if (session_id !== undefined && session_id !== null && !isValidSessionId(session_id)) {
      return res.status(400).json({ error: "Invalid session_id" });
    }
    const sid = scopedSessionId(req.user.uid, session_id || undefined);

    // Validate that text is provided and not empty
    if (!text || typeof text !== 'string' || text.trim().length === 0 || text.length > 8000) {
      return res.status(400).json({
        error: "Text field is required and must be a non-empty string",
        
      });
    }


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
      session_id: sid,
    };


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
    res.status(err.status || 500).json({ error: "Request failed" });
  }
};

export const followUpNews = async (req, res) => {
  try {
    const { question, session_id } = req.body;
    if (session_id !== undefined && session_id !== null && !isValidSessionId(session_id)) {
      return res.status(400).json({ error: "Invalid session_id" });
    }
    const sid = scopedSessionId(req.user.uid, session_id || undefined);
    if (!question || typeof question !== 'string' || question.trim().length === 0 || question.length > 4000) {
      return res.status(400).json({ error: 'Question is required for follow-up.' });
    }
    if (!sid) {
      return res.status(400).json({ error: "session_id is required." });
    }

    const detected = await translator.detectLanguage(question);
    const preferred = req.body.preferred_language || "auto";
    const targetForResponse = preferred && preferred !== "auto" ? preferred : detected;
    console.log('followUpNews: detected=', detected, 'preferred=', preferred, 'target=', targetForResponse);

    let questionForML = question;
    if (detected && detected !== 'en') questionForML = await translator.translateText(question, 'en');

    const result = await callPythonAPI('/chat/follow-up', {
      question: questionForML,
      session_id: sid
    });

    if (result && result.success && result.data && result.data.answer) {
      try {
        const translated = await translator.translateResponseKeys({ answer: result.data.answer }, targetForResponse);
        return res.json({ answer: translated.answer || result.data.answer, session_id });
      } catch (err) {
        console.error('followUpNews translateResponseKeys failed:', err?.response?.data || err.message || err);
        return res.json({ answer: result.data.answer, session_id });
      }
    } else {
      return res.status(400).json({ error: 'Failed to get follow-up answer for news.' });
    }
  } catch (err) {
    console.error('News follow-up error:', err);
    res.status(err.status || 500).json({ error: "Request failed" });
  }
};
