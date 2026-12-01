import axios from "axios";

import { auth } from "../config/firebaseConfig";

// Backend base URL (Render). Set VITE_API_URL in Vercel. In local dev leave it empty
// and the Vite dev proxy forwards /api and /data_lake to http://localhost:5000.
export const API_BASE: string = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const api = axios.create({ baseURL: API_BASE, timeout: 300000 });

export const AuthApi = {
  verifyToken: async (idToken: string) => {
    const res = await api.post("/api/auth/verify", { firebaseToken: idToken });
    return res.data as { uid: string; email: string; isNewUser: boolean };
  },
  getUserProfile: async (idToken: string) => {
    const res = await api.get("/api/auth/profile", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    return res.data as any;
  },
};

export async function sendRequest(
  mode: "news" | "query",
  payload: Record<string, any>,
  session_id?: string,
  preferred_language?: string
): Promise<any> {
  let url = mode === "news" ? "/api/news/summarize" : "/api/query/summarize";
  let headers: Record<string, string> = {};
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers["Authorization"] = `Bearer ${idToken}`;
  }
  if (session_id) {
    payload.session_id = session_id;
  }
  if (preferred_language) payload.preferred_language = preferred_language;

  try {
    const response = await api.post(url, payload, { headers });

    // Normalize server response into stable shape expected by frontend
    const data = response.data;

    // If server returned success with summary/analysis
    if (data && data.success) {
      return {
        success: true,
        summary: data.summary || data.text_report || data.final_response || data.text || '',
        analysis: data.analysis || data.data || null,
      };
    }

    // If server returned an object with summary/analysis keys but no success flag
    if (data && (data.summary || data.text_report || data.analysis)) {
      return {
        success: true,
        summary: data.summary || data.text_report || data.final_response || data.text || '',
        analysis: data.analysis || data.data || null,
      };
    }

    // If server returned just a string (summary), wrap it
    if (typeof data === 'string') {
      return { success: true, summary: data, analysis: null };
    }

    // Fallback: return raw data wrapped
    return { success: false, summary: '', analysis: data };

  } catch (error: any) {
    console.error(`API Error:`, error);
    
    // Extract meaningful error message from various error formats
    let errorMessage = "Failed to connect to server";
    
    if (error.response) {
      // Server responded with error status
      errorMessage = error.response.data?.message 
        || error.response.data?.error 
        || error.response.statusText 
        || `Server error: ${error.response.status}`;
    } else if (error.request) {
      // Request made but no response received
      errorMessage = "No response from server. Please check your connection.";
    } else if (error.message) {
      // Error setting up request
      errorMessage = error.message;
    }
    
    throw new Error(errorMessage);
  }
}

export async function followUpChatReq(
  question: string,
  session_id: string,
  preferred_language?: string
): Promise<{ answer: string; session_id: string }> {
  let headers: Record<string, string> = {};
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers["Authorization"] = `Bearer ${idToken}`;
  }
  const payload: Record<string, any> = { question, session_id };
  if (preferred_language) payload.preferred_language = preferred_language;
  
  try {
    const response = await api.post(
      "/api/query/follow-up",
      payload,
      { headers }
    );
    return response.data; // { answer, session_id }
  } catch (error: any) {
    console.error(`Follow-up API Error:`, error);
    const errorMessage = error.response?.data?.message 
      || error.response?.data?.error 
      || error.message 
      || "Failed to get follow-up response";
    throw new Error(errorMessage);
  }
}

export async function followUpNewsReq(
  question: string,
  session_id: string,
  preferred_language?: string
): Promise<{ answer: string; session_id: string }> {
  let headers: Record<string, string> = {};
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers["Authorization"] = `Bearer ${idToken}`;
  }
  const payload: Record<string, any> = { question, session_id };
  if (preferred_language) payload.preferred_language = preferred_language;
  
  try {
    const response = await api.post(
      "/api/news/follow-up",
      payload,
      { headers }
    );
    return response.data; // { answer, session_id }
  } catch (error: any) {
    console.error(`News Follow-up API Error:`, error);
    const errorMessage = error.response?.data?.message 
      || error.response?.data?.error 
      || error.message 
      || "Failed to get news follow-up response";
    throw new Error(errorMessage);
  }
}
