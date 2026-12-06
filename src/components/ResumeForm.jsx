import React, { useState } from "react";
import { Autocomplete, Box, Checkbox, FormControlLabel, Popper, TextField, Typography } from "@mui/material";
import Grid from "@mui/material/GridLegacy";

const InputWidthPopper = (props) => (
  <Popper {...props} style={{ width: props.anchorEl?.clientWidth }} />
);

export function validateField(field, value) {
  if (field === "photo") return "";
  if (["summary", "experience", "skills", "certifications"].includes(field)) {
    if (field === "certifications") return "";
    return Array.isArray(value) && value.length ? "" : "Add at least one item.";
  }
  const text = typeof value === "string" ? value.trim() : "";
  if (field === "name") return text.length >= 2 ? "" : "Enter your full name.";
  if (field === "jobTitle") return text.length >= 2 ? "" : "Enter the job title you’re targeting.";
  if (field === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) ? "" : "Enter a valid email address.";
  if (field === "phone") {
    if (!text) return "Enter your phone number.";
    return /^\d{10}$/.test(text) ? "" : "Enter a 10-digit phone number.";
  }
  if (field === "linkedin") {
    if (!text) return "";
    return /^(https?:\/\/)?(www\.)?linkedin\.com\/in\/[A-Za-z0-9][A-Za-z0-9_%.-]*\/?$/i.test(text) ? "" : "Enter a LinkedIn profile URL, such as linkedin.com/in/your-name.";
  }
  if (["location", "skillsEducationDetails", "education"].includes(field)) return text ? "" : "This field is required.";
  return "";
}

export function validateWorkExperienceEntry(entry) {
  return {
    role: entry.role?.trim() ? "" : "Add this position's job title.",
    company: entry.company?.trim() ? "" : "Add the company name.",
    startDate: entry.startDate ? "" : "Choose when you started.",
    endDate: entry.isCurrent || entry.endDate ? "" : "Add an end date or mark this as your current role.",
    details: entry.details?.trim().length >= 20 ? "" : "Add a few sentences about your work in this role.",
  };
}

function FieldSection({ number, title, helper, children }) {
  return (
    <section className="form-section">
      <div className="form-section-heading">
        <span className="form-section-number">{number}</span>
        <div><Typography component="h3">{title}</Typography><p>{helper}</p></div>
      </div>
      {children}
    </section>
  );
}

function makeSquareJpeg(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("That file could not be opened as an image."));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const side = 320;
        canvas.width = side;
        canvas.height = side;
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("Your browser couldn’t prepare that image."));
        const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
        const cropX = (image.naturalWidth - cropSize) / 2;
        const cropY = (image.naturalHeight - cropSize) / 2;
        context.drawImage(image, cropX, cropY, cropSize, cropSize, 0, 0, side, side);
        let quality = 0.84;
        let jpeg = canvas.toDataURL("image/jpeg", quality);
        while (jpeg.length > 120 * 1024 && quality > 0.54) {
          quality -= 0.1;
          jpeg = canvas.toDataURL("image/jpeg", quality);
        }
        if (jpeg.length > 130 * 1024) return reject(new Error("That image is too detailed to store. Try a smaller photo."));
        resolve(jpeg);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ResumeForm({ formData, setFormData, setFieldErrors, handleChange, options, fieldErrors = {} }) {
  const [photoError, setPhotoError] = useState("");
  const [autocompleteInputs, setAutocompleteInputs] = useState({});
  const updateField = (field) => (event) => {
    const value = event.target.value;
    setFormData((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: validateField(field, value) }));
  };
  const updatePhone = (event) => {
    const rawValue = event.target.value;
    const digitsOnly = rawValue.replace(/\D/g, "");
    const digits = /^\s*\+91/.test(rawValue)
      ? digitsOnly.slice(2)
      : digitsOnly.slice(0, 10);
    setFormData((previous) => ({ ...previous, phone: digits }));
    setFieldErrors((previous) => ({ ...previous, phone: validateField("phone", digits) }));
  };
  const updateWorkExperience = (index, field, value) => {
    const updatedEntry = { ...(workExperience[index] || {}), [field]: value };
    setFormData((previous) => ({
      ...previous,
      workExperience: (previous.workExperience || []).map((entry, entryIndex) => entryIndex === index ? updatedEntry : entry),
    }));
    setFieldErrors((previous) => {
      const rows = [...(previous.workExperience || [])];
      const currentErrors = { ...(rows[index] || {}) };
      const validation = validateWorkExperienceEntry(updatedEntry);
      currentErrors[field] = validation[field];
      if (field === "isCurrent") currentErrors.endDate = validation.endDate;
      rows[index] = currentErrors;
      return { ...previous, workExperience: rows };
    });
  };
  const workExperience = formData.workExperience || [];

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Choose an image smaller than 5 MB.");
      return;
    }
    try {
      const photo = await makeSquareJpeg(file);
      setFormData((previous) => ({ ...previous, photo }));
      setFieldErrors((previous) => ({ ...previous, photo: "" }));
      setPhotoError("");
    } catch (error) {
      setPhotoError(error.message);
    }
  };

  const autocompleteProps = {
    fullWidth: true,
    PopperComponent: InputWidthPopper,
    ListboxProps: { style: { maxHeight: 250 } },
  };

  const renderMultipleField = (field, label, placeholder, helperText, fieldOptions, required = true) => (
    <Autocomplete
      {...autocompleteProps}
      multiple
      freeSolo
      filterSelectedOptions
      options={fieldOptions}
      value={formData[field] || []}
      inputValue={autocompleteInputs[field] || ""}
      onInputChange={(event, value, reason) => setAutocompleteInputs((previous) => ({ ...previous, [field]: reason === "reset" || reason === "clear" ? "" : value }))}
      onChange={(event, value, reason) => {
        handleChange(field)(event, value);
        if (reason === "createOption" || reason === "selectOption" || reason === "removeOption") {
          setAutocompleteInputs((previous) => ({ ...previous, [field]: "" }));
        }
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={placeholder}
          required={required}
          error={Boolean(fieldErrors[field])}
          helperText={fieldErrors[field] || helperText}
          inputProps={{
            ...params.inputProps,
            onKeyDown: (event) => {
              const typed = event.currentTarget.value.trim();
              if (event.key === "Enter" && typed) {
                event.preventDefault();
                event.stopPropagation();
                event.nativeEvent.stopImmediatePropagation?.();
                const existing = formData[field] || [];
                const duplicate = existing.some((item) => item.toLowerCase() === typed.toLowerCase());
                if (!duplicate) handleChange(field)(event, [...existing, typed]);
                event.currentTarget.value = "";
                setAutocompleteInputs((previous) => ({ ...previous, [field]: "" }));
                window.requestAnimationFrame(() => setAutocompleteInputs((previous) => ({ ...previous, [field]: "" })));
                return;
              }
              params.inputProps.onKeyDown?.(event);
            },
          }}
        />
      )}
    />
  );

  return (
    <Box className="resume-form">
      <FieldSection number="01" title="Personal information" helper="How should employers get in touch?">
        <div className="profile-photo-control">
          <div className="profile-photo-thumb">{formData.photo ? <img src={formData.photo} alt="Your uploaded profile" /> : <span>{(formData.name || "Y").trim().charAt(0).toUpperCase()}</span>}</div>
          <div className="profile-photo-copy"><strong>Profile photo <span>Optional</span></strong><p>Use a clear, professional headshot. We’ll crop it to fit.</p>
            <div className="profile-photo-actions"><label className="profile-photo-upload" htmlFor="resume-profile-photo">{formData.photo ? "Replace photo" : "Upload photo"}</label>{formData.photo && <button type="button" className="profile-photo-remove" onClick={() => { setFormData((previous) => ({ ...previous, photo: "" })); setPhotoError(""); }}>Remove</button>}</div>
            {(photoError || fieldErrors.photo) && <span className="profile-photo-error" role="alert">{photoError || fieldErrors.photo}</span>}
          </div>
          <input id="resume-profile-photo" className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} />
        </div>
        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={6}><TextField label="Full name" placeholder="e.g. Alex Morgan" value={formData.name} onChange={updateField("name")} error={Boolean(fieldErrors.name)} helperText={fieldErrors.name} required fullWidth /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Target job title" placeholder="e.g. Product Designer" value={formData.jobTitle} onChange={updateField("jobTitle")} error={Boolean(fieldErrors.jobTitle)} helperText={fieldErrors.jobTitle} required fullWidth /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Location" placeholder="City, country" value={formData.location} onChange={updateField("location")} error={Boolean(fieldErrors.location)} helperText={fieldErrors.location} required fullWidth /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Email address" type="email" placeholder="you@example.com" value={formData.email} onChange={updateField("email")} error={Boolean(fieldErrors.email)} helperText={fieldErrors.email} required fullWidth /></Grid>
          <Grid item xs={12} sm={6}><TextField label="Phone number" type="tel" placeholder="10-digit phone number" value={formData.phone} onChange={updatePhone} error={Boolean(fieldErrors.phone)} helperText={fieldErrors.phone} inputProps={{ inputMode: "numeric", maxLength: 10, pattern: "[0-9]{10}" }} required fullWidth /></Grid>
          <Grid item xs={12} sm={6}><TextField label="LinkedIn profile (optional)" placeholder="linkedin.com/in/you" value={formData.linkedin} onChange={updateField("linkedin")} error={Boolean(fieldErrors.linkedin)} helperText={fieldErrors.linkedin || "Leave blank if you don’t have a LinkedIn profile."} inputProps={{ pattern: "(https?://)?(www\\.)?linkedin\\.com/in/[A-Za-z0-9][A-Za-z0-9_%.-]*/?" }} fullWidth /></Grid>
        </Grid>
      </FieldSection>

      <FieldSection number="02" title="Your experience" helper="Choose the details you’d like the AI to shape into a story.">
        <Grid container spacing={1.5}>
          <Grid item xs={12}>
            {renderMultipleField("summary", "Highlights", "Type to search or add your own", "Choose a suggestion, or type any highlight and press Enter.", options.summaryOptions)}
          </Grid>
          <Grid item xs={12}>
            {renderMultipleField("experience", "Projects & experience", "Type to search or add your own", "Choose a suggestion, or type a project or responsibility and press Enter.", options.experienceOptions)}
          </Grid>
          <Grid item xs={12}>
            <div className="work-history-editor">
              <div className="work-history-heading"><div><strong>Employment history <span>Optional</span></strong><p>Add up to six recent roles with the company and dates.</p></div>
                <button type="button" className="work-history-add" disabled={workExperience.length >= 6} onClick={() => setFormData((previous) => ({ ...previous, workExperience: [...(previous.workExperience || []), { role: "", company: "", startDate: "", endDate: "", isCurrent: false, details: "" }] }))}>Add position</button>
              </div>
              {workExperience.map((entry, index) => (
                <div className="work-history-row" key={`work-${index}`}>
                  <div className="work-history-fields">
                    <TextField label="Job title" placeholder="e.g. Frontend Developer" value={entry.role || ""} onChange={(event) => updateWorkExperience(index, "role", event.target.value)} error={Boolean(fieldErrors.workExperience?.[index]?.role)} helperText={fieldErrors.workExperience?.[index]?.role || ""} required fullWidth />
                    <TextField label="Company" placeholder="Company name" value={entry.company || ""} onChange={(event) => updateWorkExperience(index, "company", event.target.value)} error={Boolean(fieldErrors.workExperience?.[index]?.company)} helperText={fieldErrors.workExperience?.[index]?.company || ""} required fullWidth />
                    <TextField label="From" type="month" value={entry.startDate || ""} onChange={(event) => updateWorkExperience(index, "startDate", event.target.value)} error={Boolean(fieldErrors.workExperience?.[index]?.startDate)} helperText={fieldErrors.workExperience?.[index]?.startDate || ""} InputLabelProps={{ shrink: true }} required fullWidth />
                    <TextField label={entry.isCurrent ? "To (Present)" : "To"} type="month" value={entry.isCurrent ? "" : (entry.endDate || "")} disabled={Boolean(entry.isCurrent)} onChange={(event) => updateWorkExperience(index, "endDate", event.target.value)} error={Boolean(fieldErrors.workExperience?.[index]?.endDate)} helperText={fieldErrors.workExperience?.[index]?.endDate || ""} InputLabelProps={{ shrink: true }} required={!entry.isCurrent} fullWidth />
                  </div>
                  <TextField className="work-history-details" label="Describe your work in simple words" placeholder="What did you do in this role? Mention projects, responsibilities, tools, or results. We’ll turn your notes into resume bullets." value={entry.details || ""} onChange={(event) => updateWorkExperience(index, "details", event.target.value)} error={Boolean(fieldErrors.workExperience?.[index]?.details)} helperText={fieldErrors.workExperience?.[index]?.details || "A few sentences are enough. Use your own words and only include real details."} multiline minRows={3} maxRows={3} inputProps={{ maxLength: 1000 }} required fullWidth />
                  <div className="work-history-actions"><FormControlLabel control={<Checkbox size="small" checked={Boolean(entry.isCurrent)} onChange={(event) => updateWorkExperience(index, "isCurrent", event.target.checked)} />} label="I currently work here" /><button type="button" className="work-history-remove" onClick={() => { setFormData((previous) => ({ ...previous, workExperience: (previous.workExperience || []).filter((_, entryIndex) => entryIndex !== index) })); setFieldErrors((previous) => ({ ...previous, workExperience: (previous.workExperience || []).filter((_, entryIndex) => entryIndex !== index) })); }}>Remove</button></div>
                </div>
              ))}
            </div>
          </Grid>
        </Grid>
      </FieldSection>

      <FieldSection number="03" title="Skills & education" helper="Round out your profile with the qualifications that matter.">
        <Grid container spacing={1.5}>
          <Grid item xs={12}>
            {renderMultipleField("skills", "Skills", "Type to search or add your own", "Up to 3 skills get short descriptions; larger lists use a compact layout.", options.skillsOptions)}
          </Grid>
          <Grid item xs={12}>
            {renderMultipleField("certifications", "Certifications (optional)", "Type to search or add your own", "Add any certifications you have, or leave this blank.", options.certificationsOptions, false)}
          </Grid>
          <Grid item xs={12}>
            <TextField label="College or university" placeholder="Enter your college name" helperText={fieldErrors.education || "Add the institution where you studied."} error={Boolean(fieldErrors.education)} value={formData.education || ""} onChange={updateField("education")} required fullWidth />
          </Grid>
          <Grid item xs={12} sm={6}><TextField label="CGPA or grade (optional)" placeholder="e.g. 8.4 / 10" value={formData.cgpa || ""} onChange={updateField("cgpa")} fullWidth /></Grid>
          <Grid item xs={12}><TextField className="long-answer-field" label="Add context about your skills & education" placeholder="How have you used your key skills? Mention relevant coursework, projects, or what you learned in your program." helperText={fieldErrors.skillsEducationDetails || "A few sentences help the AI connect your skills, certifications, and education to the role."} error={Boolean(fieldErrors.skillsEducationDetails)} value={formData.skillsEducationDetails || ""} onChange={(event) => { const value = event.target.value; setFormData((previous) => ({ ...previous, skillsEducationDetails: value })); setFieldErrors((previous) => ({ ...previous, skillsEducationDetails: validateField("skillsEducationDetails", value) })); }} multiline minRows={3} maxRows={3} fullWidth required inputProps={{ maxLength: 2000 }} /></Grid>
        </Grid>
      </FieldSection>
    </Box>
  );
}
