import React, { useState } from "react";
import {
  Box,
  Tabs,
  Tab,
  Paper,
  Typography,
  Button,
  CircularProgress,
} from "@mui/material";
import ResumeForm from "./ResumeForm";
import ResumePreview from "./ResumePreview";
import { callOpenAI } from "../utils/api";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  summaryOptions,
  experienceOptions,
  skillsOptions,
  certificationsOptions,
  educationOptions,
} from "./ResumeOptions";
// import ParagraphResume from "./ParagraphResume";

export default function ResumeTabs() {
  const [tabIndex, setTabIndex] = useState(0);

  const [formData, setFormData] = useState({
    name: "",
    jobTitle: "",
    location: "",
    email: "",
    phone: "",
    linkedin: "",
    summary: [],
    experience: [],
    skills: [],
    certifications: [],
    education: "",
  });

  const [generatedData, setGeneratedData] = useState({
    summaryText: "",
    experienceText: [],
    skillsText: [],
  });

  const [loading, setLoading] = useState(false);

  const options = {
    summaryOptions,
    experienceOptions,
    skillsOptions,
    certificationsOptions,
    educationOptions,
  };

  const handleChangeField = (field) => (event, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: Array.isArray(value) ? value : value,
    }));
  };

  const handleGenerate = async () => {
    setLoading(true);
    const systemMessage = {
      role: "system",
      content: "You are a professional resume writer.",
    };
    try {
      const summaryText = await callOpenAI(
        [
          systemMessage,
          {
            role: "user",
            content: `Generate a professional summary for ${
              formData.jobTitle
            } using: ${formData.summary.join(", ")}`,
          },
        ],
        "medium"
      );

      const experienceRaw = await callOpenAI(
        [
          systemMessage,
          {
            role: "user",
            content: `Generate 5-8 bullet points for ${
              formData.jobTitle
            } using: ${formData.experience.join(", ")}`,
          },
        ],
        "medium"
      );
      const experienceText = experienceRaw
        .split("\n")
        .filter((line) => line.trim())
        .map((line) => line.replace(/^[-•\s]+/, ""));

      let skillsText = [];
      if (formData.skills.length) {
        const skillsRaw = await callOpenAI(
          [
            systemMessage,
            {
              role: "user",
              content: `Generate bullet points for skills: ${formData.skills.join(
                ", "
              )}`,
            },
          ],
          "medium"
        );
        skillsText = skillsRaw
          .split("\n")
          .map((line) => line.replace(/^[-•\s]+/, "").trim())
          .filter(Boolean);
      }

      setGeneratedData({ summaryText, experienceText, skillsText });
      setTabIndex(1); // Automatically switch to Generated Resume tab
    } catch (err) {
      console.error(err);
      setGeneratedData({
        summaryText: "Error generating.",
        experienceText: [],
        skillsText: [],
      });
    }
    setLoading(false);
  };

  const handleDownload = async () => {
    const input = document.getElementById("resume-preview");
    const canvas = await html2canvas(input, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgProps = pdf.getImageProperties(imgData);
    const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;

    if (imgHeight < pdfHeight) {
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, imgHeight);
    } else {
      let heightLeft = imgHeight;
      let position = 0;
      while (heightLeft > 0) {
        pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;
        position -= pdfHeight;
        if (heightLeft > 0) pdf.addPage();
      }
    }

    pdf.save(`${formData.name || "resume"}.pdf`);
  };

  return (
    <Box>
      {/* Tabs */}
      <Tabs
        value={tabIndex}
        onChange={(e, val) => setTabIndex(val)}
        sx={{ mb: 2 }}
      >
        <Tab label="Fill Form" />
        <Tab label="Generated Resume" />
        {/* <Tab label="Paragraph Input" /> */}
      </Tabs>

      {/* Tab Panels */}
      {tabIndex === 0 && (
        <Paper sx={{ p: 3, borderRadius: 2 }} elevation={3}>
          <ResumeForm
            formData={formData}
            setFormData={setFormData}
            handleChange={handleChangeField}
            options={options}
          />
          <Box sx={{ mt: 2 }}>
            <Button
              variant="contained"
              onClick={handleGenerate}
              disabled={loading}
            >
              {loading ? <CircularProgress size={24} /> : "Generate AI Resume"}
            </Button>
          </Box>
        </Paper>
      )}

      {tabIndex === 1 && (
        <Paper sx={{ p: 3, borderRadius: 2 }} elevation={3}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Generated Resume
          </Typography>
          <ResumePreview formData={formData} generatedData={generatedData} />
          <Box sx={{ mt: 2 }}>
            <Button
              variant="outlined"
              onClick={handleDownload}
              disabled={!generatedData.summaryText}
            >
              Download PDF
            </Button>
          </Box>
        </Paper>
      )}

      {/* {tabIndex === 2 && <ParagraphResume />} */}
    </Box>
  );
}
