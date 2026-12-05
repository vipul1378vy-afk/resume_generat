import React, { useState } from "react";
import { Box, TextField, Button, CircularProgress, Paper, Typography } from "@mui/material";
import ResumePreview from "./ResumePreview";
import { callOpenAI } from "../utils/api";

export default function ParagraphResume() {
  const [paragraph, setParagraph] = useState("");
  const [generatedData, setGeneratedData] = useState({
    summaryText: "",
    experienceText: [],
    skillsText: [],
  });
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!paragraph.trim()) return;
    setLoading(true);
    const systemMessage = { role: "system", content: "You are a professional resume writer." };
    try {
      // Summary / highlights
      const summaryText = await callOpenAI(
        [systemMessage, { role: "user", content: `Generate a professional resume summary based on: ${paragraph}` }],
        "medium"
      );

      // Experience & skills
      const experienceRaw = await callOpenAI(
        [systemMessage, { role: "user", content: `Generate experience bullet points from: ${paragraph}` }],
        "medium"
      );
      const experienceText = experienceRaw.split("\n").filter(Boolean).map(line => line.replace(/^[-•\s]+/, ""));

      const skillsRaw = await callOpenAI(
        [systemMessage, { role: "user", content: `Generate skills bullet points from: ${paragraph}` }],
        "medium"
      );
      const skillsText = skillsRaw.split("\n").filter(Boolean).map(line => line.replace(/^[-•\s]+/, ""));

      setGeneratedData({ summaryText, experienceText, skillsText });
    } catch (err) {
      console.error(err);
      setGeneratedData({ summaryText: "Error generating.", experienceText: [], skillsText: [] });
    }
    setLoading(false);
  };

  return (
    <Paper sx={{ p: 3, borderRadius: 2 }}>
      <Typography variant="h6" gutterBottom>Paragraph-based Resume</Typography>
      <TextField
        label="Paste your intro / paragraph here"
        multiline
        minRows={6}
        fullWidth
        value={paragraph}
        onChange={(e) => setParagraph(e.target.value)}
        sx={{ mb: 2 }}
      />
      <Button variant="contained" onClick={handleGenerate} disabled={loading}>
        {loading ? <CircularProgress size={24} /> : "Generate Resume"}
      </Button>

      {generatedData.summaryText && (
        <Box sx={{ mt: 3 }}>
          <ResumePreview formData={{}} generatedData={generatedData} />
        </Box>
      )}
    </Paper>
  );
}
