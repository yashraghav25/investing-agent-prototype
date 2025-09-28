import axios from "axios";

export async function sendRequest(
  mode: "news" | "query",
  payload: Record<string, any>
): Promise<any> {
  const url = mode === "news" ? "/api/news" : "/api/query";
  try {
    const response = await axios.post(url, payload);
    return response.data;
  } catch (error: any) {
    throw error.response?.data?.message || error.message || "Unknown error";
  }
}
