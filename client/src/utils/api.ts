import axios from "axios";

import { auth } from "../config/firebaseConfig";

const api = axios.create({ baseURL: "/" });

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
  session_id?: string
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

  console.log(`API Request: ${url}`, {payload});

  try {
    const response = await api.post(url, payload, { headers });
    console.log(`API Response:`, response.data);

    // For query mode, return the full response structure
    if (mode === "query" && response.data.success) {
      return response.data;
    }

    // For news mode or fallback, return summary
    if (response.data.summary) return response.data.summary;
    return response.data;
  } catch (error: any) {
    console.error(`API Error:`, error);
    throw error.response?.data?.message || error.message || "Unknown error";
  }
}

export async function followUpChatReq(
  question: string,
  session_id: string
): Promise<{ answer: string; session_id: string }> {
  let headers: Record<string, string> = {};
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers["Authorization"] = `Bearer ${idToken}`;
  }
  const response = await api.post(
    "/api/query/follow-up",
    { question, session_id },
    { headers }
  );
  return response.data; // { answer, session_id }
}
