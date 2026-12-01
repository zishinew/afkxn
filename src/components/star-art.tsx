import { starColors, type StarFace, type StarLook, type StarShape } from "@/data/stars";

/**
 * How each shape is drawn, on a 100×100 grid: the outline, a little shine in the top
 * corner, and where the face sits (and how big it is).
 */
const shapes: Record<StarShape, { path: string; glint?: string; face: [number, number, number] }> = {
  star: {
    path: "M50 8L63.5 34.4L92.8 39.1L71.9 60.1L76.5 89.4L50 76L23.5 89.4L28.1 60.1L7.2 39.1L36.5 34.4Z",
    glint: "M37 42Q40 37 45 35",
    face: [50, 57, 1],
  },
  sparkle: {
    path: "M50 5C54 33 67 46 95 50C67 54 54 67 50 95C46 67 33 54 5 50C33 46 46 33 50 5Z",
    glint: "M47 31Q48 25 49 21",
    face: [50, 51, 0.78],
  },
  burst: {
    path: "M50 5L61.9 21.4L81.8 18.2L78.6 38.1L95 50L78.6 61.9L81.8 81.8L61.9 78.6L50 95L38.1 78.6L18.2 81.8L21.4 61.9L5 50L21.4 38.1L18.2 18.2L38.1 21.4Z",
    glint: "M31 41Q34 33 42 30",
    face: [50, 52, 1],
  },
  moon: {
    path: "M53.2 10.1A40 40 0 1 0 87.5 64A32 32 0 0 1 53.2 10.1Z",
    glint: "M22 38Q26 27 36 20",
    face: [30, 60, 0.8],
  },
};

function Face({ face }: { face: StarFace }) {
  if (face === "none") return null;
  const smile = <path d="M-6 5Q0 11 6 5" />;
  return <g className="star-face">
    <ellipse className="star-blush" cx="-14" cy="4" rx="4.5" ry="2.8" />
    <ellipse className="star-blush" cx="14" cy="4" rx="4.5" ry="2.8" />
    {face === "smile" && <><circle cx="-8" cy="-3" r="3.4" /><circle cx="8" cy="-3" r="3.4" />{smile}</>}
    {face === "wink" && <><circle cx="-8" cy="-3" r="3.4" /><path d="M4-2Q8-7 12-2" />{smile}</>}
    {face === "sleepy" && <><path d="M-12-3Q-8 1-4-3" /><path d="M4-3Q8 1 12-3" /><path d="M-3 7Q0 9 3 7" /></>}
  </g>;
}

/**
 * A visitor's star, drawn like the rest of the page: flat colour, an ink outline,
 * a patch of hatching underneath and a face if they gave it one. `closeUp` frames just
 * the face, for picking one when the whole star would be too small to tell them apart.
 */
export function StarArt({ color, shape, face, className, closeUp }: StarLook & { className?: string; closeUp?: boolean }) {
  const art = shapes[shape];
  const [x, y, size] = art.face;
  const reach = 24 * size;
  const view = closeUp ? `${x - reach} ${y - reach} ${reach * 2} ${reach * 2}` : "0 0 100 100";
  return <svg viewBox={view} className={["star-art", closeUp && "star-art-close", className].filter(Boolean).join(" ")} aria-hidden="true" focusable="false">
    <path d={art.path} fill={starColors[color]} />
    <path d={art.path} fill="url(#star-hatch)" mask="url(#star-hatch-fade)" className="star-hatch" />
    {art.glint && <path d={art.glint} className="star-glint" />}
    <path d={art.path} className="star-outline" />
    <g transform={`translate(${x} ${y}) scale(${size})`}><Face face={face} /></g>
  </svg>;
}

/** The hatching and its fade, used by every star on the page. Rendered once, inside `SketchFilters`. */
export function StarDefs() {
  return <>
    <pattern id="star-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-55)">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#0e1d4a" strokeWidth="2.4" />
    </pattern>
    <linearGradient id="star-hatch-ramp" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
      <stop offset="1" stopColor="#fff" stopOpacity="1" />
    </linearGradient>
    <mask id="star-hatch-fade" maskContentUnits="objectBoundingBox">
      <rect width="1" height="1" fill="url(#star-hatch-ramp)" />
    </mask>
  </>;
}
