import { useState } from "react";
import { changePassword, updateAccount } from "../api/client";

export default function useAccountSettings(user, onUserUpdate) {
  const [name, setName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordChanging, setPasswordChanging] = useState(false);

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");
    try {
      const updatedUser = await updateAccount(name, email);
      onUserUpdate(updatedUser);
      setProfileMessage("Your account details are updated.");
    } catch (error) {
      setProfileError(error.message);
    }
  };

  const changeUserPassword = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords don’t match.");
      return;
    }

    setPasswordChanging(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password changed. Other sessions have been signed out.");
    } catch (error) {
      setPasswordError(error.message || "Could not change your password. Please try again.");
    } finally {
      setPasswordChanging(false);
    }
  };

  return {
    profile: { name, email, error: profileError, message: profileMessage },
    security: { currentPassword, newPassword, confirmPassword, error: passwordError, message: passwordMessage, changing: passwordChanging },
    actions: {
      onSaveProfile: saveProfile,
      onProfileNameChange: (event) => setName(event.target.value),
      onProfileEmailChange: (event) => setEmail(event.target.value),
      onChangePassword: changeUserPassword,
      onCurrentPasswordChange: (event) => setCurrentPassword(event.target.value),
      onNewPasswordChange: (event) => setNewPassword(event.target.value),
      onConfirmPasswordChange: (event) => setConfirmPassword(event.target.value),
    },
  };
}
