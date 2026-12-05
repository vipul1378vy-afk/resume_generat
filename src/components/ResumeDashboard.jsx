import React, { useEffect, useState } from "react";
import { validateField } from "./ResumeForm";
import SavedResumesView from "./dashboard/SavedResumesView";
import AccountSettingsView from "./dashboard/AccountSettingsView";
import ResumeBuilderView from "./dashboard/ResumeBuilderView";
import CoverLettersView from "./dashboard/CoverLettersView";
import useAccountSettings from "../hooks/useAccountSettings";
import useCoverLetters from "../hooks/useCoverLetters";
import { callOpenAI } from "../utils/api";
import { apiRequest } from "../api/client";
import { cleanResumeLines, cleanResumeText } from "../utils/resumeText";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  summaryOptions,
  experienceOptions,
  skillsOptions,
  certificationsOptions,
} from "./ResumeOptions";

const emptyGeneratedData = () => ({ summaryText: "", experienceText: [], skillsText: [] });
const resumeTitleFor = (formData) => [formData.name, formData.jobTitle].filter(Boolean).join(" — ") || "My resume";

export default function ResumeDashboard({ activeView, setActiveView, user, onUserUpdate }) {
  const [formData, setFormData] = useState({
    name: user.displayName,
    photo: "",
    jobTitle: "",
    location: "",
    email: user.email,
    phone: "",
    linkedin: "",
    summary: [],
    experience: [],
    experienceDetails: "",
    skills: [],
    skillsEducationDetails: "",
    certifications: [],
    education: "",
  });
  const [generatedData, setGeneratedData] = useState(emptyGeneratedData);
  const [template, setTemplate] = useState("classic");
  const [savedResumeId, setSavedResumeId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savedResumes, setSavedResumes] = useState([]);
  const [resumeListError, setResumeListError] = useState("");
  const [selectedResume, setSelectedResume] = useState(null);
  const [openingResumeId, setOpeningResumeId] = useState(null);
  const coverView = useCoverLetters(activeView, formData, user);
  const accountSettings = useAccountSettings(user, onUserUpdate);

  const options = { summaryOptions, experienceOptions, skillsOptions, certificationsOptions };

  useEffect(() => {
    let active = true;
    if (activeView === "saved") {
      apiRequest("/api/resumes")
        .then((data) => { if (active) { setSavedResumes(data.resumes); setResumeListError(""); } })
        .catch((error) => { if (active) setResumeListError(error.message); });
    }
    return () => { active = false; };
  }, [activeView]);

  const handleChangeField = (field) => (event, value) => {
    const nextValue = Array.isArray(value) ? value : value;
    setFormData((previous) => ({ ...previous, [field]: nextValue }));
    setFieldErrors((previous) => ({ ...previous, [field]: validateField(field, nextValue) }));
  };

  const handleGenerate = async (rephrase = false) => {
    const validationErrors = {};
    ["name", "jobTitle", "location", "email", "phone", "summary", "experience", "experienceDetails", "skills", "education", "skillsEducationDetails"].forEach((field) => {
      const message = validateField(field, formData[field] || "");
      if (message) validationErrors[field] = message;
    });
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length) {
      setGenerationError("Fill in the required fields and correct the highlighted details before generating.");
      return;
    }
    setLoading(true);
    setGenerationError("");
    setSaveMessage("");
    const systemMessage = {
      role: "system",
      content: "You are a professional resume writer. Write concise, truthful resume content. Do not invent facts.",
    };
    try {
      const summaryRaw = await callOpenAI([
        systemMessage,
        { role: "user", content: `${rephrase ? `Write a fresh alternative version of this summary, changing the wording while keeping the same facts: ${generatedData.summaryText}. ` : ""}Write a professional summary for ${formData.jobTitle || "this candidate"}. Highlights: ${formData.summary.join(", ")}. Experience details: ${formData.experienceDetails || "None provided."}. Skills and education details: ${formData.skillsEducationDetails || "None provided."}. Use only supplied facts.` },
      ], "medium");
      const summaryText = cleanResumeText(summaryRaw);
      const experienceRaw = await callOpenAI([
        systemMessage,
        { role: "user", content: `${rephrase ? `Write fresh alternative wording for these bullets, keeping their facts: ${generatedData.experienceText.join("; ")}. ` : ""}Write 4-6 concise resume bullet points for a ${formData.jobTitle || "candidate"}. Selected projects and responsibilities: ${formData.experience.join(", ") || "None selected."}. Candidate's detailed notes: ${formData.experienceDetails || "None provided."}. Make the bullets specific to the supplied work. Do not invent metrics, employers, tools, or outcomes.` },
      ], "medium");
      const experienceText = cleanResumeLines(experienceRaw);
      let skillsText = [];
      if (formData.skills.length || formData.skillsEducationDetails.trim()) {
        const skillsRaw = await callOpenAI([
          systemMessage,
          { role: "user", content: `${rephrase ? `Rephrase these descriptions with fresh wording and preserve their meaning: ${generatedData.skillsText.join("; ")}. ` : ""}Write one concise resume description for each skill below, in the same order. Skills: ${formData.skills.join(", ") || "Extract the skills explicitly mentioned in the candidate notes."}. Certifications: ${formData.certifications.join(", ") || "None selected."}. Education: ${formData.education || "None selected."}. Candidate's skills and education notes: ${formData.skillsEducationDetails || "None provided."}. Use only skills and qualifications supported by the supplied details.` },
        ], "medium");
        skillsText = cleanResumeLines(skillsRaw);
      }
      setGeneratedData({ summaryText, experienceText, skillsText });
      setSavedResumeId(null);
    } catch (error) {
      console.error(error);
      setGenerationError(error.status === 401
        ? "Your session expired. Sign in again to generate a resume."
        : error instanceof TypeError
          ? "Can’t reach the resume API. Start it in another terminal with: npm run server"
          : error.message || "Resume generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveResume = async () => {
    setSaveMessage("");
    setSaveError("");
    try {
      const body = JSON.stringify({ title: resumeTitleFor(formData), formData, generatedData, template });
      const result = savedResumeId
        ? await apiRequest(`/api/resumes/${savedResumeId}`, { method: "PUT", body })
        : await apiRequest("/api/resumes", { method: "POST", body });
      setSavedResumeId(result.resume.id);
      setSavedResumes((previous) => [result.resume, ...previous.filter((resume) => resume.id !== result.resume.id)]);
      setSaveMessage("Saved to your private resumes.");
    } catch (error) {
      setSaveError(error.message || "Could not save this resume.");
    }
  };

  const loadResume = async (resumeId) => {
    setOpeningResumeId(resumeId);
    try {
      const { resume } = await apiRequest(`/api/resumes/${resumeId}`);
      setSelectedResume(resume);
    } catch (error) {
      setResumeListError(error.message);
    } finally {
      setOpeningResumeId(null);
    }
  };

  const editSelectedResume = () => {
    if (!selectedResume) return;
    setFormData({ experienceDetails: "", skillsEducationDetails: "", photo: "", ...selectedResume.formData });
    setGeneratedData(selectedResume.generatedData);
    setTemplate(selectedResume.template);
    setSavedResumeId(selectedResume.id);
    setSaveMessage("");
    setSaveError("");
    setGenerationError("");
    setSelectedResume(null);
    setActiveView("builder");
  };

  const deleteResume = async (resumeId) => {
    try {
      await apiRequest(`/api/resumes/${resumeId}`, { method: "DELETE" });
      setSavedResumes((previous) => previous.filter((resume) => resume.id !== resumeId));
      if (savedResumeId === resumeId) setSavedResumeId(null);
    } catch (error) {
      setResumeListError(error.message);
    }
  };

  const handleDownload = async (resume = null) => {
    const input = document.getElementById(resume ? "saved-resume-preview" : "resume-preview");
    if (!input) return;
    const canvas = await html2canvas(input, { scale: 2, backgroundColor: "#ffffff" });
    const imageData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imageHeight = (canvas.height * pageWidth) / canvas.width;
    let remainingHeight = imageHeight;
    let position = 0;
    pdf.addImage(imageData, "PNG", 0, position, pageWidth, imageHeight);
    remainingHeight -= pageHeight;
    while (remainingHeight > 0) {
      position -= pageHeight;
      pdf.addPage();
      pdf.addImage(imageData, "PNG", 0, position, pageWidth, imageHeight);
      remainingHeight -= pageHeight;
    }
    pdf.save(`${resume?.formData?.name || formData.name || "resume"}.pdf`);
  };

  if (activeView === "saved") {
    return <SavedResumesView
      resumes={savedResumes}
      error={resumeListError}
      selectedResume={selectedResume}
      openingResumeId={openingResumeId}
      setActiveView={setActiveView}
      onPreview={loadResume}
      onClosePreview={() => setSelectedResume(null)}
      onDelete={deleteResume}
      onEdit={editSelectedResume}
      onDownload={handleDownload}
    />;
  }

  if (activeView === "cover") {
    return <CoverLettersView {...coverView} />;
  }

  if (activeView === "settings") {
    return <AccountSettingsView {...accountSettings} />;
  }

  return <ResumeBuilderView
    form={{ data: formData, setData: setFormData, errors: fieldErrors, setErrors: setFieldErrors }}
    document={{ generatedData, template, loading, generationError, saveError, saveMessage, savedResumeId }}
    options={options}
    actions={{
      onFieldChange: handleChangeField,
      onGenerate: handleGenerate,
      onSave: handleSaveResume,
      onDownload: handleDownload,
      onTemplateChange: setTemplate,
    }}
  />;
}
