"use client";

import { useEffect, useRef, useState } from "react";

/*
  LiquidSky — the whole background in one fragment shader.
  A slow, domain-warped swirl of sky blue and cream with lavender fringes, printed in a
  fine halftone where the colours meet. Big soft glowing stars drift through it, each
  sitting in its own pool of blue. Film grain and a few flecks of dust sit on top.
  Clicking to enter sends a ripple out from the click while the washed-out colours bloom.

  Whatever is playing moves it, gently: every kick thumps the sky (it lunges toward you
  and settles back, and the stars bump with it), the bass stirs the swirl, the mids
  deepen the blue a touch, it flows a little faster when the track is loud, and each
  star swells softly with its own part of the sound. No flashes: the colours stay put.

  The sky never leaves the page blank. Under the canvas sits a still of it (a picture in
  public/ until the live sky has drawn, then a copy of the live one, refreshed every few
  seconds). The canvas hides whenever it can't show the sky (no WebGL, the phone took the
  GPU, something drew wrong), so the still shows, and a new canvas takes over if the GPU
  doesn't come back. The pictures in public/ are this shader at rest: re-render them if it changes.
*/

const vertexSource = "attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }";

const fragmentSource = /* glsl */ `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
uniform vec2 uMouse;
uniform float uEnter;
uniform vec3 uRipple;
// Kick, bass, mids and highs, 0 to 1, eased (one per star).
uniform vec4 uBands;
// The swirl's own clock, which runs faster when the music is loud.
uniform float uFlow;
// When (on uTime's clock) the last four kicks landed.
uniform vec4 uKicks;
// 1 while the stars have come loose from the sky (they bounce around the playground below the page instead).
uniform float uLoose;

const vec3 CREAM = vec3(0.953, 0.957, 0.906);
const vec3 SKY = vec3(0.471, 0.769, 0.898);
const vec3 AZURE = vec3(0.235, 0.553, 0.925);
const vec3 LAVENDER = vec3(0.788, 0.761, 0.910);

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = turn * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v;
}

// Five-pointed star, distance to its edge (Inigo Quilez).
float sdStar5(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

mat2 rot(float a) { float c = cos(a); float s = sin(a); return mat2(c, -s, s, c); }

// One kick's thump, \`kt\` seconds after it landed: in within 40 ms, settled in about a third of a second.
float kickPunch(float kt) {
  return kt < 0.0 ? 0.0 : smoothstep(0.0, 0.04, kt) * exp(-kt * 7.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  float aspect = uRes.x / uRes.y;
  float t = uTime;
  float bass = uBands.y;
  float mids = uBands.z;

  // The ripple from the click that let the visitor in.
  float rt = t - uRipple.z;
  vec2 rd = uv - uRipple.xy;
  float rl = length(rd);
  float ring = 0.0;
  if (rt > 0.0 && rt < 4.0) {
    ring = sin(rl * 26.0 - rt * 10.0) * exp(-abs(rl - rt * 0.75) * 5.0) * exp(-rt * 0.9);
  }
  vec2 p = uv + rd / (rl + 1e-3) * ring * 0.04;

  // Every kick thumps: the liquid lunges toward you, then settles back.
  float punch = min(kickPunch(t - uKicks.x) + kickPunch(t - uKicks.y) + kickPunch(t - uKicks.z) + kickPunch(t - uKicks.w), 1.0);
  p *= 1.0 - punch * 0.04;

  // The pointer stirs the liquid around it.
  vec2 md = p - uMouse;
  p += vec2(-md.y, md.x) * exp(-dot(md, md) * 9.0) * 0.22;

  // Domain-warped swirl; the bass stirs it.
  float s = uFlow * 0.04;
  vec2 q = p * 1.1;
  vec2 a = vec2(fbm(q + vec2(0.0, s)), fbm(q + vec2(5.2, 1.3) - s));
  vec2 b = vec2(fbm(q + 2.7 * a + vec2(1.7, 9.2) + s * 1.3), fbm(q + 2.7 * a + vec2(8.3, 2.8) - s * 0.9));
  float f = fbm(q + (2.5 + bass * 0.2) * b + vec2(bass * 0.08, 0.0));

  // Glowing stars, each pulling a pool of blue around itself, swelling with its own band and bumping on the kick.
  float pool = 0.0;
  float glow = 0.0;
  float core = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 anchor = vec2(
      (hash(vec2(fi, 1.3)) - 0.5) * aspect * 0.95,
      (hash(vec2(fi, 7.1)) - 0.5) * 0.8
    );
    vec2 drift = vec2(sin(t * (0.07 + fi * 0.013) + fi * 2.1), cos(t * (0.06 + fi * 0.011) + fi * 1.7)) * 0.07;
    float lv = dot(uBands, vec4(equal(vec4(fi), vec4(0.0, 1.0, 2.0, 3.0))));
    float r = (0.05 + 0.045 * hash(vec2(fi, 3.7))) * (1.0 + lv * 0.12 + punch * 0.08);
    vec2 sp = rot(t * 0.05 * (hash(vec2(fi, 9.9)) - 0.5) + fi) * (uv - anchor - drift);
    float d = sdStar5(sp, r, 0.52) - r * 0.16;
    pool = max(pool, exp(-max(d, 0.0) * 8.0));
    glow = max(glow, exp(-max(d, 0.0) * (30.0 - lv * 5.0)) * (0.5 + lv * 0.15));
    core = max(core, 1.0 - smoothstep(-r * 0.25, r * 0.12, d));
  }
  pool *= 1.0 - uLoose;
  glow *= 1.0 - uLoose;
  core *= 1.0 - uLoose;

  float v = clamp(smoothstep(0.37, 0.55, f) + pool * 0.9, 0.0, 1.0);
  float deep = clamp(smoothstep(0.58 - mids * 0.04, 0.78, f) * (0.6 + mids * 0.08) + pool * 0.5, 0.0, 1.0);
  vec3 blue = mix(SKY, AZURE, deep);

  // Where cream meets blue: a lavender fringe printed in halftone dots.
  float band = 4.0 * v * (1.0 - v);
  float cell = 3.6 * uDpr;
  vec2 hp = rot(0.785) * frag / cell;
  float dotDist = length(fract(hp) - 0.5);
  float radius = sqrt(v) * 0.74;
  float aa = 1.0 / cell;
  float dotMask = 1.0 - smoothstep(radius - aa, radius + aa, dotDist);
  vec3 smooth_ = mix(mix(CREAM, blue, v), LAVENDER, band * 0.5);
  vec3 printed = mix(CREAM, mix(blue, LAVENDER, band * 0.7), dotMask);
  vec3 col = mix(smooth_, printed, band * 0.75);
  // A faint dot screen across the cream, like the paper it's printed on.
  col *= 1.0 - 0.03 * (1.0 - smoothstep(0.18 - aa, 0.18 + aa, dotDist)) * (1.0 - v);

  // Stars on top: blurry white glow.
  col = mix(col, vec3(1.0), glow);
  col = mix(col, vec3(1.0), core);

  // Before entering, everything is washed out and still.
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  vec3 washed = mix(vec3(lum) * vec3(0.93, 0.96, 1.04), col, 0.45) * 0.9 + 0.08;
  col = mix(washed, col, uEnter);

  // Film grain, a few flecks of dust and a soft vignette.
  col += (hash(frag + fract(t * 7.0) * 91.0) - 0.5) * 0.055;
  float fleck = step(0.99975, hash(floor(frag / (2.0 * uDpr)) + floor(t * 6.0) * 1.37));
  col = mix(col, vec3(1.0), fleck * 0.7);
  float vignette = clamp(pow(length(uv / vec2(aspect, 1.0)) * 1.25, 3.0), 0.0, 1.0);
  col = mix(col, col * vec3(0.8, 0.88, 1.0), vignette * 0.5);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Where the sky is, kept outside the canvas so a fresh canvas carries on from the same spot. */
type Motion = {
  time: number;
  enter: number;
  bands: number[];
  energy: number;
  flow: number;
  kicks: number[];
  kickCount: number;
  armed: boolean;
  mouse: { x: number; y: number; tx: number; ty: number };
  rippleKey: object | null;
  rippleAt: { x: number; y: number; t: number };
  loose: number;
};

const freshMotion = (entered: boolean): Motion => ({
  time: 0, enter: entered ? 1 : 0, bands: [0, 0, 0, 0], energy: 0, flow: 0, kicks: [-10, -10, -10, -10], kickCount: 0, armed: true,
  mouse: { x: 0, y: 0, tx: 0, ty: 0 }, rippleKey: null, rippleAt: { x: 0, y: 0, t: -10 }, loose: 0,
});

// The music's part of the motion, back to quiet. Used when bad numbers got in.
function settle(m: Motion) {
  if (!Number.isFinite(m.time)) m.time = 0;
  m.bands.fill(0);
  m.energy = 0;
  m.flow = m.time;
  m.kicks.fill(-10);
  m.armed = true;
  m.mouse = { x: 0, y: 0, tx: 0, ty: 0 };
}

// Spots checked on the canvas. The sky is never pure black or pure white at all of them,
// so if it is, the canvas isn't showing the sky.
const SPOTS = [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]];
const flat = (r: number, g: number, b: number) => Math.max(r, g, b) <= 3 || Math.min(r, g, b) >= 252;

/** Where one of the sky's stars is on screen, in CSS pixels from the sky's top left. */
export type SkyStar = { x: number; y: number; radius: number; angle: number };
/**
 * Shared with the playground below the page (src/components/playground.tsx): the sky
 * says where its four stars are every frame, and the playground says when they've come
 * loose, so the sky stops drawing them and they can bounce around instead.
 */
export type SkyLink = { loose: boolean; stars: SkyStar[] };

// The shader's hash, step for step in 32-bit floats like the GPU, so the stars land in the same spots.
const f32 = Math.fround;
const fract32 = (x: number) => f32(x - Math.floor(x));
function hash(x: number, y: number) {
  let px = fract32(f32(f32(x) * f32(234.34)));
  let py = fract32(f32(f32(y) * f32(435.345)));
  const d = f32(f32(px * f32(px + f32(34.23))) + f32(py * f32(py + f32(34.23))));
  px = f32(px + d);
  py = f32(py + d);
  return fract32(f32(px * py));
}

/** The sky's stars at time `t` (the shader's uTime) on a sky `width` by `height` CSS pixels, at rest. */
function skyStars(t: number, width: number, height: number, out: SkyStar[]) {
  const aspect = width / height;
  for (let i = 0; i < 4; i++) {
    const x = (hash(i, 1.3) - 0.5) * aspect * 0.95 + Math.sin(t * (0.07 + i * 0.013) + i * 2.1) * 0.07;
    const y = (hash(i, 7.1) - 0.5) * 0.8 + Math.cos(t * (0.06 + i * 0.011) + i * 1.7) * 0.07;
    const star = (out[i] ??= { x: 0, y: 0, radius: 0, angle: 0 });
    star.x = width / 2 + x * height;
    star.y = height / 2 - y * height;
    star.radius = (0.05 + 0.045 * hash(i, 3.7)) * height;
    // The shader turns the star the other way round, and its y points up.
    star.angle = -(t * 0.05 * (hash(i, 9.9) - 0.5) + i);
  }
  return out;
}

export function LiquidSky({ entered, ripple, readBands, link }: {
  entered: boolean;
  /** Where the entering click landed, or a star was placed or clicked, in client pixels. */
  ripple: { x: number; y: number } | null;
  /** The player's readBands; leave it out where nothing plays, and the sky just drifts. */
  readBands?: (now: number) => Float32Array;
  /** Only where there's a playground for the stars to come loose into. */
  link?: { current: SkyLink };
}) {
  const sky = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ entered, ripple, readBands, link });
  state.current = { entered, ripple, readBands, link };
  const motion = useRef<Motion | null>(null);
  // A new canvas gets a new GPU context. Bumped when the old canvas's is gone for good.
  const [generation, setGeneration] = useState(0);
  const swaps = useRef<number[]>([]);
  const still = useRef<string | null>(null);

  useEffect(() => () => {
    if (still.current) URL.revokeObjectURL(still.current);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const root = sky.current;
    if (!element || !root) return;
    const gl = element.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return;

    // Everything that lives on the GPU, which phones take away now and then (switching
    // apps, locking the screen, running low on memory). See `lose` for what happens then.
    const build = () => {
      const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
      const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
      const program = gl.createProgram();
      if (!vertex || !fragment || !program) return null;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        return null;
      }
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const u = (name: string) => gl.getUniformLocation(program, name);
      return {
        program, vertex, fragment, buffer,
        uRes: u("uRes"), uTime: u("uTime"), uDpr: u("uDpr"), uMouse: u("uMouse"), uEnter: u("uEnter"),
        uRipple: u("uRipple"), uBands: u("uBands"), uFlow: u("uFlow"), uKicks: u("uKicks"), uLoose: u("uLoose"),
      };
    };
    let scene = build();
    if (!scene) return;

    // Phones draw at one pixel per CSS pixel, under half the work of 1.5, which keeps
    // them cool and makes it less likely the phone takes the GPU away at all.
    const sharpest = window.matchMedia("(pointer: coarse)").matches ? 1 : 1.5;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, sharpest);
      const width = Math.round(element.clientWidth * dpr);
      const height = Math.round(element.clientHeight * dpr);
      if (element.width !== width || element.height !== height) {
        element.width = width;
        element.height = height;
      }
      gl.viewport(0, 0, width, height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);

    const m = (motion.current ??= freshMotion(state.current.entered));

    // The pointer, eased so the stirring trails behind it.
    const toUv = (clientX: number, clientY: number) => {
      const rect = element.getBoundingClientRect();
      return { x: (clientX - rect.left - rect.width / 2) / rect.height, y: -(clientY - rect.top - rect.height / 2) / rect.height };
    };
    const move = (event: PointerEvent) => {
      const point = toUv(event.clientX, event.clientY);
      m.mouse.tx = point.x;
      m.mouse.ty = point.y;
    };
    window.addEventListener("pointermove", move, { passive: true });

    // The music, eased per band: the kick quick, everything else slow, so nothing flickers.
    // Kicks are counted when the low end jumps, and each one thumps the sky. People who ask
    // for less motion get a gentler version with no thumps.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speeds = [[20, 5], [6, 2], [5, 2], [6, 2]];
    const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

    const advance = (now: number, dt: number) => {
      const { entered: isIn, ripple: hit, readBands: read } = state.current;
      const speed = 0.55 + m.enter * 0.45;
      m.time += dt * speed;
      m.enter += ((isIn ? 1 : 0) - m.enter) * Math.min(dt * 1.6, 1);
      const levels = isIn && read ? read(now) : null;
      const goals = (levels ? [levels[0], levels[1], levels[2], Math.max(levels[3], levels[4])] : [0, 0, 0, 0]).map(goal => (Number.isFinite(goal) ? goal : 0));
      goals.forEach((goal, i) => {
        const [up, down] = speeds[i];
        m.bands[i] += (goal * (calm ? 0.35 : 1) - m.bands[i]) * ease(goal > m.bands[i] ? up : down, dt);
      });
      const loudness = (goals[0] + goals[1] + goals[2] + goals[3]) / 4;
      m.energy += (loudness - m.energy) * ease(loudness > m.energy ? 2 : 1, dt);
      m.flow += dt * speed * (1 + m.energy * (calm ? 0.3 : 0.6));
      if (m.armed && goals[0] > 0.55 && m.time - m.kicks[(m.kickCount + 3) % 4] > 0.25) {
        if (!calm) m.kicks[m.kickCount++ % 4] = m.time;
        m.armed = false;
      } else if (goals[0] < 0.3) {
        m.armed = true;
      }
      m.mouse.x += (m.mouse.tx - m.mouse.x) * Math.min(dt * 3, 1);
      m.mouse.y += (m.mouse.ty - m.mouse.y) * Math.min(dt * 3, 1);
      if (hit && hit !== m.rippleKey) {
        m.rippleKey = hit;
        const point = toUv(hit.x, hit.y);
        m.rippleAt = { x: point.x, y: point.y, t: m.time };
      }
      // The stars leave the sky at once (the playground's are already in their spots) and come back gently.
      const shared = state.current.link?.current;
      if (shared) {
        const loose = shared.loose ? 1 : 0;
        m.loose += (loose - m.loose) * ease(loose > m.loose ? 14 : 2.5, dt);
        skyStars(m.time + 40, element.clientWidth, element.clientHeight, shared.stars);
      }
    };

    const paint = () => {
      if (!scene) return;
      gl.uniform2f(scene.uRes, element.width, element.height);
      gl.uniform1f(scene.uTime, m.time + 40);
      gl.uniform1f(scene.uDpr, dpr);
      gl.uniform2f(scene.uMouse, m.mouse.x, m.mouse.y);
      gl.uniform1f(scene.uEnter, m.enter);
      gl.uniform3f(scene.uRipple, m.rippleAt.x, m.rippleAt.y, m.rippleAt.t + 40);
      gl.uniform4f(scene.uBands, m.bands[0], m.bands[1], m.bands[2], m.bands[3]);
      gl.uniform1f(scene.uFlow, m.flow + 40);
      gl.uniform4f(scene.uKicks, m.kicks[0] + 40, m.kicks[1] + 40, m.kicks[2] + 40, m.kicks[3] + 40);
      gl.uniform1f(scene.uLoose, m.loose);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Whether what was just drawn is the sky. Read straight after drawing.
    const probe = new Uint8Array(4);
    const looksRight = () => SPOTS.some(([x, y]) => {
      gl.readPixels(Math.floor(element.width * x), Math.floor(element.height * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe);
      return !flat(probe[0], probe[1], probe[2]);
    });

    // Copies what was just drawn under the canvas (as --sky-still on the .sky), so if the
    // canvas ever has to hide, the sky stays where it was, only still, instead of the page
    // going blank. Taken every few seconds once the visitor is in.
    const keepStill = () => {
      const scale = Math.min(1, 1600 / Math.max(element.width, element.height));
      const copy = document.createElement("canvas");
      copy.width = Math.max(1, Math.round(element.width * scale));
      copy.height = Math.max(1, Math.round(element.height * scale));
      const context = copy.getContext("2d");
      if (!context) return;
      context.drawImage(element, 0, 0, copy.width, copy.height);
      const pixel = context.getImageData(copy.width >> 1, copy.height >> 1, 1, 1).data;
      if (pixel[3] === 0 || Math.max(pixel[0], pixel[1], pixel[2]) <= 3) return;
      copy.toBlob(blob => {
        copy.width = copy.height = 0;
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
          if (!root.isConnected) return URL.revokeObjectURL(url);
          const old = still.current;
          still.current = url;
          root.style.setProperty("--sky-still", `url("${url}")`);
          root.dataset.still = "";
          if (old) URL.revokeObjectURL(old);
        };
        image.onerror = () => URL.revokeObjectURL(url);
        image.src = url;
      }, "image/jpeg", 0.85);
    };

    let frame = 0;
    let last = performance.now();
    let checkAt = 0;
    let stillAt = last + 2000;
    let waiting = 0;

    const draw = (now: number) => {
      if (!scene || gl.isContextLost()) return lose();
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      advance(now, dt);
      paint();
      // Checked before the canvas first shows, then every couple of seconds.
      if (now >= checkAt) {
        const fine = looksRight();
        checkAt = now + (fine ? 2000 : 250);
        if (fine) {
          delete element.dataset.lost;
          if (element.dataset.ready === undefined) element.dataset.ready = "";
          if (m.enter > 0.99 && now >= stillAt) {
            keepStill();
            stillAt = now + 10000;
          }
        } else {
          // Bad numbers got in, or the GPU drew garbage: start the motion over, and keep
          // the canvas hidden until it draws the sky again.
          settle(m);
          element.dataset.lost = "";
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    // Swaps in a new canvas, and with it a new GPU context. Not while the page is in the
    // background: that's tried again when the visitor comes back. If the GPU keeps going
    // away, the still stays up until they do.
    const replace = () => {
      if (document.hidden) return;
      const now = performance.now();
      const recent = swaps.current.filter(at => now - at < 60000);
      if (recent.length >= 3) return;
      swaps.current = [...recent, now];
      setGeneration(count => count + 1);
    };

    // The phone took the GPU away. The canvas hides, so the still of the sky under it
    // shows instead of a black or blank screen. If the phone doesn't hand the GPU back
    // within a couple of seconds, a new canvas takes over.
    const lose = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      scene = null;
      element.dataset.lost = "";
      clearTimeout(waiting);
      waiting = window.setTimeout(replace, 2000);
    };
    const lost = (event: Event) => {
      // Without this the browser never hands the GPU back.
      event.preventDefault();
      lose();
    };
    const restored = () => {
      clearTimeout(waiting);
      scene = build();
      if (!scene) return replace();
      resize();
      checkAt = 0;
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };

    // Phones most often take the GPU away while the page is in the background, so the
    // still is brought up to date on the way out, and the sky is checked on the way back.
    const visibility = () => {
      if (document.hidden) {
        if (scene && !gl.isContextLost() && m.enter > 0.99) {
          paint();
          if (looksRight()) keepStill();
        }
      } else if (!scene || gl.isContextLost()) {
        swaps.current = [];
        clearTimeout(waiting);
        replace();
      }
    };

    element.addEventListener("webglcontextlost", lost);
    element.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", visibility);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(waiting);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      element.removeEventListener("webglcontextlost", lost);
      element.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", visibility);
      if (scene) {
        gl.deleteProgram(scene.program);
        gl.deleteShader(scene.vertex);
        gl.deleteShader(scene.fragment);
        gl.deleteBuffer(scene.buffer);
      }
    };
  }, [generation]);

  return (
    <div ref={sky} className="sky" data-entered={entered ? "" : undefined} aria-hidden="true">
      <canvas key={generation} ref={canvas} className="sky-canvas" />
    </div>
  );
}
