import React from "react";
import { Alert } from "@mui/material";

export default function Feedback({ message, success = false }) {
  return message ? <Alert severity={success ? "success" : "error"} sx={{ mb: 2 }}>{message}</Alert> : null;
}
