/** GLSL for the sky overlay. Colors come out premultiplied, to be laid over the CSS gradient. */

export const starVertex = `#version 300 es
in vec3 star; // right ascension and declination in degrees, magnitude
uniform vec2 hero;
uniform float canvasHeight, sidereal, latitude, darkness, cloud, time, density;
uniform vec3 projection; // horizon, rise, degrees across the width
out float glow;

void main() {
  float hourAngle = mod(sidereal - star.x + 540.0, 360.0) - 180.0;
  float declination = radians(star.y);
  float altitude = sin(latitude) * sin(declination)
    + cos(latitude) * cos(declination) * cos(radians(hourAngle));
  vec2 place = vec2(
    0.5 + hourAngle / projection.z,
    projection.x - projection.y * altitude
  ) * hero;

  gl_Position = vec4(
    place.x / hero.x * 2.0 - 1.0,
    1.0 - place.y / canvasHeight * 2.0,
    0.0,
    1.0
  );
  if (altitude <= 0.0) gl_Position = vec4(2.0);
  gl_PointSize = density * clamp(9.0 - star.z * 1.5, 3.6, 11.0);

  // Bright stars come out first, and haze swallows the ones near the horizon.
  float out_ = smoothstep(star.z * 0.16, star.z * 0.16 + 0.35, darkness);
  float twinkle = 0.9 + 0.1 * sin(time * 1.7 + star.x * 13.0);
  glow = out_ * twinkle * clamp(1.15 - star.z * 0.17, 0.5, 1.0)
    * smoothstep(0.0, 0.3, altitude) * (1.0 - 0.75 * cloud);
}
`

export const starFragment = `#version 300 es
precision mediump float;
in float glow;
out vec4 color;

void main() {
  float distance = length(gl_PointCoord - 0.5) * 2.0;
  float light = glow * (smoothstep(0.5, 0.2, distance) + 0.35 * exp(-distance * 3.0))
    * smoothstep(1.0, 0.8, distance);
  color = vec4(light);
}
`

export const skyVertex = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(corner * 4.0 - 1.0, 0.0, 1.0);
}
`

export const skyFragment = `#version 300 es
precision highp float;
uniform vec2 hero, sun, moon, moonLight;
uniform float canvasHeight, time, cloud, rain, darkness, density, moonRadius, moonFraction;
uniform vec3 projection, lit, shade;
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(cell), hash(cell + vec2(1, 0)), u.x),
    mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), u.x),
    u.y
  );
}

float billows(vec2 p) {
  float sum = 0.0, weight = 0.5;
  for (int octave = 0; octave < 5; octave++) {
    sum += weight * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    weight *= 0.5;
  }
  return sum;
}

vec4 over(vec4 top, vec4 bottom) {
  return top + bottom * (1.0 - top.a);
}

vec4 drawMoon(vec2 pixel) {
  vec2 p = (pixel - moon * hero) / moonRadius;
  float distance = length(p);
  float presence = mix(0.4, 1.0, darkness) * (1.0 - 0.6 * cloud)
    * smoothstep(projection.x, projection.x - 0.05, moon.y);
  // Turn the disc so its lit side points up, then cut it along the terminator.
  vec2 turned = vec2(dot(p, vec2(-moonLight.y, moonLight.x)), dot(p, moonLight));
  float terminator = (1.0 - 2.0 * moonFraction) * sqrt(max(0.0, 1.0 - turned.x * turned.x));
  float sunlit = smoothstep(-0.06, 0.06, turned.y - terminator);
  float disc = smoothstep(1.0 + 1.5 / moonRadius, 1.0 - 1.5 / moonRadius, distance);
  float seas = 1.0 - 0.22 * smoothstep(0.42, 0.68, noise(p * 2.1 + 4.0));
  vec4 face = vec4(0.98, 0.97, 0.94, 1.0) * seas * sunlit;
  // At night the unlit side still hides the stars behind it. By day it is just sky.
  face = over(face, vec4(0.075, 0.115, 0.21, 1.0) * darkness);
  float halo = 0.22 * moonFraction * darkness * exp(-max(0.0, distance - 1.0) * 0.9);
  return (face * disc + vec4(0.98, 0.97, 0.94, 1.0) * halo * (1.0 - disc)) * presence;
}

vec4 drawClouds(vec2 place) {
  float height = 1.0 - place.y / projection.x;
  // Clouds bunch up toward the horizon, as they do overhead.
  float depth = 1.0 / (height * 0.85 + 0.3);
  vec2 p = vec2((place.x - 0.5) * hero.x / hero.y * depth * 1.25, depth * 2.6);
  p.x += time * 0.012;
  float shape = billows(p);
  vec2 toSun = normalize(vec2(sun.x - place.x, place.y - sun.y) + 0.001);
  float facing = shape - billows(p + toSun * vec2(0.22, -0.22));
  float threshold = mix(0.74, 0.2, sqrt(cloud));
  float cover = smoothstep(threshold, threshold + 0.3, shape) * smoothstep(0.0, 0.3, height);
  float light = clamp(0.5 + facing * 2.4 + (0.5 - shape) * 0.7, 0.0, 1.0);
  float alpha = cover * mix(0.9, 0.78, darkness) * smoothstep(0.0, 0.08, cloud);
  return vec4(mix(shade, lit, light), 1.0) * alpha;
}

float drawRain(vec2 pixel) {
  float streaks = 0.0;
  for (int layer = 0; layer < 3; layer++) {
    float scale = (7.0 + float(layer) * 4.0) * density;
    vec2 p = vec2(pixel.x + pixel.y * 0.07, pixel.y) / scale;
    float column = floor(p.x);
    float seed = hash(vec2(column, float(layer) * 17.0));
    float fall = p.y / 9.0 - time * (2.6 + seed * 1.2) + seed * 40.0;
    float present = step(hash(vec2(column, floor(fall))), rain * 0.6);
    float along = fract(fall);
    streaks += present * smoothstep(0.55, 0.95, along) * smoothstep(1.0, 0.95, along)
      * smoothstep(0.16, 0.0, abs(fract(p.x) - 0.5)) * 0.3;
  }
  return streaks;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, canvasHeight - gl_FragCoord.y);
  vec2 place = pixel / hero;
  color = drawMoon(pixel);
  if (cloud > 0.01) color = over(drawClouds(place), color);
  if (rain > 0.01) color = over(vec4(drawRain(pixel)), color);
  color *= smoothstep(projection.x, projection.x - 0.12, place.y);
}
`
