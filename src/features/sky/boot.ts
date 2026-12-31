/**
 * Runs inline in <head>, so the very first paint already shows the right sky.
 * Bundled by build/inline-boot.ts. Keep its imports small.
 */
import { applyFrame, createFrame, DARK_APPEARANCE } from "./frame"
import { minutesIntoDay } from "./time"

const now = Date.now()
const appearance = matchMedia(DARK_APPEARANCE).matches ? "dark" : "light"
applyFrame(createFrame(now, minutesIntoDay(now), 0, appearance))
