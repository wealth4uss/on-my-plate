import React from "react";
import ReactDOM from "react-dom/client";
import { DesignPreview } from "./DesignPreview";
import "./preview.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DesignPreview />
  </React.StrictMode>,
);
