import React, { useState } from "react";
import { Alert, Button, TextField } from "@mui/material";
import { signIn, signUp } from "../api/client";
import PasswordField from "./PasswordField";

export default function LoginPage({ onAuthSuccess, initialError = "" }) {
  const [mode, setMode] = useState("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const creatingAccount = mode === "register";

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextFieldErrors = {};
    if (creatingAccount && displayName.trim().length < 2) nextFieldErrors.displayName = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) nextFieldErrors.email = "Enter a valid email address.";
    if (!password) nextFieldErrors.password = "Enter your password.";
    else if (creatingAccount && password.length < 12) nextFieldErrors.password = "Use at least 12 characters for your password.";
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length) return;
    setError("");
    setBusy(true);
    try {
      const user = creatingAccount
        ? await signUp(displayName, email, password)
        : await signIn(email, password);
      onAuthSuccess(user);
    } catch (authError) {
      setError(authError.message || "Could not sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(creatingAccount ? "login" : "register");
    setError("");
    setFieldErrors({});
  };

  return (
    <main className="login-page">
      <section className="login-story">
        <a className="brand login-brand" href="/" aria-label="QuickResume home"><span className="brand-mark">Q</span><span>QuickResume</span></a>
        <div className="login-story-content">
          <div className="eyebrow login-eyebrow"><span className="eyebrow-line" /> YOUR NEXT CHAPTER STARTS HERE</div>
          <h1>Your experience<br />deserves a <em>better story.</em></h1>
          <p>Turn your experience into a thoughtful, polished resume—with a little help from AI.</p>
          <div className="login-paper" aria-hidden="true">
            <div className="login-paper-top"><span className="login-paper-avatar">V</span><div><b>YOUR NAME</b><span>Product designer</span></div><span className="login-paper-star">✦</span></div>
            <div className="login-paper-rule" />
            <div className="login-paper-label">PROFILE</div><div className="login-paper-line login-paper-line-long" /><div className="login-paper-line" />
            <div className="login-paper-label login-paper-label-work">EXPERIENCE</div><div className="login-paper-line login-paper-line-long" /><div className="login-paper-line" /><div className="login-paper-line login-paper-line-short" />
          </div>
        </div>
        <div className="login-story-footer"><span>QUICKRESUME STUDIO</span><span>Thoughtful tools for your next move.</span></div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-kicker">{creatingAccount ? "YOUR OWN PRIVATE WORKSPACE" : "WELCOME BACK"}</div>
          <h2>{creatingAccount ? <>Create your<br />workspace.</> : <>Pick up where<br />you left off.</>}</h2>
          <p className="login-card-description">{creatingAccount ? "Your resumes are private to your account." : "Sign in to continue building your resume."}</p>
          <form onSubmit={handleSubmit} className="login-form" noValidate>
            {creatingAccount && <TextField label="Your name" autoComplete="name" value={displayName} onChange={(event) => { setDisplayName(event.target.value); if (fieldErrors.displayName) setFieldErrors((previous) => ({ ...previous, displayName: "" })); }} error={Boolean(fieldErrors.displayName)} helperText={fieldErrors.displayName} fullWidth required inputProps={{ maxLength: 100 }} />}
            <TextField label="Email address" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); if (fieldErrors.email) setFieldErrors((previous) => ({ ...previous, email: "" })); }} error={Boolean(fieldErrors.email)} helperText={fieldErrors.email} fullWidth required />
            <PasswordField label="Password" autoComplete={creatingAccount ? "new-password" : "current-password"} value={password} onChange={(event) => { setPassword(event.target.value); if (fieldErrors.password) setFieldErrors((previous) => ({ ...previous, password: "" })); }} error={Boolean(fieldErrors.password)} helperText={fieldErrors.password} fullWidth required inputProps={{ maxLength: 128, minLength: creatingAccount ? 12 : undefined }} />
            {creatingAccount && <p className="password-hint">Use at least 12 characters.</p>}
            {error && <Alert severity="error">{error}</Alert>}
            <Button type="submit" variant="contained" className="login-submit" disabled={busy}>{busy ? "Please wait…" : creatingAccount ? "Create account" : "Sign in"}<span>↗</span></Button>
          </form>
          <div className="login-switch">{creatingAccount ? "Already have an account?" : "New to QuickResume?"}<button type="button" onClick={switchMode}>{creatingAccount ? "Sign in" : "Create an account"}</button></div>
        </div>
      </section>
    </main>
  );
}
