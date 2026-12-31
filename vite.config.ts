import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, lazyPlugins } from "vite-plus"

// https://vite.dev/config/
export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    semi: false,
    sortImports: true,
    sortTailwindcss: {
      stylesheet: "./src/index.css",
      functions: ["cn", "clsx", "cva", "tv", "tw"],
    },
  },
  lint: {
    plugins: ["react", "typescript", "oxc"],
    settings: {
      tailwindcss: {
        entryPoint: "src/index.css",
      },
    },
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
      "tailwindcss/no-conflicting-classes": "error",
      "tailwindcss/enforce-canonical": "warn",
      "tailwindcss/enforce-negative-arbitrary-values": "warn",
      "tailwindcss/enforce-consistent-important-position": "warn",
      "tailwindcss/enforce-consistent-variable-syntax": "warn",
      "tailwindcss/no-deprecated-classes": "error",
      "tailwindcss/no-unnecessary-arbitrary-value": "warn",
      "tailwindcss/prefer-scale-token": ["warn", { step: 0.25 }],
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
      "oxlint-tailwindcss",
    ],
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: "serve",
  },
  plugins: lazyPlugins(() => [react({ compiler: { logDiagnostics: true } }), tailwindcss()]),
})
