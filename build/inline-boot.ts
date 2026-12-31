import { fileURLToPath } from "node:url"

import { build } from "vite"
import type { Plugin } from "vite"

const entry = fileURLToPath(new URL("../src/features/sky/boot.ts", import.meta.url))

/** Bundles the sky's boot script and inlines it in <head>, ahead of the first paint. */
export function inlineBoot(): Plugin {
  return {
    name: "inline-boot",
    async transformIndexHtml() {
      const result = await build({
        configFile: false,
        logLevel: "error",
        build: {
          write: false,
          minify: true,
          lib: { entry, formats: ["iife"], name: "sky" },
        },
      })
      const [bundle] = Array.isArray(result) ? result : [result]
      if (!bundle || !("output" in bundle)) throw new Error("The boot script did not build")
      return [{ tag: "script", children: bundle.output[0].code, injectTo: "head" }]
    },
  }
}
