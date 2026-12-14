import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { z } from "zod";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";

// Zod probes eval support with Function("") when it builds an object schema; under the CSP script-src 'self' Firefox
// reports that probe as a console error (REQ-067). Jitless parsing never probes and validates the same. The app is
// imported only afterwards, because its modules build their schemas while they load.
z.config({ jitless: true });
const { App } = await import("./app/App");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
