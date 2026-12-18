import type { CSSProperties, ReactNode } from "react";

type Glyph =
  | "snowflake"
  | "heart"
  | "star"
  | "sparkle"
  | "egg"
  | "flower"
  | "sun"
  | "leaf"
  | "firework"
  | "diamond"
  | "tag"
  | "bulb"
  | "gift"
  | "ornament"
  | "confetti"
  | "bow"
  | "pine";

type Layer = {
  glyph: Glyph;
  anim: "fall" | "float" | "twinkle";
  count: number;
  colors: string[];
  size: [number, number];
  opacity: [number, number];
  drift?: number;
};

const glyphs: Record<Glyph, ReactNode> = {
  snowflake: (
    <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
      <path d="M12 5l-2.2-2.2M12 5l2.2-2.2M12 19l-2.2 2.2M12 19l2.2 2.2M5 12l-2.2-2.2M5 12l-2.2 2.2M19 12l2.2-2.2M19 12l2.2 2.2" />
    </g>
  ),
  heart: (
    <path
      fill="currentColor"
      d="M12 21s-7.5-4.6-9.6-9.1C.8 8.5 2.9 4.5 6.6 4.1 9 3.9 10.8 5 12 6.7c1.2-1.7 3-2.8 5.4-2.6 3.7.4 5.8 4.4 4.2 7.8C19.5 16.4 12 21 12 21z"
    />
  ),
  star: (
    <path
      fill="currentColor"
      d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5z"
    />
  ),
  sparkle: (
    <path
      fill="currentColor"
      d="M12 1.5c.6 5.4 2.6 8.3 8.5 9-5.9.7-7.9 3.6-8.5 9-.6-5.4-2.6-8.3-8.5-9 5.9-.7 7.9-3.6 8.5-9z"
    />
  ),
  egg: (
    <>
      <path
        fill="currentColor"
        d="M12 2C8 2 4.5 8.2 4.5 13.5A7.5 7.5 0 0 0 12 21a7.5 7.5 0 0 0 7.5-7.5C19.5 8.2 16 2 12 2z"
      />
      <path
        fill="none"
        stroke="rgba(255,255,255,.7)"
        strokeWidth="1.3"
        strokeLinecap="round"
        d="M6 12l2.2 1.6L10 12l2 1.6 2-1.6 2 1.6L18 12"
      />
    </>
  ),
  flower: (
    <>
      <g fill="currentColor">
        <circle cx="12" cy="6" r="3.2" />
        <circle cx="17.4" cy="10" r="3.2" />
        <circle cx="15.3" cy="16.3" r="3.2" />
        <circle cx="8.7" cy="16.3" r="3.2" />
        <circle cx="6.6" cy="10" r="3.2" />
      </g>
      <circle cx="12" cy="12" r="2.4" fill="rgba(255,255,255,.75)" />
    </>
  ),
  sun: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" />
    </g>
  ),
  leaf: (
    <>
      <path
        fill="currentColor"
        d="M20.8 3.2C12.5 3 4.2 6.6 3.4 14.4c-.3 2.4.6 4.4 2.2 5.9l3-3c3 1 6.4.4 8.8-2.1 2.9-3 3.2-8 3.4-12z"
      />
      <path fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="1.4" strokeLinecap="round" d="M6 19l8-9" />
    </>
  ),
  firework: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6M4.5 4.5l4.3 4.3M15.2 15.2l4.3 4.3M19.5 4.5l-4.3 4.3M8.8 15.2l-4.3 4.3" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </g>
  ),
  diamond: <path fill="currentColor" d="M12 2l8 7-8 13L4 9l8-7z" />,
  tag: (
    <>
      <path fill="currentColor" d="M3 3h8.6L22 13.4 13.4 22 3 11.6V3z" />
      <circle cx="7.4" cy="7.4" r="1.6" fill="rgba(255,255,255,.85)" />
      <text x="12" y="16.8" fontSize="7" fontWeight="700" fill="rgba(255,255,255,.92)" textAnchor="middle">
        %
      </text>
    </>
  ),
  bulb: (
    <>
      <rect x="10.4" y="1.5" width="3.2" height="3.2" rx="1" fill="currentColor" />
      <path
        fill="currentColor"
        d="M12 5c-3.4 0-5.8 2.5-5.8 5.6 0 2 1 3.4 2 4.7l1 1.3h5.6l1-1.3c1-1.3 2-2.7 2-4.7C17.8 7.5 15.4 5 12 5z"
      />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="10" width="18" height="11" rx="1.5" fill="currentColor" />
      <rect x="2" y="7" width="20" height="4" rx="1.2" fill="currentColor" />
      <rect x="10.8" y="7" width="2.4" height="14" fill="rgba(255,255,255,.75)" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M12 7c-1-3-5-4-6-2s2 3 6 2zm0 0c1-3 5-4 6-2s-2 3-6 2z"
      />
    </>
  ),
  ornament: (
    <>
      <circle cx="12" cy="13" r="8.5" fill="currentColor" />
      <circle cx="12" cy="13" r="6" fill="rgba(255,255,255,.18)" />
      <rect x="10.5" y="2.5" width="3" height="3" rx="1" fill="currentColor" />
      <path d="M12 5.5v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 11c1.5-1.5 4.5-1.5 8 0" stroke="rgba(255,255,255,.55)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </>
  ),
  confetti: (
    <rect x="4" y="9" width="16" height="6" rx="1.5" fill="currentColor" />
  ),
  bow: (
    <>
      <path fill="currentColor" d="M12 12c-4-4-8-2-8 2s4 6 8 2c4 4 8 2 8-2s-4-6-8-2z" />
      <rect x="10.5" y="10.5" width="3" height="3" rx="1" fill="rgba(255,255,255,.8)" />
      <path d="M12 12v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  pine: (
    <>
      <path fill="currentColor" d="M12 2l-7 9h4l-5 8h16l-5-8h4z" />
      <rect x="10.5" y="19" width="3" height="3" rx="1" fill="currentColor" />
    </>
  ),
};

const snowColor = "color-mix(in srgb, var(--cp-primary) 25%, #fff)";
const softWhite = "color-mix(in srgb, var(--cp-secondary) 35%, #fff)";

const palettes: Record<string, Layer[]> = {
  christmas: [
    { glyph: "snowflake", anim: "fall", count: 90, colors: [snowColor, softWhite], size: [5, 12], opacity: [0.25, 0.55], drift: 20 },
    { glyph: "confetti", anim: "fall", count: 40, colors: ["#ef4444", "#22c55e", "#facc15"], size: [5, 11], opacity: [0.45, 0.8], drift: 16 },
    { glyph: "gift", anim: "float", count: 5, colors: ["var(--cp-primary)", "var(--cp-accent)"], size: [14, 22], opacity: [0.4, 0.7] },
    { glyph: "bow", anim: "float", count: 4, colors: ["var(--cp-secondary)", "var(--cp-primary)"], size: [12, 20], opacity: [0.4, 0.7] },
    { glyph: "pine", anim: "float", count: 5, colors: ["var(--cp-accent)"], size: [16, 26], opacity: [0.35, 0.65] },
    { glyph: "star", anim: "twinkle", count: 7, colors: ["var(--cp-secondary)"], size: [8, 14], opacity: [0.3, 0.55] },
    { glyph: "sparkle", anim: "twinkle", count: 9, colors: ["var(--cp-secondary)", "var(--cp-primary)"], size: [8, 14], opacity: [0.35, 0.6] },
  ],
  valentines: [
    { glyph: "heart", anim: "float", count: 16, colors: ["var(--cp-primary)", "var(--cp-secondary)", "var(--cp-accent)"], size: [14, 34], opacity: [0.2, 0.42] },
    { glyph: "sparkle", anim: "twinkle", count: 9, colors: ["var(--cp-secondary)", "var(--cp-primary)"], size: [10, 18], opacity: [0.3, 0.55] },
  ],
  easter: [
    { glyph: "egg", anim: "float", count: 12, colors: ["var(--cp-secondary)", "var(--cp-accent)", "var(--cp-primary)"], size: [14, 28], opacity: [0.3, 0.5] },
    { glyph: "flower", anim: "float", count: 8, colors: ["var(--cp-accent)", "var(--cp-secondary)"], size: [14, 26], opacity: [0.25, 0.45] },
    { glyph: "sparkle", anim: "twinkle", count: 7, colors: ["var(--cp-primary)", "var(--cp-secondary)"], size: [9, 16], opacity: [0.3, 0.5] },
  ],
  "mothers-day": [
    { glyph: "flower", anim: "float", count: 14, colors: ["var(--cp-primary)", "var(--cp-secondary)", "var(--cp-accent)"], size: [16, 32], opacity: [0.22, 0.42] },
    { glyph: "heart", anim: "float", count: 7, colors: ["var(--cp-secondary)", "var(--cp-primary)"], size: [12, 24], opacity: [0.2, 0.35] },
    { glyph: "sparkle", anim: "twinkle", count: 7, colors: ["var(--cp-secondary)"], size: [9, 16], opacity: [0.3, 0.5] },
  ],
  "fathers-day": [
    { glyph: "star", anim: "twinkle", count: 12, colors: ["var(--cp-secondary)", "var(--cp-primary)", "var(--cp-accent)"], size: [12, 24], opacity: [0.22, 0.42] },
    { glyph: "sparkle", anim: "twinkle", count: 8, colors: ["var(--cp-secondary)"], size: [9, 16], opacity: [0.28, 0.5] },
    { glyph: "diamond", anim: "float", count: 5, colors: ["var(--cp-accent)"], size: [12, 20], opacity: [0.15, 0.28] },
  ],
  summer: [
    { glyph: "sun", anim: "float", count: 6, colors: ["var(--cp-secondary)"], size: [24, 44], opacity: [0.25, 0.4] },
    { glyph: "leaf", anim: "float", count: 10, colors: ["var(--cp-primary)", "var(--cp-accent)"], size: [14, 28], opacity: [0.22, 0.4] },
    { glyph: "sparkle", anim: "twinkle", count: 8, colors: ["var(--cp-secondary)", "var(--cp-accent)"], size: [9, 16], opacity: [0.3, 0.5] },
  ],
  "black-friday": [
    { glyph: "tag", anim: "float", count: 10, colors: ["var(--cp-primary)", "var(--cp-accent)"], size: [16, 30], opacity: [0.22, 0.4] },
    { glyph: "sparkle", anim: "twinkle", count: 12, colors: ["var(--cp-secondary)"], size: [10, 20], opacity: [0.35, 0.6] },
    { glyph: "star", anim: "twinkle", count: 6, colors: ["var(--cp-primary)"], size: [10, 18], opacity: [0.2, 0.35] },
  ],
  "cyber-monday": [
    { glyph: "sparkle", anim: "twinkle", count: 14, colors: ["var(--cp-secondary)", "var(--cp-accent)"], size: [10, 20], opacity: [0.35, 0.6] },
    { glyph: "diamond", anim: "float", count: 8, colors: ["var(--cp-secondary)", "var(--cp-accent)"], size: [14, 26], opacity: [0.25, 0.42] },
  ],
  "new-year": [
    { glyph: "firework", anim: "twinkle", count: 10, colors: ["var(--cp-secondary)", "var(--cp-primary)", "var(--cp-accent)"], size: [18, 34], opacity: [0.35, 0.6] },
    { glyph: "diamond", anim: "fall", count: 18, colors: ["var(--cp-secondary)", "var(--cp-primary)", "var(--cp-accent)"], size: [6, 12], opacity: [0.45, 0.75], drift: 20 },
    { glyph: "star", anim: "twinkle", count: 8, colors: ["var(--cp-secondary)"], size: [10, 18], opacity: [0.3, 0.5] },
  ],
  custom: [
    { glyph: "sparkle", anim: "twinkle", count: 10, colors: ["var(--cp-secondary)", "var(--cp-primary)"], size: [10, 18], opacity: [0.3, 0.55] },
    { glyph: "star", anim: "float", count: 6, colors: ["var(--cp-secondary)", "var(--cp-accent)"], size: [10, 18], opacity: [0.2, 0.4] },
  ],
};

function random(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

const figureGlyphs: Record<string, Glyph> = {
  christmas: "gift",
  valentines: "heart",
  easter: "egg",
  "mothers-day": "flower",
  "fathers-day": "star",
  summer: "sun",
  "black-friday": "tag",
  "cyber-monday": "diamond",
  "new-year": "firework",
  custom: "sparkle",
};

export default function CampaignDecor({ type }: { type: string }) {
  const layers = palettes[type] || palettes.custom;
  const rand = random(type.length * 7919 + 17);
  let index = 0;
  const items = layers.flatMap((layer, layerIndex) =>
    Array.from({ length: layer.count }, (_, i) => {
      const slot = index++;
      const x = Math.round(rand() * 100);
      const y = Math.round(rand() * 100);
      const size = Math.round(layer.size[0] + rand() * (layer.size[1] - layer.size[0]));
      const opacity = Number((layer.opacity[0] + rand() * (layer.opacity[1] - layer.opacity[0])).toFixed(2));
      const duration = layer.anim === "fall" ? 12 + rand() * 16 : 5 + rand() * 7;
      const delay = -(rand() * duration);
      const rot = Math.round(rand() * 360 - 180);
      const drift = layer.drift ? Math.round((rand() * 2 - 1) * layer.drift) : 0;
      const color = layer.colors[(slot + layerIndex + i) % layer.colors.length];
      const style = {
        "--x": `${x}%`,
        "--y": `${y}%`,
        "--size": `${size}px`,
        "--decor-opacity": opacity,
        "--dur": `${duration.toFixed(1)}s`,
        "--delay": `${delay.toFixed(1)}s`,
        "--rot": `${rot}deg`,
        "--drift": `${drift}px`,
        "--decor-color": color,
      } as CSSProperties;
      return (
        <span
          key={`${layerIndex}-${i}`}
          className={`campaign-decor-item decor-${layer.anim}`}
          style={style}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
            {glyphs[layer.glyph]}
          </svg>
        </span>
      );
    }),
  );

  const figure = figureGlyphs[type] || figureGlyphs.custom;

  return (
    <div className="campaign-decor" data-decor-type={type} aria-hidden="true">
      {type === "cyber-monday" && <div className="campaign-decor-grid" aria-hidden="true" />}
      {items}
      <div className="campaign-figure" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
          {glyphs[figure]}
        </svg>
      </div>
    </div>
  );
}
