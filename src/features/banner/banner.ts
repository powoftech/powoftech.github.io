import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { hexToOklab, mixOklab, oklabToHex } from "../../lib/color"
import { moonAt, siderealTime } from "../sky/astronomy"
import { hourIn } from "../sky/describe"
import { createFrame, skyVariables } from "../sky/frame"
import type { SkyFrame } from "../sky/frame"
import { formatMeasure, unitsFor, windStrength } from "../sky/measures"
import { cloudColors } from "../sky/palette"
import type { Appearance } from "../sky/palette"
import { altitudeToY, hourAngleToX, NIGHT_SPAN, RISE } from "../sky/projection"
import { stars } from "../sky/renderer/stars.data"
import { HOUR } from "../sky/time"
import type { Conditions } from "../sky/weather"
import { drawClouds, hash, smoothstep } from "./clouds"
import type { Pixels } from "./clouds"
import { nameOutline } from "./nameOutline"

/**
 * The top of the page as one picture, for places that only take pictures, such as a README. It is
 * drawn without a browser, and can't load anything: no fonts, no scripts and no other files.
 */

const WIDTH = 1200
const HEIGHT = 480
/** Where the horizon is, and the feet of the name. */
const HORIZON = 340
const SIDE = 29
/** Baseline of the words. Large, because a phone shows all of this at a third of its size. */
const WORDS = 444
const WORDS_SIZE = 32

const NAME_SCALE = (WIDTH - 2 * SIDE) / (nameOutline.right - nameOutline.left)
/** Capitals are 0.735 times as high as the font size, and tails reach 0.24 below the line. */
const NAME_HEIGHT = 0.735 * nameOutline.em * NAME_SCALE
const TAILS = 0.24 * nameOutline.em * NAME_SCALE

const SUN_RADIUS = 47
const MOON_RADIUS = 20
const GLOW_RADIUS = SUN_RADIUS + 224

/** How far clouds drift before the next ones have taken over, and how much they are scaled up. */
const DRIFT = 300
const CLOUD_SCALE = 4
/** In units per second, for a gale. Even without wind they move a little. */
const CLOUD_SPEED = 10
const LEAST_WIND = 0.2

const FONTS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, 'Noto Sans', sans-serif"

/** Few decimals keep the file small. */
const short = (value: number) => String(Number(value.toFixed(2)))

const mixColors = (from: string, to: string, amount: number) =>
  oklabToHex(mixOklab(hexToOklab(from), hexToOklab(to), amount))

const stop = (offset: number, color: string, opacity = 1) =>
  `<stop offset="${short(offset)}" stop-color="${color}"` +
  `${opacity < 1 ? ` stop-opacity="${short(opacity)}"` : ""}/>`

/** Things in the sky get fainter toward the horizon and behind the letters, as on the page. */
const clarityAt = (y: number) =>
  smoothstep(HORIZON, HORIZON * 0.8, y) * (y > HORIZON - NAME_HEIGHT ? 0.5 : 1)

/** The same stars as on the page, and in the same places: looking south. See renderer/shaders.ts. */
function drawStars({ instant, place, darkness }: SkyFrame, cloud: number): string {
  if (darkness === 0) return ""
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const sidereal = siderealTime(instant, place)
  const latitude = radians(place.latitude)
  // Each twinkles along with a third of the others.
  const groups: [string, string, string] = ["", "", ""]

  for (let index = 0; index < stars.length; index += 3) {
    const [ascension, degrees, magnitude] = stars.subarray(index, index + 3) as unknown as [
      number,
      number,
      number,
    ]
    const hourAngle = ((((sidereal - ascension + 540) % 360) + 360) % 360) - 180
    const declination = radians(degrees)
    const altitude =
      Math.sin(latitude) * Math.sin(declination) +
      Math.cos(latitude) * Math.cos(declination) * Math.cos(radians(hourAngle))
    // Those that pass north of overhead are behind the viewer.
    if (altitude <= 0 || declination > latitude || Math.abs(hourAngle) > NIGHT_SPAN / 2) continue

    const y = (1 - RISE * altitude) * HORIZON
    const glow =
      smoothstep(magnitude * 0.16, magnitude * 0.16 + 0.35, darkness) *
      Math.min(1, Math.max(0.5, 1.15 - magnitude * 0.17)) *
      smoothstep(0, 0.3, altitude) *
      (1 - 0.75 * cloud) *
      clarityAt(y)
    if (glow < 0.05) continue
    const radius = Math.min(11, Math.max(3.6, 9 - magnitude * 1.5)) * 0.28
    groups[(index / 3) % 3] +=
      `<circle cx="${short(hourAngleToX(hourAngle) * WIDTH)}" cy="${short(y)}" ` +
      `r="${short(radius)}" opacity="${short(glow)}"/>`
  }
  return groups.map((group) => `<g class="stars" fill="#fff">${group}</g>`).join("")
}

function drawMoon({ instant, place, darkness }: SkyFrame, cloud: number): string {
  const { altitude, hourAngle, fraction, litEdge } = moonAt(instant, place)
  const y = altitudeToY(altitude) * HORIZON
  const presence = (0.4 + 0.6 * darkness) * (1 - 0.6 * cloud) * clarityAt(y)
  if (altitude <= 0 || presence < 0.02) return ""
  const color = "#faf7f0"
  // The lit side up, closed by half an ellipse: bulging down when more than half of it is lit.
  const lit = `M-1 0A1 1 0 0 1 1 0A1 ${short(Math.abs(1 - 2 * fraction))} 0 0 ${fraction > 0.5 ? 1 : 0} -1 0z`
  const place_ = `translate(${short(hourAngleToX(hourAngle) * WIDTH)} ${short(y)})`
  return (
    `<radialGradient id="halo">${stop(0.15, color, 0.22 * fraction * darkness)}` +
    `${stop(0.4, color, 0.08 * fraction * darkness)}${stop(1, color, 0)}</radialGradient>` +
    `<g transform="${place_} scale(${MOON_RADIUS})" opacity="${short(presence)}">` +
    `<circle r="6" fill="url(#halo)"/>` +
    // At night the unlit side still hides the stars behind it. By day it is just sky.
    `<circle r="1" fill="#131d36" opacity="${short(darkness)}"/>` +
    `<path d="${lit}" fill="${color}" transform="rotate(${short(-litEdge)})"/></g>`
  )
}

/** Clouds drift one way for good: one half fades out while the other takes over. */
function placeClouds(
  frame: SkyFrame,
  conditions: Conditions,
  toUrl: (picture: Pixels) => string,
): string {
  if (conditions.cloud <= 0.01) return ""
  const { point, darkness, colors, appearance, instant } = frame
  const picture = drawClouds(
    {
      sun: point,
      cloud: conditions.cloud,
      darkness,
      // Other clouds every hour.
      drift: (Math.floor(instant / HOUR) % 1000) * 3.7,
      ...cloudColors(colors, darkness, conditions.rain, appearance),
    },
    {
      width: (WIDTH + DRIFT) / CLOUD_SCALE,
      height: HORIZON / CLOUD_SCALE,
      skyWidth: WIDTH / CLOUD_SCALE,
      letters: NAME_HEIGHT / HORIZON,
    },
  )
  const size = `width="${WIDTH + DRIFT}" height="${HORIZON}"`
  const image = `<image id="clouds" x="${-DRIFT / 2}" ${size} preserveAspectRatio="none" href="${toUrl(picture)}"/>`
  return `<defs>${image}</defs><use class="clouds" href="#clouds"/><use class="clouds" href="#clouds"/>`
}

/** Streaks or flakes that repeat after one height of the sky, so that they never stop falling. */
function drawFalling({ rain, snow }: Conditions): string {
  if (rain === 0) return ""
  const layer = (count: number, length: number, seed: number) =>
    Array.from({ length: count }, (_, index) => {
      const x = hash(index, seed) * WIDTH
      const y = hash(index, seed + 7) * HORIZON
      return `M${short(x)} ${short(y)}v${length}`
    }).join("")
  const count = Math.round(40 + 120 * rain)
  const [far, near] = snow
    ? [layer(count, 0, 1), layer(count / 2, 0, 2)]
    : [layer(count, 22, 1), layer(count / 2, 34, 2)]
  const falling = (name: string, path: string, width: number) =>
    `<g class="${name}"><path id="${name}" d="${path}" stroke-width="${width}"/>` +
    `<use href="#${name}" y="${-HORIZON}"/></g>`
  return (
    `<g mask="url(#thin)" stroke="#fff" stroke-linecap="round" opacity="${snow ? 0.85 : 0.45}">` +
    `${falling("far", far, snow ? 4 : 1.2)}${falling("near", near, snow ? 7 : 1.8)}</g>`
  )
}

/** The disc, and the light around it, which goes a little past the horizon. See Sun.css. */
function drawSun({ point, darkness, sunshine }: SkyFrame, glare: number): string {
  if (darkness === 1) return ""
  const opacity = short((1 - darkness) * (0.72 + 0.28 * sunshine))
  const [x, y] = [short(point.x * WIDTH), short(point.y * HORIZON)]
  const light = sunshine * glare
  const glow = [
    [0, 0.62],
    [32, 0.42],
    [80, 0.2],
    [144, 0.07],
    [224, 0],
  ] as const
  const stops = glow.map(([distance, share]) =>
    stop((SUN_RADIUS + distance) / GLOW_RADIUS, "#fff", share * light),
  )
  return (
    `<radialGradient id="glow">${stops.join("")}</radialGradient>` +
    `<g opacity="${opacity}"><g mask="url(#light)">` +
    `<circle cx="${x}" cy="${y}" r="${GLOW_RADIUS}" fill="url(#glow)"/></g>` +
    `<circle cx="${x}" cy="${y}" r="${SUN_RADIUS}" fill="#fff" clip-path="url(#sky)"/></g>`
  )
}

/** Only for those who didn't ask for less motion. Without it, one half of the clouds just shows. */
function motion(conditions: Conditions | null): string {
  const wind = conditions ? windStrength(conditions) : 0
  const seconds = short(DRIFT / (CLOUD_SPEED * Math.max(LEAST_WIND, Math.abs(wind))))
  const [from, to] = wind < 0 ? [DRIFT / 2, -DRIFT / 2] : [-DRIFT / 2, DRIFT / 2]
  const [far, near] = conditions?.snow ? [14, 9] : [0.8, 0.55]
  return (
    ".clouds+.clouds{opacity:0}" +
    "@media (prefers-reduced-motion:no-preference){" +
    `.clouds{animation:drift ${seconds}s linear infinite}` +
    `.clouds+.clouds{animation-delay:-${short(Number(seconds) / 2)}s}` +
    ".stars{animation:twinkle 4s ease-in-out infinite alternate}" +
    ".stars+.stars{animation-duration:5.3s}.stars+.stars+.stars{animation-duration:3.1s}" +
    `.far{animation:fall ${far}s linear infinite}.near{animation:fall ${near}s linear infinite}}` +
    `@keyframes drift{from{opacity:0;transform:translateX(${from}px)}50%{opacity:1}` +
    `to{opacity:0;transform:translateX(${to}px)}}` +
    "@keyframes twinkle{to{opacity:.7}}" +
    `@keyframes fall{to{transform:translateY(${HORIZON}px)}}`
  )
}

/** Such as "3 PM, partly cloudy, 31°C". The full hour, because the picture is shown for about one. */
function describe(frame: SkyFrame, conditions: Conditions | null): string {
  const hour = hourIn(frame.place, Math.floor(frame.instant / HOUR) * HOUR)
  if (!conditions) return hour
  const degrees = formatMeasure("temperature", conditions.temperature, unitsFor())
  return `${hour}, ${conditions.description}, ${degrees}C`
}

interface Moment {
  instant: number
  /** Null while they are unknown. The sky is clear then, as on the page. */
  conditions: Conditions | null
  appearance: Appearance
}

/** An SVG of the sky over the city at a moment. `toUrl` turns the clouds into the address of a PNG. */
export function drawBanner(
  { instant, conditions, appearance }: Moment,
  toUrl: (picture: Pixels) => string,
): string {
  const place = profile.location
  const cloud = conditions?.cloud ?? 0
  const frame = createFrame(instant, place, cloud, appearance)
  const { zenith, middle, horizon } = frame.colors
  const variables = skyVariables(frame)
  const ink = variables["--sky-ink"]
  const left = short(SIDE - nameOutline.left * NAME_SCALE)
  const name =
    `<path id="name" d="${nameOutline.path}" ` +
    `transform="translate(${left} ${HORIZON}) scale(${NAME_SCALE.toFixed(5)})"/>`
  const sun = `cx="${short(frame.point.x * WIDTH)}" cy="${short(frame.point.y * HORIZON)}"`
  const fade = (id: string, from: number, to: number, start: number, end: number) =>
    `<linearGradient id="${id}-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${short(from)}" y2="${short(to)}">` +
    `${stop(0, "#fff", start)}${stop(1, "#fff", end)}</linearGradient>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}">` +
    `<path d="M0 0h${WIDTH}v${HEIGHT}H0z" fill="url(#${id}-fade)"/></mask>`
  const words = (x: number, anchor: string, text: string) =>
    `<text x="${x}" y="${WORDS}" text-anchor="${anchor}">${text}</text>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`,
    `<style>${motion(conditions)}</style>`,
    // The same steps as in SkyBackdrop.css.
    `<linearGradient id="air" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${HEIGHT}">`,
    ...(
      [
        [0, zenith],
        [0.36, mixColors(middle, zenith, 0.22)],
        [0.5, mixColors(horizon, middle, 0.7)],
        [0.78, mixColors(horizon, middle, 0.2)],
        [1, horizon],
      ] as const
    ).map(([offset, color]) => stop((offset * HORIZON) / HEIGHT, color)),
    stop(1, mixColors(horizon, variables["--sky-shade"], 0.16)),
    "</linearGradient>",
    `<clipPath id="frame"><rect width="${WIDTH}" height="${HEIGHT}" rx="24"/></clipPath>`,
    `<clipPath id="sky"><path d="M0 0h${WIDTH}v${HORIZON - 1}H0z"/></clipPath>`,
    `<clipPath id="sun" clip-path="url(#sky)"><circle ${sun} r="${SUN_RADIUS}"/></clipPath>`,
    fade("light", HORIZON, HORIZON + TAILS + 12, 1, 0),
    fade("thin", HORIZON - NAME_HEIGHT, HORIZON, 1, 0),
    `<g clip-path="url(#frame)">`,
    `<path d="M0 0h${WIDTH}v${HEIGHT}H0z" fill="url(#air)"/>`,
    drawStars(frame, cloud),
    drawMoon(frame, cloud),
    conditions && placeClouds(frame, conditions, toUrl),
    conditions && drawFalling(conditions),
    drawSun(frame, Number(variables["--glare"])),
    `<g fill="${ink}">${name}</g>`,
    `<g clip-path="url(#sun)" fill="${variables["--sky-ink-on-sun"]}" opacity="${variables["--daylight"]}"><use href="#name"/></g>`,
    `<g fill="${ink}" font-family="${FONTS}" font-size="${WORDS_SIZE}" font-weight="500">`,
    words(SIDE, "start", `${copy.sky.home} ${place.city}`),
    words(WIDTH - SIDE, "end", describe(frame, conditions)),
    "</g></g></svg>\n",
  ]
    .filter(Boolean)
    .join("")
}
