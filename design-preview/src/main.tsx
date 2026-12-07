import React from "react";
import ReactDOM from "react-dom/client";
import { DesignPreview } from "./DesignPreview";
import "../../src/styles.css";
import "../../src/mobile.css";
import "../../src/tomato.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DesignPreview />
  </React.StrictMode>,
);
