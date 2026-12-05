// components/ResumeActions.jsx
import React from "react";
import { Box, Button, CircularProgress } from "@mui/material";

export default function ResumeActions({ loading, onGenerate, onDownload, canDownload }) {
  return (
    <Box sx={{ display: "flex", gap: 2, mb: 4 }}>
      <Button variant="contained" onClick={onGenerate} disabled={loading}>
        {loading ? <CircularProgress size={24} /> : "Generate AI Resume"}
      </Button>
      <Button variant="outlined" onClick={onDownload} disabled={!canDownload}>
        Download PDF
      </Button>
    </Box>
  );
}
