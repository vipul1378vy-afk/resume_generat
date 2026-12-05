import React from "react";
import { ListItem, ListItemText } from "@mui/material";

export default function Bullet({ title, description }) {
  return (
    <ListItem sx={{ display: "list-item", pl: 2 }}>
      <ListItemText
        primary={
          <>
            <strong>{title}</strong> {description}
          </>
        }
      />
    </ListItem>
  );
}
