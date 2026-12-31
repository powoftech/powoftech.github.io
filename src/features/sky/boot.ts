/**
 * Runs inline in <head>, so the very first paint already shows the right sky.
 * Bundled by build/inline-boot.ts. Keep its imports small.
 */
import { applyFrame, createFrame, DARK_APPEARANCE } from "./frame"
import { prepareOpening } from "./opening"
import { instantAt, minutesIntoDay } from "./time"
import { visitorMinutes } from "./visitor"

const now = Date.now()
const minutes = visitorMinutes(minutesIntoDay(now), prepareOpening(now))
const appearance = matchMedia(DARK_APPEARANCE).matches ? "dark" : "light"
applyFrame(createFrame(instantAt(now, minutes), 0, appearance))
