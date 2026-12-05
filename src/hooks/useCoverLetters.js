import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { callOpenAI } from "../utils/api";

export default function useCoverLetters(activeView, formData, user) {
  const [letters, setLetters] = useState([]);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [context, setContext] = useState("");
  const [text, setText] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (activeView !== "cover") return undefined;
    let active = true;
    apiRequest("/api/cover-letters")
      .then((data) => { if (active) setLetters(data.coverLetters); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [activeView]);

  const generate = async () => {
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const result = await callOpenAI([
        { role: "system", content: "Write a clear, warm, professional cover letter using only the candidate details supplied. Do not fabricate employers, achievements, metrics, or personal history. Return plain text with paragraphs." },
        { role: "user", content: `Candidate: ${formData.name || user.displayName}. Current target role: ${formData.jobTitle || role}. Skills: ${formData.skills.join(", ")}. Experience/projects: ${formData.experience.join(", ")}. Highlights: ${formData.summary.join(", ")}. Applying to: ${company || "the hiring company"}. Role: ${role || formData.jobTitle || "the advertised position"}. Job description / extra context: ${context}.` },
      ], "long");
      setText(result);
      setActiveId(null);
    } catch (requestError) {
      setError(requestError.message || "Could not write the cover letter.");
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    setError("");
    setMessage("");
    try {
      const body = JSON.stringify({
        title: `${role || formData.jobTitle || "Application"}${company ? ` at ${company}` : ""}`,
        company,
        body: text,
      });
      const result = activeId
        ? await apiRequest(`/api/cover-letters/${activeId}`, { method: "PUT", body })
        : await apiRequest("/api/cover-letters", { method: "POST", body });
      setActiveId(result.coverLetter.id);
      setLetters((previous) => [result.coverLetter, ...previous.filter((letter) => letter.id !== result.coverLetter.id)]);
      setMessage("Saved to your private cover letters.");
    } catch (requestError) {
      setError(requestError.message || "Could not save the cover letter.");
    }
  };

  const load = (letter) => {
    setActiveId(letter.id);
    setCompany(letter.company);
    setText(letter.body);
    setMessage("");
  };

  const remove = async (letterId) => {
    try {
      await apiRequest(`/api/cover-letters/${letterId}`, { method: "DELETE" });
      setLetters((previous) => previous.filter((letter) => letter.id !== letterId));
      if (activeId === letterId) setActiveId(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return {
    cover: { company, role, context, text },
    letters,
    loading,
    error,
    message,
    activeId,
    actions: {
      onCompanyChange: (event) => setCompany(event.target.value),
      onRoleChange: (event) => setRole(event.target.value),
      onContextChange: (event) => setContext(event.target.value),
      onTextChange: (event) => setText(event.target.value),
      onGenerate: generate,
      onSave: save,
      onLoad: load,
      onDelete: remove,
    },
  };
}
