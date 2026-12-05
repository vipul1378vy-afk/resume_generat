import React, { useState, useEffect, useRef } from "react";
import { Box, Container, Typography, Paper, Button } from "@mui/material";
import ResumeBuilder from "./components/ResumeDashboard";
import LoginPage from "./components/LoginPage";
import { getToken, removeToken } from "./utils/auth";
import { verifyToken } from "./api/mockServer";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const logoutTimerRef = useRef(null);

  // 🧠 Helper to start auto logout timer
  const startLogoutTimer = (token) => {
    const decoded = verifyToken(token);
    if (decoded && decoded.exp) {
      const timeLeft = decoded.exp - Date.now();
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);

      logoutTimerRef.current = setTimeout(() => {
        handleLogout();
        alert("⏰ Session expired! Please log in again.");
      }, timeLeft);
    }
  };

  // 🚀 Check token on app load
  useEffect(() => {
    const token = getToken();
    if (token && verifyToken(token)) {
      setIsLoggedIn(true);
      startLogoutTimer(token);
    }
    return () => {
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    };
  }, []);

  const handleLogout = () => {
    removeToken();
    setIsLoggedIn(false);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
  };

  const handleLoginSuccess = () => {
    const token = getToken();
    setIsLoggedIn(true);
    startLogoutTimer(token);
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f5f5", py: 5 }}>
      <Container maxWidth="lg">
        {!isLoggedIn ? (
          <LoginPage onLoginSuccess={handleLoginSuccess} />
        ) : (
          <>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
              <Typography variant="h3" fontWeight={700}>
                AI Resume Builder
              </Typography>
              <Button variant="outlined" color="error" onClick={handleLogout}>
                Logout
              </Button>
            </Box>

            <Paper elevation={3} sx={{ p: 4, borderRadius: 3, bgcolor: "#ffffff" }}>
              <ResumeBuilder />
            </Paper>
          </>
        )}
      </Container>
    </Box>
  );
}

export default App;
