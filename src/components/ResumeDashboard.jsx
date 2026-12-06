import React, { useEffect, useState } from "react";
import { validateField, validateWorkExperienceEntry } from "./ResumeForm";
import SavedResumesView from "./dashboard/SavedResumesView";
import AccountSettingsView from "./dashboard/AccountSettingsView";
import ResumeBuilderView from "./dashboard/ResumeBuilderView";
import CoverLettersView from "./dashboard/CoverLettersView";
import useAccountSettings from "../hooks/useAccountSettings";
import useCoverLetters from "../hooks/useCoverLetters";
import { callOpenAI } from "../utils/api";
import { apiRequest } from "../api/client";
import { cleanResumeLines, conciseResumeSummary } from "../utils/resumeText";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  summaryOptions,
  experienceOptions,
  skillsOptions,
  certificationsOptions,
} from "./ResumeOptions";

const emptyGeneratedData = () => ({ summaryText: "", experienceText: [], experienceEntries: [], skillsText: [] });

function createBlankFormData(user) {
  return {
    name: user.displayName, photo: "", jobTitle: "", location: "", email: user.email, phone: "", linkedin: "",
    summary: [], experience: [], experienceDetails: "", workExperience: [], skills: [], skillsEducationDetails: "",
    certifications: [], education: "", cgpa: "",
  };
}
const resumeTitleFor = (formData) => [formData.name, formData.jobTitle].filter(Boolean).join(" — ") || "My resume";

function parseExperienceResponse(value) {
  const response = String(value || "").trim();
  const unfenced = response.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  const json = start >= 0 && end > start ? unfenced.slice(start, end + 1) : unfenced;
  return JSON.parse(json);
}

export default function ResumeDashboard({ activeView, setActiveView, user, onUserUpdate }) {
  const [formData, setFormData] = useState(() => createBlankFormData(user));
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
    ["name", "jobTitle", "location", "email", "phone", "summary", "experience", "skills", "education", "skillsEducationDetails"].forEach((field) => {
      const message = validateField(field, formData[field] || "");
      if (message) validationErrors[field] = message;
    });
    const positionErrors = (formData.workExperience || []).map(validateWorkExperienceEntry);
    if (positionErrors.some((errors) => Object.values(errors).some(Boolean))) validationErrors.workExperience = positionErrors;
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
      const workExperience = (formData.workExperience || []).filter((entry) => entry.role?.trim() || entry.company?.trim());
      const summaryRaw = await callOpenAI([
        systemMessage,
        { role: "user", content: `${rephrase ? `Write a fresh alternative version of this summary, changing the wording while keeping the same facts: ${generatedData.summaryText}. ` : ""}Write a professional About me summary for ${formData.jobTitle || "this candidate"} in exactly 2 concise sentences and no more than 45 words. Select only the most relevant strengths and impact. Synthesize details instead of listing every highlight, skill, or project. Do not repeat section headings or add claims not supported by the information. Highlights: ${formData.summary.join(", ")}. Experience details: ${workExperience.length ? workExperience.map((entry) => `${entry.role} at ${entry.company}: ${entry.details}`).join("; ") : formData.experienceDetails || "None provided."}. Skills and education details: ${formData.skillsEducationDetails || "None provided."}. Use only supplied facts.` },
      ], "medium");
      const summaryText = conciseResumeSummary(summaryRaw, 45);
      let experienceEntries = [];
      let experienceText = [];
      if (workExperience.length) {
        const previousEntries = (generatedData.experienceEntries || []).map((entry) => `${entry.role} at ${entry.company}: ${(entry.bullets || []).join("; ")}`).join("\n").slice(0, 2500);
        const experienceRaw = await callOpenAI([
          systemMessage,
          { role: "user", content: `${rephrase ? `Rephrase these existing bullets while preserving their facts: ${previousEntries}. ` : ""}Return a JSON object with an "experienceEntries" array. Create exactly one item for each position below, in the same order. Each item must have a "bullets" array with 2 or 3 concise resume bullets. The app will use the candidate-provided role, company, and dates as the headings, so do not add or guess those values. Use the simple-language details for that specific position and selected projects only when they clearly apply. Do not invent metrics, tools, employers, or outcomes. Positions and the candidate's own notes: ${JSON.stringify(workExperience.map(({ role, company, startDate, endDate, isCurrent, details }) => ({ role, company, startDate, endDate: isCurrent ? "Present" : endDate, isCurrent: Boolean(isCurrent), details })))}` },
        ], "long", "json_object");
        const parsed = parseExperienceResponse(experienceRaw);
        if (!Array.isArray(parsed.experienceEntries) || parsed.experienceEntries.length !== workExperience.length) {
          throw new Error("Could not format the experience details. Please try generating again.");
        }
        experienceEntries = workExperience.map((entry, index) => ({
          role: entry.role.trim(),
          company: entry.company.trim(),
          startDate: entry.startDate || "",
          endDate: entry.isCurrent ? "Present" : (entry.endDate || ""),
          bullets: cleanResumeLines(Array.isArray(parsed.experienceEntries[index]?.bullets) ? parsed.experienceEntries[index].bullets.join("\n") : ""),
        }));
        experienceText = experienceEntries.flatMap((entry) => entry.bullets);
      } else {
        const experienceRaw = await callOpenAI([
          systemMessage,
          { role: "user", content: `${rephrase ? `Write fresh alternative wording for these bullets, keeping their facts: ${generatedData.experienceText.join("; ")}. ` : ""}Write 4-6 concise resume bullet points for a ${formData.jobTitle || "candidate"}. Selected projects and responsibilities: ${formData.experience.join(", ") || "None selected."}. Candidate's detailed notes: ${formData.experienceDetails || "None provided."}. Make the bullets specific to the supplied work. Do not invent metrics, employers, tools, or outcomes.` },
        ], "medium");
        experienceText = cleanResumeLines(experienceRaw);
      }
      let skillsText = [];
      if (formData.skills.length <= 3 && (formData.skills.length || formData.skillsEducationDetails.trim())) {
        const skillsRaw = await callOpenAI([
          systemMessage,
          { role: "user", content: `${rephrase ? `Rephrase these descriptions with fresh wording and preserve their meaning: ${generatedData.skillsText.join("; ")}. ` : ""}Write one concise resume description for each skill below, in the same order. Skills: ${formData.skills.join(", ") || "Extract the skills explicitly mentioned in the candidate notes."}. Certifications: ${formData.certifications.join(", ") || "None selected."}. Education: ${formData.education || "None selected."}. Candidate's skills and education notes: ${formData.skillsEducationDetails || "None provided."}. Use only skills and qualifications supported by the supplied details.` },
        ], "medium");
        skillsText = cleanResumeLines(skillsRaw);
      }
      setGeneratedData({ summaryText, experienceText, experienceEntries, skillsText });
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

  const handleSaveResume = async (saveOptions) => {
    const saveAsNew = saveOptions?.asNew === true;
    setSaveMessage("");
    setSaveError("");
    try {
      const positions = (formData.workExperience || []).filter((entry) => entry.role?.trim() || entry.company?.trim());
      const savedGeneratedData = {
        ...generatedData,
        experienceEntries: positions.length
          ? positions.map((entry, index) => ({
            role: entry.role?.trim() || "",
            company: entry.company?.trim() || "",
            startDate: entry.startDate || "",
            endDate: entry.isCurrent ? "Present" : (entry.endDate || ""),
            bullets: generatedData.experienceEntries?.[index]?.bullets || [],
          }))
          : (generatedData.experienceEntries || []),
      };
      const baseTitle = resumeTitleFor(formData);
      const copyTitle = saveAsNew
        ? `${baseTitle} — Copy${savedResumes.filter((resume) => resume.title.startsWith(`${baseTitle} — Copy`)).length ? ` ${savedResumes.filter((resume) => resume.title.startsWith(`${baseTitle} — Copy`)).length + 1}` : ""}`
        : baseTitle;
      const body = JSON.stringify({ title: copyTitle, formData, generatedData: savedGeneratedData, template });
      const result = savedResumeId && !saveAsNew
        ? await apiRequest(`/api/resumes/${savedResumeId}`, { method: "PUT", body })
        : await apiRequest("/api/resumes", { method: "POST", body });
      setSavedResumeId(result.resume.id);
      setSavedResumes((previous) => [result.resume, ...previous.filter((resume) => resume.id !== result.resume.id)]);
      setSaveMessage(saveAsNew ? "A separate copy was saved to your resumes." : "Saved to your private resumes.");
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

  const startNewResume = () => {
    setFormData(createBlankFormData(user));
    setGeneratedData(emptyGeneratedData());
    setTemplate("classic");
    setSavedResumeId(null);
    setFieldErrors({});
    setGenerationError("");
    setSaveMessage("");
    setSaveError("");
    setSelectedResume(null);
    setActiveView("builder");
  };

  const handleDownload = async (resume = null) => {
    const input = document.getElementById(resume ? "saved-resume-preview" : "resume-preview");
    if (!input) return;
    const inputRect = input.getBoundingClientRect();
    const pdfLinks = [...input.querySelectorAll("a[href]")].map((anchor) => {
      const rect = anchor.getBoundingClientRect();
      return {
        url: anchor.href,
        x: rect.left - inputRect.left,
        y: rect.top - inputRect.top,
        width: rect.width,
        height: rect.height,
      };
    });
    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const a4MinimumHeight = inputRect.width * (pageHeight / pageWidth);
    const canvas = await html2canvas(input, {
      scale: 2,
      backgroundColor: "#ffffff",
      onclone: (clonedDocument) => {
        const clonedResume = clonedDocument.getElementById(input.id);
        if (clonedResume) {
          clonedResume.style.minHeight = `${a4MinimumHeight}px`;
          clonedResume.style.boxSizing = "border-box";
          if (clonedResume.classList.contains("template-green-sidebar")) {
            clonedResume.style.backgroundImage = "linear-gradient(to right, #214c32 0 31%, #ffffff 31% 100%)";
          }
        }
      },
    });
    const imageData = canvas.toDataURL("image/png");
    const imageHeight = (canvas.height * pageWidth) / canvas.width;
    // Avoid creating a nearly blank extra page from canvas rounding (often a
    // fraction of a millimeter over the A4 boundary).
    const fitScale = imageHeight > pageHeight && imageHeight <= pageHeight + 1
      ? pageHeight / imageHeight
      : 1;
    const renderedWidth = pageWidth * fitScale;
    const renderedHeight = imageHeight * fitScale;
    const horizontalOffset = (pageWidth - renderedWidth) / 2;
    let remainingHeight = renderedHeight;
    let position = 0;
    pdf.addImage(imageData, "PNG", horizontalOffset, position, renderedWidth, renderedHeight);
    remainingHeight -= pageHeight;
    while (remainingHeight > 0) {
      position -= pageHeight;
      pdf.addPage();
      pdf.addImage(imageData, "PNG", horizontalOffset, position, renderedWidth, renderedHeight);
      remainingHeight -= pageHeight;
    }
    const pointsPerCssPixel = (pageWidth / inputRect.width) * fitScale;
    for (const link of pdfLinks) {
      let linkTop = link.y * pointsPerCssPixel;
      const linkBottom = (link.y + link.height) * pointsPerCssPixel;
      while (linkTop < linkBottom) {
        const pageIndex = Math.floor(linkTop / pageHeight);
        const pageBottom = Math.min(linkBottom, (pageIndex + 1) * pageHeight);
        pdf.setPage(pageIndex + 1);
        pdf.link(
          horizontalOffset + link.x * pointsPerCssPixel,
          linkTop - pageIndex * pageHeight,
          link.width * pointsPerCssPixel,
          pageBottom - linkTop,
          { url: link.url },
        );
        linkTop = pageBottom;
      }
    }
    pdf.save(`${resume?.formData?.name || formData.name || "resume"}.pdf`);
  };

  if (activeView === "saved") {
    return <SavedResumesView
      resumes={savedResumes}
      error={resumeListError}
      selectedResume={selectedResume}
      openingResumeId={openingResumeId}
      onNewResume={startNewResume}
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
