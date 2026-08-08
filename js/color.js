function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Darker companion shade, used as the second stop of accent gradients. */
export function shade(hex, factor = 0.62) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n * factor)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

/**
 * Readable text color to sit on top of an accent fill. Pale accents (EXO's
 * cosmic latte) need dark ink; saturated ones (BTS purple) need white.
 */
export function contrastInk(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#3a3113" : "#fff";
}

export function applyAccent(el, hex, softAlpha = 0.3) {
  el.style.setProperty("--accent", hex);
  el.style.setProperty("--accent-soft", hexToRgba(hex, softAlpha));
  el.style.setProperty("--accent-deep", shade(hex));
  el.style.setProperty("--accent-glow", hexToRgba(hex, 0.55));
  el.style.setProperty("--on-accent", contrastInk(hex));
}
