import React, { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import "./App.css";
import ResumeBuilder from "./components/ResumeDashboard";
import LoginPage from "./components/LoginPage";
import { getCurrentUser, signOut } from "./api/client";

const navigation = [
  { id: "builder", icon: "✳", label: "Resume builder" },
  { id: "saved", icon: "▤", label: "My resumes" },
  { id: "settings", icon: "⚙", label: "Account settings" },
];

const pageCopy = {
  builder: ["RESUME STUDIO", "Make your next move.", "Tell us what you’ve done. We’ll help you put it into words."],
  saved: ["YOUR WORKSPACE", "Your resumes.", "Pick up where you left off."],
  cover: ["THE INTRODUCTION", "Write a cover letter.", "Give your application a thoughtful first impression."],
  settings: ["YOUR ACCOUNT", "Account settings.", "Manage your profile and keep your account secure."],
};

function App() {
  const [user, setUser] = useState(null);
  const [activeView, setActiveView] = useState("builder");
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [logoutConfirmationOpen, setLogoutConfirmationOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); })
      .catch((error) => {
        if (active && error.status !== 401) setAuthError("Can’t reach QuickResume right now. Make sure the API server is running.");
      })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  const handleLogout = async () => {
    setLogoutConfirmationOpen(false);
    try { await signOut(); } catch (error) { console.error(error); }
    setUser(null);
    setActiveView("builder");
  };

  if (authLoading) {
    return <div className="app-loading"><CircularProgress size={25} /><span>Opening your workspace…</span></div>;
  }

  if (!user) return <LoginPage onAuthSuccess={setUser} initialError={authError} />;

  const [eyebrow, title, description] = pageCopy[activeView] || pageCopy.builder;

  return (
    <Box className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="QuickResume home" onClick={(event) => { event.preventDefault(); setActiveView("builder"); }}>
          <span className="brand-mark">Q</span><span>QuickResume</span>
        </a>
        <div className="topbar-tools">
          <span className="save-status"><span className="status-dot" /> Your workspace is private</span>
          <span className="topbar-divider" />
          <span className="user-avatar" aria-label={user.displayName}>{user.displayName.charAt(0).toUpperCase()}</span>
          <Button className="logout-button" onClick={() => setLogoutConfirmationOpen(true)}>Sign out</Button>
        </div>
      </header>

      <Dialog open={logoutConfirmationOpen} onClose={() => setLogoutConfirmationOpen(false)} aria-labelledby="logout-dialog-title" maxWidth="xs" fullWidth>
        <DialogTitle id="logout-dialog-title">Before you sign out</DialogTitle>
        <DialogContent>
          <p className="logout-dialog-copy">Save your resume first. Any resume changes you haven’t saved will be lost when you sign out. Your saved resumes will still be in your private library.</p>
        </DialogContent>
        <DialogActions className="logout-dialog-actions">
          <Button onClick={() => { setLogoutConfirmationOpen(false); setActiveView("builder"); }}>Go back and save</Button>
          <Button className="generate-button" variant="contained" onClick={handleLogout}>Sign out anyway</Button>
        </DialogActions>
      </Dialog>

      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-label">WORKSPACE</div>
          <nav className="sidebar-navigation" aria-label="Main navigation">
            {navigation.map((item) => (
              <button key={item.id} className={`sidebar-link ${activeView === item.id ? "sidebar-link-active" : ""}`} onClick={() => setActiveView(item.id)} aria-current={activeView === item.id ? "page" : undefined}>
                <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {activeView === item.id && <span className="sidebar-active-indicator" />}
              </button>
            ))}
          </nav>

          <div className="sidebar-bottom">
            <div className="sidebar-tip-icon">✦</div>
            <div className="sidebar-tip-title">A little guidance</div>
            <p>Clear details help the AI write a resume that sounds like you.</p>
            <div className="sidebar-tip-note">Save your resume before you leave so you don’t lose your changes.</div>
          </div>
          <div className="sidebar-footer"><span className="sidebar-footer-mark">f</span>Thoughtful tools for your next move.</div>
        </aside>

        <main className="main-content">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
            <div className="heading-badge"><span>✦</span> AI assisted</div>
          </div>
          {authError && <Alert severity="warning" sx={{ mb: 2 }}>{authError}</Alert>}
          <ResumeBuilder activeView={activeView} setActiveView={setActiveView} user={user} onUserUpdate={setUser} />
          <footer className="page-footer"><span>QUICKRESUME STUDIO</span></footer>
        </main>
      </div>
    </Box>
  );
}

export default App;
