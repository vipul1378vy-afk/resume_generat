import { apiRequest } from "../api/client";

export const callOpenAI = async (messages, length = "medium", responseFormat = "text") => {
  const data = await apiRequest("/api/generate", {
    method: "POST",
    body: JSON.stringify({ messages, length, responseFormat }),
  });
  return data.text;
};
