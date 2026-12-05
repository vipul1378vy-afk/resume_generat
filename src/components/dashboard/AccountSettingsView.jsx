import React from "react";
import { Button, CircularProgress, TextField } from "@mui/material";
import PasswordField from "../PasswordField";
import Feedback from "./Feedback";

export default function AccountSettingsView({ profile, security, actions }) {
  return <section className="settings-grid">
    <div className="settings-card">
      <div className="card-kicker">YOUR PROFILE</div>
      <h2>Account details</h2>
      <p>Update the name and email associated with your workspace.</p>
      <Feedback message={profile.error} />
      <Feedback message={profile.message} success />
      <form className="settings-form" onSubmit={actions.onSaveProfile}>
        <TextField label="Name" value={profile.name} onChange={actions.onProfileNameChange} required fullWidth />
        <TextField label="Email address" type="email" value={profile.email} onChange={actions.onProfileEmailChange} required fullWidth />
        <Button className="generate-button" variant="contained" type="submit">Save profile</Button>
      </form>
    </div>

    <div className="settings-card">
      <div className="card-kicker">ACCOUNT SECURITY</div>
      <h2>Change password</h2>
      <p>Use a unique password with at least 12 characters.</p>
      <Feedback message={security.error} />
      <Feedback message={security.message} success />
      <form className="settings-form" onSubmit={actions.onChangePassword}>
        <PasswordField label="Current password" autoComplete="current-password" value={security.currentPassword} onChange={actions.onCurrentPasswordChange} required fullWidth />
        <PasswordField label="New password" autoComplete="new-password" value={security.newPassword} onChange={actions.onNewPasswordChange} inputProps={{ minLength: 12, maxLength: 128 }} required fullWidth />
        <PasswordField label="Confirm new password" autoComplete="new-password" value={security.confirmPassword} onChange={actions.onConfirmPasswordChange} inputProps={{ minLength: 12, maxLength: 128 }} required fullWidth />
        <Button className="generate-button" variant="contained" type="submit" disabled={security.changing}>
          {security.changing ? <CircularProgress size={17} color="inherit" /> : "Update password"}
        </Button>
      </form>
    </div>
  </section>;
}
