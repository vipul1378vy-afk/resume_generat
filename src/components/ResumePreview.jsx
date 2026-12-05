import React from "react";
import { Box, Typography, Divider, List, ListItem, ListItemText, Link } from "@mui/material";
import Bullet from "./Bullet";

export default function ResumePreview({ formData = {}, generatedData = {} }) {
  // Fallbacks for all array-type fields
  const experienceList = generatedData.experienceText || [];
  const skillsList = generatedData.skillsText || [];
  const skillsForm = formData.skills || [];
  const certificationsForm = formData.certifications || [];

  if (!generatedData.summaryText) return null;

  return (
    <Box
      id="resume-preview"
      sx={{
        border: "1px solid #ccc",
        borderRadius: 2,
        p: 3,
        background: "radial-gradient(circle at top left, #ffffff, #e0e7ef)",
      }}
    >
      {/* Header */}
      <Box textAlign="center" mb={3}>
        <Typography variant="h4" color="primary" fontWeight={700}>
          {formData.name || "Your Name"}
        </Typography>
        <Typography variant="h6" color="text.secondary">
          {formData.jobTitle || "Job Title"}
        </Typography>
        <Typography variant="body2" mt={1}>
          {formData.location || ""} · {formData.email || ""} · {formData.phone || ""}
        </Typography>
        {formData.linkedin && (
          <Box mt={1}>
            <Link href={formData.linkedin} target="_blank" rel="noopener" color="primary">
              LinkedIn
            </Link>
          </Box>
        )}
      </Box>

      {/* Summary */}
      <Box mb={3}>
        <Typography variant="h5" gutterBottom>
          Professional Summary
        </Typography>
        <Divider sx={{ mb: 1 }} />
        <Typography variant="body2">{generatedData.summaryText}</Typography>
      </Box>

      {/* Experience */}
      {experienceList.length > 0 && (
        <Box mb={3}>
          <Typography variant="h5" gutterBottom>
            Experience
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <List dense>
            {experienceList.map((item, i) => (
              <Bullet key={i} title="" description={item} />
            ))}
          </List>
        </Box>
      )}

      {/* Skills */}
      {skillsForm.length > 0 && (
        <Box mb={3}>
          <Typography variant="h5" gutterBottom>
            Skills
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <List dense>
            {skillsForm.map((skill, i) => (
              <ListItem key={i} sx={{ display: "list-item", pl: 2 }}>
                <ListItemText
                  primary={
                    <>
                      <strong>{skill}:</strong> {skillsList[i] || ""}
                    </>
                  }
                />
              </ListItem>
            ))}
          </List>
        </Box>
      )}

      {/* Certifications */}
      {certificationsForm.length > 0 && (
        <Box mb={3}>
          <Typography variant="h5" gutterBottom>
            Certifications
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <List dense>
            {certificationsForm.map((c, i) => (
              <ListItem key={i} sx={{ display: "list-item", pl: 2 }}>
                <ListItemText primary={`• ${c}`} />
              </ListItem>
            ))}
          </List>
        </Box>
      )}

      {/* Education */}
      {formData.education && (
        <Box mb={3}>
          <Typography variant="h5" gutterBottom>
            Education
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <Typography variant="body2">{formData.education}</Typography>
        </Box>
      )}
    </Box>
  );
}
