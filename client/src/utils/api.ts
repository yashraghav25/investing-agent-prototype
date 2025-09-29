import axios from "axios";

import { auth } from "../config/firebaseConfig";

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
    const response = await axios.post(url, payload, { headers });
    return response.data;
  } catch (error: any) {
    throw error.response?.data?.message || error.message || "Unknown error";
  }
}
