import React from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import Feedback from "./Feedback";

export default function CoverLettersView({ cover, letters, loading, error, message, activeId, actions }) {
  return <section className="feature-panel">
    <div className="feature-panel-heading">
      <div><div className="card-kicker">A STRONG FIRST IMPRESSION</div><h2>Cover letters</h2><p>Use your resume details to draft a personal introduction for a role.</p></div>
    </div>
    <div className="cover-layout">
      <div className="cover-editor">
        <Feedback message={error} />
        <Feedback message={message} success />
        <TextField label="Company" value={cover.company} onChange={actions.onCompanyChange} fullWidth />
        <TextField label="Role you’re applying for" value={cover.role} onChange={actions.onRoleChange} fullWidth />
        <TextField label="Job description or extra context" value={cover.context} onChange={actions.onContextChange} multiline minRows={4} fullWidth />
        <Button className="generate-button" variant="contained" onClick={actions.onGenerate} disabled={loading}>
          {loading ? <CircularProgress size={17} color="inherit" /> : "Draft with AI ✦"}
        </Button>
      </div>
      <div className="cover-result">
        <div className="card-kicker">YOUR LETTER</div>
        <TextField placeholder="Your cover letter will appear here. You can edit it before saving." value={cover.text} onChange={actions.onTextChange} multiline minRows={13} fullWidth />
        <Button className="download-button" disabled={!cover.text.trim()} onClick={actions.onSave}>{activeId ? "Save changes" : "Save cover letter"}</Button>
      </div>
    </div>
    <div className="saved-letter-section">
      <h3>Saved cover letters</h3>
      {letters.length ? (
        <div className="letter-list">
          {letters.map((letter) => (
            <div className="letter-row" key={letter.id}>
              <button onClick={() => actions.onLoad(letter)}>
                <strong>{letter.title}</strong>
                <span>{letter.company || "No company"} · {new Date(letter.updatedAt).toLocaleDateString()}</span>
              </button>
              <Button color="error" onClick={() => actions.onDelete(letter.id)}>Delete</Button>
            </div>
          ))}
        </div>
      ) : <p className="subtle-copy">Your saved cover letters will appear here.</p>}
    </div>
  </section>;
}
