"use client";

import { useEffect, useRef } from "react";

/*
  LiquidSky — the whole background in one fragment shader.
  A slow, domain-warped swirl of sky blue and cream with lavender fringes, printed in a
  fine halftone where the colours meet. Big soft glowing stars drift through it, each
  sitting in its own pool of blue. Film grain and a few flecks of dust sit on top.
  The music's low end makes the stars swell and the liquid lean, and clicking to enter
  sends a ripple out from the click while the washed-out colours bloom.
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
uniform float uLevel;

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

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  float aspect = uRes.x / uRes.y;
  float t = uTime;

  // The ripple from the click that let the visitor in.
  float rt = t - uRipple.z;
  vec2 rd = uv - uRipple.xy;
  float rl = length(rd);
  float ring = 0.0;
  if (rt > 0.0 && rt < 4.0) {
    ring = sin(rl * 26.0 - rt * 10.0) * exp(-abs(rl - rt * 0.75) * 5.0) * exp(-rt * 0.9);
  }
  vec2 p = uv + rd / (rl + 1e-3) * ring * 0.04;

  // The pointer stirs the liquid around it.
  vec2 md = p - uMouse;
  p += vec2(-md.y, md.x) * exp(-dot(md, md) * 9.0) * 0.22;

  // Domain-warped swirl.
  float s = t * 0.04;
  vec2 q = p * 1.1;
  vec2 a = vec2(fbm(q + vec2(0.0, s)), fbm(q + vec2(5.2, 1.3) - s));
  vec2 b = vec2(fbm(q + 2.7 * a + vec2(1.7, 9.2) + s * 1.3), fbm(q + 2.7 * a + vec2(8.3, 2.8) - s * 0.9));
  float f = fbm(q + 2.5 * b + vec2(uLevel * 0.12, 0.0));

  // Glowing stars, each pulling a pool of blue around itself.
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
    float r = (0.05 + 0.045 * hash(vec2(fi, 3.7))) * (1.0 + uLevel * 0.12);
    vec2 sp = rot(t * 0.05 * (hash(vec2(fi, 9.9)) - 0.5) + fi) * (uv - anchor - drift);
    float d = sdStar5(sp, r, 0.52) - r * 0.16;
    pool = max(pool, exp(-max(d, 0.0) * 8.0));
    glow = max(glow, exp(-max(d, 0.0) * (30.0 - uLevel * 8.0)));
    core = max(core, 1.0 - smoothstep(-r * 0.25, r * 0.12, d));
  }

  float v = clamp(smoothstep(0.37, 0.55, f) + pool * 0.9, 0.0, 1.0);
  float deep = clamp(smoothstep(0.58, 0.78, f) * 0.6 + pool * 0.5, 0.0, 1.0);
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

  // Stars on top: blurry white glow, brighter on the beat.
  col = mix(col, vec3(1.0), glow * (0.5 + uLevel * 0.4));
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

export function LiquidSky({ entered, ripple, readLevel }: {
  entered: boolean;
  /** Where the entering click landed, in client pixels. */
  ripple: { x: number; y: number } | null;
  /** The music's current low-end level, 0 to 1. */
  readLevel: () => number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ entered, ripple, readLevel });
  state.current = { entered, ripple, readLevel };

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const gl = element.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });
    if (!gl) return;
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) return;
    const program = gl.createProgram()!;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("uRes"), uTime = u("uTime"), uDpr = u("uDpr"), uMouse = u("uMouse");
    const uEnter = u("uEnter"), uRipple = u("uRipple"), uLevel = u("uLevel");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    // The pointer, eased so the stirring trails behind it.
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const toUv = (clientX: number, clientY: number) => {
      const rect = element.getBoundingClientRect();
      return { x: (clientX - rect.left - rect.width / 2) / rect.height, y: -(clientY - rect.top - rect.height / 2) / rect.height };
    };
    const move = (event: PointerEvent) => {
      const point = toUv(event.clientX, event.clientY);
      mouse.tx = point.x;
      mouse.ty = point.y;
    };
    window.addEventListener("pointermove", move, { passive: true });

    let frame = 0;
    let time = 0;
    let last = performance.now();
    let enter = state.current.entered ? 1 : 0;
    let level = 0;
    let rippleKey: object | null = null;
    let rippleAt = { x: 0, y: 0, t: -10 };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const { entered: isIn, ripple: hit, readLevel: read } = state.current;
      time += dt * (still.matches ? 0.25 : 1) * (0.55 + enter * 0.45);
      enter += ((isIn ? 1 : 0) - enter) * Math.min(dt * 1.6, 1);
      const target = isIn ? read() : 0;
      level += (target - level) * Math.min(dt * (target > level ? 18 : 5), 1);
      mouse.x += (mouse.tx - mouse.x) * Math.min(dt * 3, 1);
      mouse.y += (mouse.ty - mouse.y) * Math.min(dt * 3, 1);
      if (hit && hit !== rippleKey) {
        rippleKey = hit;
        const point = toUv(hit.x, hit.y);
        rippleAt = { x: point.x, y: point.y, t: time };
      }

      gl.uniform2f(uRes, element.width, element.height);
      gl.uniform1f(uTime, time + 40);
      gl.uniform1f(uDpr, dpr);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uEnter, enter);
      gl.uniform3f(uRipple, rippleAt.x, rippleAt.y, rippleAt.t + 40);
      gl.uniform1f(uLevel, still.matches ? level * 0.3 : level);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!element.dataset.ready) element.dataset.ready = "";
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return <div className="sky" aria-hidden="true"><canvas ref={canvas} className="sky-canvas" /></div>;
}
