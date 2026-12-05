import React, { useState } from "react";
import { Autocomplete, Box, Popper, TextField, Typography } from "@mui/material";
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
    const digits = text.replace(/\D/g, "");
    return /^[+\d\s().-]+$/.test(text) && digits.length >= 7 && digits.length <= 15 ? "" : "Enter a valid phone number, including country code if needed.";
  }
  if (field === "linkedin") {
    if (!text) return "";
    return /^(https?:\/\/)?(www\.)?linkedin\.com\/in\/[A-Za-z0-9][A-Za-z0-9_%.-]*\/?$/i.test(text) ? "" : "Enter a LinkedIn profile URL, such as linkedin.com/in/your-name.";
  }
  if (["location", "experienceDetails", "skillsEducationDetails", "education"].includes(field)) return text ? "" : "This field is required.";
  return "";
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
          <Grid item xs={12} sm={6}><TextField label="Phone number" type="tel" placeholder="+1 555 000 0000" value={formData.phone} onChange={updateField("phone")} error={Boolean(fieldErrors.phone)} helperText={fieldErrors.phone} inputProps={{ pattern: "[+0-9\\s().-]{7,20}" }} required fullWidth /></Grid>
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
          <Grid item xs={12}><TextField className="long-answer-field" label="Tell us a little more about your experience" placeholder="What did you work on? What were you responsible for? Add tools, results, or challenges you handled." helperText={fieldErrors.experienceDetails || "A few sentences help the AI write more accurate experience bullets. Only include results you can stand behind."} error={Boolean(fieldErrors.experienceDetails)} value={formData.experienceDetails || ""} onChange={(event) => { const value = event.target.value; setFormData((previous) => ({ ...previous, experienceDetails: value })); setFieldErrors((previous) => ({ ...previous, experienceDetails: validateField("experienceDetails", value) })); }} multiline minRows={3} maxRows={3} fullWidth required inputProps={{ maxLength: 2000 }} /></Grid>
        </Grid>
      </FieldSection>

      <FieldSection number="03" title="Skills & education" helper="Round out your profile with the qualifications that matter.">
        <Grid container spacing={1.5}>
          <Grid item xs={12}>
            {renderMultipleField("skills", "Skills", "Type to search or add your own", "Choose a suggestion, or type any skill and press Enter.", options.skillsOptions)}
          </Grid>
          <Grid item xs={12}>
            {renderMultipleField("certifications", "Certifications (optional)", "Type to search or add your own", "Add any certifications you have, or leave this blank.", options.certificationsOptions, false)}
          </Grid>
          <Grid item xs={12}>
            <TextField label="College or university" placeholder="Enter your college name" helperText={fieldErrors.education || "Add the institution where you studied."} error={Boolean(fieldErrors.education)} value={formData.education || ""} onChange={updateField("education")} required fullWidth />
          </Grid>
          <Grid item xs={12}><TextField className="long-answer-field" label="Add context about your skills & education" placeholder="How have you used your key skills? Mention relevant coursework, projects, or what you learned in your program." helperText={fieldErrors.skillsEducationDetails || "A few sentences help the AI connect your skills, certifications, and education to the role."} error={Boolean(fieldErrors.skillsEducationDetails)} value={formData.skillsEducationDetails || ""} onChange={(event) => { const value = event.target.value; setFormData((previous) => ({ ...previous, skillsEducationDetails: value })); setFieldErrors((previous) => ({ ...previous, skillsEducationDetails: validateField("skillsEducationDetails", value) })); }} multiline minRows={3} maxRows={3} fullWidth required inputProps={{ maxLength: 2000 }} /></Grid>
        </Grid>
      </FieldSection>
    </Box>
  );
}
