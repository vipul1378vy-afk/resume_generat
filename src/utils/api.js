import { apiRequest } from "../api/client";

export const callOpenAI = async (messages, length = "medium") => {
  const data = await apiRequest("/api/generate", {
    method: "POST",
    body: JSON.stringify({ messages, length }),
  });
  return data.text;
};
