import { StrictMode } from "react"
import { createRoot, hydrateRoot } from "react-dom/client"

import "./styles/tokens.css"
import "./styles/base.css"
import { App } from "./app/App"

const root = document.getElementById("root")!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// The production build ships prerendered markup. The dev server starts empty.
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
