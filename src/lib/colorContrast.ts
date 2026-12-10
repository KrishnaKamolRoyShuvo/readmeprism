export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = String(hex || '').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 99, g: 102, b: 241 };
  }
  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;

  return { h, s, l };
}

function hue2rgb(p: number, q: number, t: number): number {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 1) + 1) % 1;
  const sn = Math.max(0, Math.min(1, s));
  const ln = Math.max(0, Math.min(1, l));

  let r = ln;
  let g = ln;
  let b = ln;

  if (sn !== 0) {
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    r = hue2rgb(p, q, hn + 1 / 3);
    g = hue2rgb(p, q, hn);
    b = hue2rgb(p, q, hn - 1 / 3);
  }

  const toHex = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Picks whichever ink color (`darkInk` or `lightInk`) achieves higher WCAG contrast
 * against `bgHex`. Prevents white-on-yellow or white-on-cyan illegible buttons/waves.
 */
export function pickReadableInk(
  bgHex: string,
  darkInk = '#0B0E14',
  lightInk = '#FFFFFF'
): string {
  return contrastRatio(darkInk, bgHex) >= contrastRatio(lightInk, bgHex)
    ? darkInk
    : lightInk;
}

/**
 * Adjusts HSL lightness of `fgHex` until it achieves at least `minRatio` contrast
 * against `bgHex`. Keeps hue & saturation intact so dual-theme exports stay vibrant and legible.
 */
export function ensureContrastColor(
  fgHex: string,
  bgHex: string,
  minRatio = 4.5
): string {
  if (contrastRatio(fgHex, bgHex) >= minRatio) {
    return fgHex;
  }

  const { r, g, b } = hexToRgb(fgHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const bgLum = relativeLuminance(bgHex);
  const moveLighter = bgLum < 0.35;

  let candidateL = l;
  for (let step = 0; step < 28; step += 1) {
    candidateL = moveLighter
      ? Math.min(0.96, candidateL + 0.035)
      : Math.max(0.06, candidateL - 0.035);
    const candidateHex = hslToHex(h, s, candidateL);
    if (contrastRatio(candidateHex, bgHex) >= minRatio) {
      return candidateHex;
    }
  }

  return moveLighter ? '#E5E7EB' : '#111827';
}
