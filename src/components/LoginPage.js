// src/components/LoginPage.js
import React, { useState } from "react";
import { Box, Button, TextField, Typography, Paper } from "@mui/material";
import { loginUser } from "../api/mockServer";
import { saveToken } from "../utils/auth";

const LoginPage = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async () => {
    try {
      const { token } = await loginUser(username, password);
      saveToken(token);
      onLoginSuccess();
    } catch (err) {
      setError("Invalid username or password");
    }
  };

  return (
    <Paper sx={{ p: 4, maxWidth: 400, mx: "auto", mt: 8 }}>
      <Typography variant="h5" gutterBottom>Login</Typography>
      <TextField
        fullWidth
        label="Username"
        margin="normal"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <TextField
        fullWidth
        type="password"
        label="Password"
        margin="normal"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <Typography color="error">{error}</Typography>}
      <Button fullWidth variant="contained" sx={{ mt: 2 }} onClick={handleLogin}>
        Login
      </Button>
    </Paper>
  );
};

export default LoginPage;
