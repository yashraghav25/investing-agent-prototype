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
  payload: Record<string, any>
): Promise<any> {
  const url = mode === "news" ? "/api/news" : "/api/query";
  let headers: Record<string, string> = {};
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers["Authorization"] = `Bearer ${idToken}`;
  }
  try {
    const response = await api.post(url, payload, { headers });
    return response.data;
  } catch (error: any) {
    throw error.response?.data?.message || error.message || "Unknown error";
  }
}
