/**
 * Runs inline in <head>, so the very first paint already shows the right sky.
 * Bundled by build/inline-boot.ts. Keep its imports small.
 */
import { profile } from "../../content/profile"
import { DARK_APPEARANCE, REDUCED_MOTION } from "../../lib/media"
import { applyFrame, createFrame } from "./frame"

const appearance = matchMedia(DARK_APPEARANCE).matches ? "dark" : "light"
applyFrame(createFrame(Date.now(), profile.location, 0, appearance))

// The page opens with the sun rising, unless it was opened at the contact links.
if (!location.hash && !matchMedia(REDUCED_MOTION).matches) {
  document.documentElement.dataset.opening = "rise"
}
