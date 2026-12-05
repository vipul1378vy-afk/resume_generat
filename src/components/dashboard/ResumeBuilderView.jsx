import React from "react";
import { Button, CircularProgress } from "@mui/material";
import ResumeForm from "../ResumeForm";
import ResumePreview from "../ResumePreview";
import Feedback from "./Feedback";
import { templateOptions, templateName } from "./resumeConfig";

export default function ResumeBuilderView({ form, document, options, actions }) {
  return <>
    <div className="builder-toolbar">
      <div className="builder-step"><span className="step-number">01</span><span>YOUR RESUME</span><span className="step-line" /><span className="step-current">IN PROGRESS</span></div>
      <div className="builder-toolbar-note"><span className="sparkle-mark">✦</span> Your details stay in this browser session until saved</div>
    </div>

    <div className="builder-grid">
      <section className="editor-card" aria-labelledby="editor-title">
        <div className="card-heading">
          <div><div className="card-kicker">THE FOUNDATION</div><h2 id="editor-title">Your details</h2><p>A few details help us make this resume yours.</p></div>
          <span className="card-heading-icon">✎</span>
        </div>
        <ResumeForm
          formData={form.data}
          setFormData={form.setData}
          setFieldErrors={form.setErrors}
          fieldErrors={form.errors}
          handleChange={actions.onFieldChange}
          options={options}
        />
        <div className="generate-area">
          <Feedback message={document.generationError} />
          <Feedback message={document.saveError} />
          <Feedback message={document.saveMessage} success />
          <Button className="generate-button" variant="contained" onClick={actions.onGenerate} disabled={document.loading} startIcon={document.loading ? <CircularProgress size={17} color="inherit" /> : <span className="button-sparkle">✦</span>}>
            {document.loading ? "Writing your resume…" : document.generatedData.summaryText ? "Refresh my resume" : "Generate my resume"}
          </Button>
          <Button className="download-button save-resume-button" onClick={actions.onSave} disabled={!document.generatedData.summaryText}>
            {document.savedResumeId ? "Save changes" : "Save resume"}
          </Button>
          {document.savedResumeId && (
            <Button className="download-button save-resume-button" onClick={() => actions.onSave({ asNew: true })} disabled={!document.generatedData.summaryText}>
              Save a copy
            </Button>
          )}
          <span className="generate-caption">AI writing uses your API credits</span>
        </div>
      </section>

      <aside className="preview-card" aria-label="Resume preview">
        <div className="preview-card-top">
          <div><div className="card-kicker">YOUR DOCUMENT</div><h2>Resume preview</h2></div>
          {document.generatedData.summaryText ? <Button className="download-button" onClick={() => actions.onDownload()}><span>↓</span> PDF</Button> : <span className="preview-status">DRAFT</span>}
        </div>
        {document.generatedData.summaryText && (
          <div className="rephrase-prompt">
            <span>Want different wording?</span>
            <Button className="rephrase-button" onClick={() => actions.onGenerate(true)} disabled={document.loading}>{document.loading ? "Rewriting…" : "Rephrase with AI"}</Button>
          </div>
        )}
        {document.generatedData.summaryText && (
          <div className="template-picker" role="group" aria-label="Choose a resume template">
            <div className="template-picker-heading"><span>TRY A DIFFERENT LOOK</span><span>7 STYLES</span></div>
            <div className="template-picker-options">
              {templateOptions.map((item) => (
                <button type="button" key={item.id} className={`template-choice ${document.template === item.id ? "template-choice-active" : ""}`} onClick={() => actions.onTemplateChange(item.id)} aria-pressed={document.template === item.id}>
                  <span className={`template-swatch template-swatch-${item.id}`} aria-hidden="true"><i /><i /><b /><b /></span>
                  <span className="template-choice-name">{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="resume-paper-wrap"><ResumePreview formData={form.data} generatedData={document.generatedData} template={document.template} /></div>
        <div className="preview-card-foot"><span className="preview-foot-dot" /> {templateName(document.template)} · Clean, ATS-friendly format</div>
      </aside>
    </div>
  </>;
}
