import { hexToRgb } from "../../../lib/color"
import type { Moon } from "../astronomy"
import type { Point } from "../frame"
import { altitudeToY, hourAngleToX, NIGHT_SPAN, RISE } from "../projection"
import { skyFragment, skyVertex, starFragment, starVertex } from "./shaders"
import { stars } from "./stars.data"

/** One sky at one moment. */
export interface Scene {
  sun: Point
  moon: Moon
  latitude: number
  sidereal: number
  darkness: number
  cloud: number
  /** How thickly it rains or snows, from 0 to 1. */
  rain: number
  /** From 0 for rain to 1 for snow. */
  snow: number
  /** Streaks of wind, from -1 for blowing left to 1 for blowing right. */
  gust: number
  /** How polluted the air is, from 0 to 1. */
  dust: number
  /** How far the wind has carried the clouds and the dust, and the streaks. */
  drift: number
  travel: number
  /** The colors of clouds, and of specks of dust. */
  lit: string
  shade: string
  grit: string
}

/** A scene, and the part of the width it covers, as fractions. */
export interface View {
  scene: Scene
  from: number
  to: number
}

export interface Renderer {
  /** Matches the canvas to its size on the page. A lower quality draws fewer pixels. */
  resize: (quality: number) => void
  draw: (views: readonly View[], seconds: number) => void
}

/** Keeps large, dense screens affordable. Clouds are soft enough not to need every pixel. */
const MAX_PIXELS = 1_400_000
const RADIANS = Math.PI / 180
/** Degrees of sky across a width equal to the height, at which constellations keep their shape. */
const SQUARE_SPAN = 82

/**
 * Spots software rendering by name. Chrome normally declines the context by itself, but not when
 * it was started without a graphics card in the first place.
 */
function isSoftware(gl: WebGL2RenderingContext): boolean {
  const info = gl.getExtension("WEBGL_debug_renderer_info")
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
}

type Uniforms = Record<string, number | readonly number[]>

/** Compiles in the background where the browser can. On Windows it can take most of a second. */
async function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  const background = gl.getExtension("KHR_parallel_shader_compile")
  while (
    background &&
    !gl.isContextLost() &&
    !gl.getProgramParameter(program, background.COMPLETION_STATUS_KHR)
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reasons = gl.getAttachedShaders(program)!.map((shader) => gl.getShaderInfoLog(shader))
    throw new Error(`Sky shader failed: ${gl.getProgramInfoLog(program)} ${reasons.join(" ")}`)
  }

  const locations = new Map<string, WebGLUniformLocation | null>()
  return {
    program,
    /** Activates the program and sets its uniforms. Names it doesn't use are skipped. */
    use(uniforms: Uniforms) {
      gl.useProgram(program)
      for (const [name, value] of Object.entries(uniforms)) {
        if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
        const location = locations.get(name) ?? null
        if (typeof value === "number") gl.uniform1f(location, value)
        else if (value.length === 2) gl.uniform2fv(location, value)
        else gl.uniform3fv(location, value)
      }
    },
  }
}

/**
 * Draws stars, moon, clouds and whatever falls. Returns null where WebGL 2 is missing, or would run without
 * a graphics card: drawing clouds on the processor would freeze the whole page.
 */
export async function createRenderer(canvas: HTMLCanvasElement): Promise<Renderer | null> {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    failIfMajorPerformanceCaveat: true,
    powerPreference: "low-power",
  })
  if (!gl || isSoftware(gl)) return null

  const [starProgram, skyProgram] = await Promise.all([
    createProgram(gl, starVertex, starFragment),
    createProgram(gl, skyVertex, skyFragment),
  ])

  const starField = gl.createVertexArray()
  gl.bindVertexArray(starField)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, stars, gl.STATIC_DRAW)
  const attribute = gl.getAttribLocation(starProgram.program, "star")
  gl.enableVertexAttribArray(attribute)
  gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0)
  const emptyField = gl.createVertexArray()

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  let density = 1

  const drawView = ({ scene, from, to }: View, seconds: number) => {
    const { height } = canvas
    const left = Math.round(from * canvas.width)
    const width = Math.round(to * canvas.width) - left
    if (width <= 0) return
    gl.viewport(left, 0, width, height)
    gl.scissor(left, 0, width, height)

    const litEdge = scene.moon.litEdge * RADIANS
    const uniforms: Uniforms = {
      size: [width, height],
      left,
      density,
      time: seconds % 3600,
      // A narrow sky shows fewer degrees, rather than squeezing the constellations.
      projection: [RISE, Math.min(NIGHT_SPAN, (SQUARE_SPAN * width) / height)],
      latitude: scene.latitude * RADIANS,
      sidereal: scene.sidereal,
      darkness: scene.darkness,
      cloud: scene.cloud,
      rain: scene.rain,
      snow: scene.snow,
      gust: scene.gust,
      dust: scene.dust,
      drift: scene.drift,
      travel: scene.travel,
      sun: [scene.sun.x, scene.sun.y],
      moon: [hourAngleToX(scene.moon.hourAngle), altitudeToY(scene.moon.altitude)],
      moonRadius: Math.max(13, Math.min(22, canvas.clientWidth * 0.018)) * density,
      moonFraction: scene.moon.fraction,
      // Screen y points down, and the angle is measured counterclockwise from up.
      moonLight: [-Math.sin(litEdge), -Math.cos(litEdge)],
      lit: hexToRgb(scene.lit),
      shade: hexToRgb(scene.shade),
      grit: hexToRgb(scene.grit),
    }

    if (scene.darkness > 0) {
      gl.bindVertexArray(starField)
      starProgram.use(uniforms)
      gl.drawArrays(gl.POINTS, 0, stars.length / 3)
    }
    gl.bindVertexArray(emptyField)
    skyProgram.use(uniforms)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return {
    resize(quality) {
      const { clientWidth, clientHeight } = canvas
      const wanted = Math.min(window.devicePixelRatio, 2)
      const affordable = Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight || 1))
      density = Math.min(wanted, affordable) * quality
      canvas.width = Math.round(clientWidth * density)
      canvas.height = Math.round(clientHeight * density)
    },

    draw(views, seconds) {
      gl.disable(gl.SCISSOR_TEST)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.SCISSOR_TEST)
      for (const view of views) drawView(view, seconds)
    },
  }
}
