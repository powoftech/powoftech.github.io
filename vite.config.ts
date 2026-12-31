import react from "@vitejs/plugin-react"
import { defineConfig } from "vite-plus"

import { inlineBoot } from "./build/inline-boot.ts"

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    semi: false,
    sortImports: true,
  },
  lint: {
    plugins: ["react", "typescript", "oxc"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
  devtools: {
    apply: "serve",
    embeddedVisibility: "hidden",
  },
  plugins: [react({ compiler: { logDiagnostics: true } }), inlineBoot()],
})
