/* Utility wrapper for Google Cloud Translation (Basic v2 REST API)
   - Uses process.env.GOOGLE_TRANSLATE_API_KEY (leave blank for now)
   - Exposes: detectLanguage(text), translateText(text, targetLang), translateObjectStrings(obj, targetLang)
   Notes: This is a small, dependency-free wrapper using axios which is already a project dependency.
*/
import axios from "axios";

const API_KEY = "AIzaSyCZrpGuitlYsLr6S3G8quGvWqDyR5KpnxQ" || ""; // <-- place your key in .env as GOOGLE_TRANSLATE_API_KEY
const BASE = "https://translation.googleapis.com/language/translate/v2";

const hasKey = () => !!API_KEY;

export const detectLanguage = async (text) => {
  if (!text || typeof text !== "string") return "en";
  if (!hasKey()) {
    console.warn("GOOGLE_TRANSLATE_API_KEY not set - skipping language detection, defaulting to 'en'. Set env var GOOGLE_TRANSLATE_API_KEY to enable translations.");
    return "en";
  }
  try {
    const url = `${BASE}/detect?key=${API_KEY}`;
    const res = await axios.post(url, new URLSearchParams({ q: text }).toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    const detections = res.data.data.detections;
    if (detections && detections.length && detections[0].length) {
      return detections[0][0].language || "en";
    }
    return "en";
  } catch (err) {
    console.error("Language detection failed:", err?.response?.data || err.message || err);
    return "en";
  }
};

export const translateText = async (text, targetLang = "en") => {
  if (!text || typeof text !== "string") return text;
  if (!hasKey()) {
    // No key configured - return original text and log a warning
    console.warn("GOOGLE_TRANSLATE_API_KEY not set - skipping translation. Set env var GOOGLE_TRANSLATE_API_KEY to enable translations.");
    return text;
  }
  try {
    const url = `${BASE}?key=${API_KEY}`;
    const payload = new URLSearchParams();
    payload.append("q", text);
    payload.append("target", targetLang);
    payload.append("format", "text");
    const res = await axios.post(url, payload.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    const translations = res.data.data.translations;
    if (translations && translations.length) return translations[0].translatedText;
    return text;
  } catch (err) {
    console.error("Translation failed:", err?.response?.data || err.message || err);
    return text;
  }
};

// Recursively translate all string leaves in an object/array. Non-string leaves are preserved.
export const translateObjectStrings = async (obj, targetLang = "en") => {
  // Short-circuit missing key
  if (!hasKey()) return obj;

  const isPlainObject = (v) => v && typeof v === "object" && !Array.isArray(v);

  // Collect all strings to translate with their paths, then batch translate where possible.
  const paths = [];
  const values = [];

  const walk = (node, path = []) => {
    if (typeof node === "string") {
      paths.push(path.slice());
      values.push(node);
      return null; // placeholder
    }
    if (Array.isArray(node)) return node.map((n, i) => walk(n, path.concat(i)));
    if (isPlainObject(node)) {
      const out = {};
      for (const k of Object.keys(node)) out[k] = walk(node[k], path.concat(k));
      return out;
    }
    return node; // number, boolean, null, undefined
  };

  // Build a shallow template structure with placeholders
  const template = walk(obj, []);

  // If nothing to translate, return original
  if (!values.length) return obj;

  // Batch translate by sending all values joined with a unique separator to keep ordering
  try {
    // Google Translate supports multiple q params; we'll send them as repeated q entries via URLSearchParams
    const url = `${BASE}?key=${API_KEY}`;
    const payload = new URLSearchParams();
    for (const v of values) payload.append("q", v);
    payload.append("target", targetLang);
    payload.append("format", "text");
    const res = await axios.post(url, payload.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    const translations = res.data.data.translations || [];
    const translatedValues = translations.map((t) => t.translatedText || "");

    // Reconstruct object from template by replacing placeholders in traversal order
    let idx = 0;
    const rebuild = (node) => {
      if (node === null) {
        const val = translatedValues[idx++] || "";
        return val;
      }
      if (Array.isArray(node)) return node.map((n) => rebuild(n));
      if (isPlainObject(node)) {
        const out = {};
        for (const k of Object.keys(node)) out[k] = rebuild(node[k]);
        return out;
      }
      return node;
    };

    const rebuilt = rebuild(template);
    return rebuilt;
    } catch (err) {
    console.error("Batch translation failed:", err?.response?.data || err.message || err);
    return obj;
  }
};

// intermediate export removed; single default export remains at file end

// Translate common response keys (strings) and object-like fields (analysis) key-wise.
export const translateResponseKeys = async (obj, targetLang, keyNames = [
  'answer', 'summary', 'final_response', 'finalResponse', 'final_answer', 'finalAnswer', 'text', 'text_report'
]) => {
  if (!hasKey()) return obj;
  if (!obj || typeof obj !== 'object') return obj;

  // Deep clone to avoid mutating original
  let cloned;
  try {
    cloned = JSON.parse(JSON.stringify(obj));
  } catch (e) {
    // If cloning fails, fallback to shallow copy
    cloned = Object.assign({}, obj);
  }

  const stringPaths = [];
  const objectPaths = []; // paths where the value is an object we should translate fully (e.g., analysis)

  const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

  const walk = (node, path = []) => {
    if (!node || typeof node !== 'object') return;
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (typeof v === 'string' && keyNames.includes(k)) {
        stringPaths.push({ path: path.concat(k), value: v });
      } else if (isPlainObject(v)) {
        // If key name suggests analysis or sector data, translate its string leaves
        const lower = k.toLowerCase();
        if (lower.includes('analysis') || lower.includes('sector') || lower.includes('report')) {
          objectPaths.push({ path: path.concat(k), value: v });
        } else {
          walk(v, path.concat(k));
        }
      } else if (Array.isArray(v)) {
        v.forEach((item, i) => {
          if (typeof item === 'string' && keyNames.includes(k)) {
            stringPaths.push({ path: path.concat(k, i), value: item });
          } else if (typeof item === 'object') {
            walk(item, path.concat(k, i));
          }
        });
      }
    }
  };

  walk(cloned, []);

  // Translate objectPaths first using translateObjectStrings
  for (const op of objectPaths) {
    // traverse to the parent
    let ref = cloned;
    const p = op.path.slice(0, -1);
    for (const seg of p) ref = ref[seg];
    const lastKey = op.path[op.path.length - 1];
    try {
      ref[lastKey] = await translateObjectStrings(op.value, targetLang);
    } catch (err) {
      console.error('translateResponseKeys: failed translating object at', op.path.join('.'), err?.response?.data || err.message || err);
    }
  }

  if (stringPaths.length === 0) return cloned;

  // Batch translate stringPaths values
  try {
    const url = `${BASE}?key=${API_KEY}`;
    const payload = new URLSearchParams();
    for (const sp of stringPaths) payload.append('q', sp.value);
    payload.append('target', targetLang);
    payload.append('format', 'text');
    const res = await axios.post(url, payload.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    const translations = res.data.data.translations || [];
    const translatedValues = translations.map((t) => t.translatedText || '');

    // assign back translated values
    let idx = 0;
    for (const sp of stringPaths) {
      // traverse to parent
      let ref = cloned;
      const p = sp.path.slice(0, -1);
      for (const seg of p) ref = ref[seg];
      const lastKey = sp.path[sp.path.length - 1];
      ref[lastKey] = translatedValues[idx++] || '';
    }
  } catch (err) {
    console.error('translateResponseKeys batch translate failed:', err?.response?.data || err.message || err);
  }

  return cloned;
};

export default {
  detectLanguage,
  translateText,
  translateObjectStrings,
  translateResponseKeys,
};
