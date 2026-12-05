import React from "react";
import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import Feedback from "./Feedback";
import ResumePreview from "../ResumePreview";
import { templateName } from "./resumeConfig";

export default function SavedResumesView({
  resumes, error, selectedResume, openingResumeId, onNewResume,
  onPreview, onClosePreview, onDelete, onEdit, onDownload,
}) {
  return <>
    <section className="feature-panel">
      <div className="feature-panel-heading">
        <div>
          <div className="card-kicker">YOUR PRIVATE LIBRARY</div>
          <h2>My resumes</h2>
          <p>Only you can see documents saved to this account. <span className="saved-resume-count">{resumes.length} saved</span></p>
        </div>
        <Button className="generate-button" variant="contained" onClick={onNewResume}>+ New resume</Button>
      </div>
      <Feedback message={error} />
      {resumes.length ? (
        <div className="saved-grid">
          {resumes.map((resume) => (
            <article className="saved-card" key={resume.id}>
              <div className="saved-card-icon">▤</div>
              <div className="saved-card-title">{resume.title}</div>
              <div className="saved-card-meta">Updated {new Date(resume.updatedAt).toLocaleDateString()} <span>{templateName(resume.template)}</span></div>
              <div className="saved-card-actions">
                <Button disabled={openingResumeId === resume.id} onClick={() => onPreview(resume.id)}>
                  {openingResumeId === resume.id ? <CircularProgress size={15} /> : "Preview resume"}
                </Button>
                <Button color="error" onClick={() => onDelete(resume.id)}>Delete</Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="feature-empty">
          <span>▤</span><h3>Your library is ready.</h3>
          <p>Generate a resume, then save it here to keep it private to your account.</p>
          <Button className="generate-button" variant="contained" onClick={onNewResume}>Create your first resume</Button>
        </div>
      )}
    </section>

    <Dialog open={Boolean(selectedResume)} onClose={onClosePreview} maxWidth="md" fullWidth className="saved-resume-dialog">
      {selectedResume && <>
        <DialogTitle className="saved-resume-dialog-title">
          <div><span className="card-kicker">PRIVATE RESUME PREVIEW</span><h2>{selectedResume.title}</h2></div>
          <button type="button" className="dialog-close-button" onClick={onClosePreview} aria-label="Close preview">×</button>
        </DialogTitle>
        <DialogContent dividers className="saved-resume-dialog-content">
          <div className="saved-resume-paper"><ResumePreview previewId="saved-resume-preview" formData={selectedResume.formData} generatedData={selectedResume.generatedData} template={selectedResume.template} /></div>
        </DialogContent>
        <DialogActions className="saved-resume-dialog-actions">
          <Button onClick={onClosePreview}>Close</Button>
          <Button className="download-button" onClick={() => onDownload(selectedResume)}>↓ Download PDF</Button>
          <Button className="generate-button" variant="contained" onClick={onEdit}>Edit resume</Button>
        </DialogActions>
      </>}
    </Dialog>
  </>;
}
