// components/ResumeForm.jsx
import React from "react";
import { Grid, TextField, Autocomplete, Typography, Box, Popper } from "@mui/material";

// Custom Popper to make dropdown match input width
const InputWidthPopper = (props) => <Popper {...props} style={{ width: props.anchorEl ? props.anchorEl.clientWidth : undefined }} />;

export default function ResumeForm({ formData, setFormData, handleChange, options }) {
  return (
    <Box sx={{ maxWidth: 900, mx: "auto" }}> {/* center the form and give max width */}
      {/* Personal Info Section */}
      <Box mb={3}>
        <Typography variant="h6" gutterBottom>
          Personal Info
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <TextField
              label="Full Name"
              fullWidth
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            />
          </Grid>

          <Grid item xs={12}>
            <TextField
              label="Job Title"
              fullWidth
              value={formData.jobTitle}
              onChange={(e) => setFormData(prev => ({ ...prev, jobTitle: e.target.value }))}
            />
          </Grid>

          <Grid item xs={12}>
            <TextField
              label="Location"
              fullWidth
              value={formData.location}
              onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
            />
          </Grid>

          <Grid item xs={12}>
            <TextField
              label="Email"
              fullWidth
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            />
          </Grid>

          <Grid item xs={12}>
            <TextField
              label="Phone"
              fullWidth
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            />
          </Grid>

          <Grid item xs={12}>
            <TextField
              label="LinkedIn URL"
              fullWidth
              value={formData.linkedin}
              onChange={(e) => setFormData(prev => ({ ...prev, linkedin: e.target.value }))}
            />
          </Grid>
        </Grid>
      </Box>

      {/* Skills & Experience Section */}
      <Box mb={3}>
        <Typography variant="h6" gutterBottom>
          Skills & Experience
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} width={200}>
            <Autocomplete
              multiple
              options={options.summaryOptions}
              value={formData.summary}
              onChange={handleChange("summary")}
              PopperComponent={InputWidthPopper}
              ListboxProps={{ style: { maxHeight: 250 } }}
              renderInput={(params) => (
                <TextField {...params} label="Summary / Highlights" fullWidth sx={{ minHeight: 80 }} />
              )}
            />
          </Grid>

          <Grid item xs={12} width={200}>
            <Autocomplete
              multiple
              options={options.experienceOptions}
              value={formData.experience}
              onChange={handleChange("experience")}
              PopperComponent={InputWidthPopper}
              ListboxProps={{ style: { maxHeight: 250 } }}
              renderInput={(params) => (
                <TextField {...params} label="Experience / Projects" fullWidth sx={{ minHeight: 80 }} />
              )}
            />
          </Grid>

          <Grid item xs={12} width={200}>
            <Autocomplete
              multiple
              options={options.skillsOptions}
              value={formData.skills}
              onChange={handleChange("skills")}
              PopperComponent={InputWidthPopper}
              ListboxProps={{ style: { maxHeight: 250 } }}
              renderInput={(params) => (
                <TextField {...params} label="Skills" fullWidth sx={{ minHeight: 80 }} />
              )}
            />
          </Grid>

          <Grid item xs={12} width={200}>
            <Autocomplete
              multiple
              options={options.certificationsOptions}
              value={formData.certifications}
              onChange={handleChange("certifications")}
              PopperComponent={InputWidthPopper}
              ListboxProps={{ style: { maxHeight: 250 } }}
              renderInput={(params) => (
                <TextField {...params} label="Certifications" fullWidth sx={{ minHeight: 80 }} />
              )}
            />
          </Grid>

          <Grid item xs={12} width={200}>
            <Autocomplete
              options={options.educationOptions}
              value={formData.education}
              onChange={(event, newValue) => setFormData(prev => ({ ...prev, education: newValue || "" }))}
              PopperComponent={InputWidthPopper}
              renderInput={(params) => (
                <TextField {...params} label="Education" fullWidth sx={{ minHeight: 60 }} />
              )}
            />
          </Grid>
        </Grid>
      </Box>
    </Box>
  );
}
