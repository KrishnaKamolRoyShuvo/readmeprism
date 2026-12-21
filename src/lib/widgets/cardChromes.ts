import type { CardChromeStyle, StudioPalette } from '../layoutTypes';
import { pickReadableInk } from '../colorContrast';
import { escapeXml } from './svgPrimitives';

export interface CardChromeBundle {
  clipPathMarkup: string;
  defsBlock: string;
  underLayer: string;
  overLayer: string;
  contentOffsetY: number;
  effectiveRadius: number;
}

function buildSteppedCornerPath(w: number, h: number, s = 8): string {
  const s2 = s * 2;
  return [
    `M ${s2} 0`,
    `L ${w - s2} 0`,
    `L ${w - s2} ${s}`,
    `L ${w - s} ${s}`,
    `L ${w - s} ${s2}`,
    `L ${w} ${s2}`,
    `L ${w} ${h - s2}`,
    `L ${w - s} ${h - s2}`,
    `L ${w - s} ${h - s}`,
    `L ${w - s2} ${h - s}`,
    `L ${w - s2} ${h}`,
    `L ${s2} ${h}`,
    `L ${s2} ${h - s}`,
    `L ${s} ${h - s}`,
    `L ${s} ${h - s2}`,
    `L 0 ${h - s2}`,
    `L 0 ${s2}`,
    `L ${s} ${s2}`,
    `L ${s} ${s}`,
    `L ${s2} ${s}`,
    'Z',
  ].join(' ');
}

function buildChamferedPath(w: number, h: number, c = 16): string {
  return [
    `M ${c} 0`,
    `L ${w - c} 0`,
    `L ${w} ${c}`,
    `L ${w} ${h - c}`,
    `L ${w - c} ${h}`,
    `L ${c} ${h}`,
    `L 0 ${h - c}`,
    `L 0 ${c}`,
    'Z',
  ].join(' ');
}

function buildReceiptPath(w: number, h: number, tooth = 10, depth = 5): string {
  const parts: string[] = [`M 0 ${depth}`];
  const steps = Math.max(4, Math.floor(w / tooth));
  const stepW = w / steps;
  for (let i = 0; i < steps; i++) {
    const midX = Number(((i + 0.5) * stepW).toFixed(1));
    const endX = Number(((i + 1) * stepW).toFixed(1));
    parts.push(`L ${midX} 0`, `L ${endX} ${depth}`);
  }
  parts.push(`L ${w} ${h - depth}`);
  for (let i = steps - 1; i >= 0; i--) {
    const midX = Number(((i + 0.5) * stepW).toFixed(1));
    const startX = Number((i * stepW).toFixed(1));
    parts.push(`L ${midX} ${h}`, `L ${startX} ${h - depth}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function buildTicketStubPath(w: number, h: number, r = 12, notchY?: number): string {
  const ny = Math.round(notchY ?? Math.min(h - 24, Math.max(28, h * 0.72)));
  const nr = 9;
  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `Q ${w} 0 ${w} ${r}`,
    `L ${w} ${ny - nr}`,
    `A ${nr} ${nr} 0 0 0 ${w} ${ny + nr}`,
    `L ${w} ${h - r}`,
    `Q ${w} ${h} ${w - r} ${h}`,
    `L ${r} ${h}`,
    `Q 0 ${h} 0 ${h - r}`,
    `L 0 ${ny + nr}`,
    `A ${nr} ${nr} 0 0 0 0 ${ny - nr}`,
    `L 0 ${r}`,
    `Q 0 0 ${r} 0`,
    'Z',
  ].join(' ');
}

export function buildCardChrome(options: {
  uid: string;
  chrome: CardChromeStyle;
  width: number;
  height: number;
  radius: number;
  palette: StudioPalette;
  title?: string;
}): CardChromeBundle {
  const { uid, chrome, width, height, radius, palette, title } = options;

  if (chrome === 'default') {
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="${radius}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer: '',
      contentOffsetY: 0,
      effectiveRadius: radius,
    };
  }

  if (chrome === 'liquid-glass') {
    const r = Math.max(12, radius);
    const defsBlock = `<linearGradient id="${uid}-lg-rim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.48"/>
      <stop offset="40%" stop-color="#FFFFFF" stop-opacity="0.06"/>
      <stop offset="70%" stop-color="${palette.primary}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.32"/>
    </linearGradient>
    <linearGradient id="${uid}-lg-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.16"/>
      <stop offset="28%" stop-color="#FFFFFF" stop-opacity="0.02"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>`;
    const overLayer = `
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="${r}" fill="url(#${uid}-lg-sheen)" pointer-events="none"/>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${Math.max(1, r - 1)}" fill="none" stroke="url(#${uid}-lg-rim)" stroke-width="1.5"/>
  <line x1="${r + 4}" y1="2.5" x2="${width - r - 4}" y2="2.5" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="1" stroke-linecap="round"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="${r}"/>`,
      defsBlock,
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: r,
    };
  }

  if (chrome === 'brutalist-offset') {
    const overLayer = `
  <rect x="1.5" y="1.5" width="${width - 7}" height="${height - 7}" fill="none" stroke="${palette.text}" stroke-width="3"/>
  <rect x="${width - 5}" y="5" width="5" height="${height - 5}" fill="${palette.primary}"/>
  <rect x="5" y="${height - 5}" width="${width - 5}" height="5" fill="${palette.primary}"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="0"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'macos-terminal') {
    const barH = 30;
    const safeTitle = escapeXml(title || 'readme.tsx');
    const overLayer = `
  <rect x="0" y="0" width="${width}" height="${barH}" fill="${palette.canvasBg}" fill-opacity="0.9"/>
  <line x1="0" y1="${barH}" x2="${width}" y2="${barH}" stroke="${palette.border}" stroke-width="1"/>
  <circle cx="16" cy="15" r="5" fill="#FF5F56"/>
  <circle cx="32" cy="15" r="5" fill="#FFBD2E"/>
  <circle cx="48" cy="15" r="5" fill="#27C93F"/>
  <text x="${Math.round(width / 2)}" y="19" text-anchor="middle" fill="${palette.muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600">${safeTitle}</text>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="${Math.max(8, radius)}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: barH,
      effectiveRadius: Math.max(8, radius),
    };
  }

  if (chrome === 'win95-bevel') {
    const barH = 26;
    const safeTitle = escapeXml(title || 'PROFILE.EXE');
    const titleInk = pickReadableInk(palette.primary);
    const btnY = 7;
    const btnH = 15;
    const btnW = 16;
    const minX = width - 60;
    const maxX = width - 42;
    const clsX = width - 24;
    const drawWinBtn = (bx: number, glyph: string) => `
  <rect x="${bx}" y="${btnY}" width="${btnW}" height="${btnH}" fill="${palette.canvasBg}"/>
  <polyline points="${bx},${btnY + btnH - 0.5} ${bx},${btnY + 0.5} ${bx + btnW - 0.5},${btnY + 0.5}" fill="none" stroke="#FFFFFF" stroke-opacity="0.75" stroke-width="1"/>
  <polyline points="${bx + btnW - 0.5},${btnY + 0.5} ${bx + btnW - 0.5},${btnY + btnH - 0.5} ${bx},${btnY + btnH - 0.5}" fill="none" stroke="#000000" stroke-opacity="0.55" stroke-width="1"/>
  ${glyph}`;
    const overLayer = `
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <polyline points="2,${height - 2} 2,2 ${width - 2},2" fill="none" stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="2"/>
  <polyline points="${width - 2},2 ${width - 2},${height - 2} 2,${height - 2}" fill="none" stroke="#000000" stroke-opacity="0.45" stroke-width="2"/>
  <rect x="4" y="4" width="${width - 8}" height="${barH - 4}" fill="${palette.primary}"/>
  <text x="12" y="19" fill="${titleInk}" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="700" letter-spacing="0.4">${safeTitle}</text>${drawWinBtn(minX, `<line x1="${minX + 4}" y1="${btnY + 11}" x2="${minX + 12}" y2="${btnY + 11}" stroke="${palette.text}" stroke-width="1.6"/>`)}${drawWinBtn(maxX, `<rect x="${maxX + 4}" y="${btnY + 3.5}" width="8" height="8" fill="none" stroke="${palette.text}" stroke-width="1.2"/><line x1="${maxX + 4}" y1="${btnY + 4.8}" x2="${maxX + 12}" y2="${btnY + 4.8}" stroke="${palette.text}" stroke-width="1.6"/>`)}${drawWinBtn(clsX, `<line x1="${clsX + 4}" y1="${btnY + 4}" x2="${clsX + 12}" y2="${btnY + 11}" stroke="${palette.text}" stroke-width="1.5"/><line x1="${clsX + 12}" y1="${btnY + 4}" x2="${clsX + 4}" y2="${btnY + 11}" stroke="${palette.text}" stroke-width="1.5"/>`)}`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="0"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: barH,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'pixel-stepped') {
    const d = buildSteppedCornerPath(width, height, 7);
    const overLayer = `
  <path d="${d}" fill="none" stroke="${palette.primary}" stroke-width="2.5"/>
  <rect x="7" y="7" width="5" height="5" fill="${palette.accent}"/>
  <rect x="${width - 12}" y="7" width="5" height="5" fill="${palette.accent}"/>
  <rect x="7" y="${height - 12}" width="5" height="5" fill="${palette.accent}"/>
  <rect x="${width - 12}" y="${height - 12}" width="5" height="5" fill="${palette.accent}"/>`;
    return {
      clipPathMarkup: `<path d="${d}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'hud-chamfered') {
    const c = 16;
    const d = buildChamferedPath(width, height, c);
    const overLayer = `
  <path d="${d}" fill="none" stroke="${palette.primary}" stroke-opacity="0.65" stroke-width="1.5"/>
  <polyline points="${c + 12},4 ${c},4 4,${c} 4,${c + 12}" fill="none" stroke="${palette.accent}" stroke-width="2"/>
  <polyline points="${width - c - 12},4 ${width - c},4 ${width - 4},${c} ${width - 4},${c + 12}" fill="none" stroke="${palette.accent}" stroke-width="2"/>
  <polyline points="4,${height - c - 12} 4,${height - c} ${c},${height - 4} ${c + 12},${height - 4}" fill="none" stroke="${palette.accent}" stroke-width="2"/>
  <polyline points="${width - 4},${height - c - 12} ${width - 4},${height - c} ${width - c},${height - 4} ${width - c - 12},${height - 4}" fill="none" stroke="${palette.accent}" stroke-width="2"/>`;
    return {
      clipPathMarkup: `<path d="${d}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'editorial-hairline') {
    const overLayer = `
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <rect x="7" y="7" width="${width - 14}" height="${height - 14}" fill="none" stroke="${palette.primary}" stroke-opacity="0.45" stroke-width="1"/>
  <line x1="3" y1="7" x2="11" y2="7" stroke="${palette.text}" stroke-opacity="0.5" stroke-width="1"/>
  <line x1="7" y1="3" x2="7" y2="11" stroke="${palette.text}" stroke-opacity="0.5" stroke-width="1"/>
  <line x="${width - 11}" y1="7" x2="${width - 3}" y2="7" stroke="${palette.text}" stroke-opacity="0.5" stroke-width="1"/>
  <line x="${width - 7}" y1="3" x2="${width - 7}" y2="11" stroke="${palette.text}" stroke-opacity="0.5" stroke-width="1"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="0"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'paper-receipt') {
    const d = buildReceiptPath(width, height, 10, 5);
    const tearY = Math.max(24, height - 18);
    const overLayer = `
  <path d="${d}" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
  <line x1="14" y1="${tearY}" x2="${width - 14}" y2="${tearY}" stroke="${palette.muted}" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="4 4"/>`;
    return {
      clipPathMarkup: `<path d="${d}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 4,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'blueprint-drafting') {
    const overLayer = `
  <rect x="6" y="6" width="${width - 12}" height="${height - 12}" fill="none" stroke="${palette.primary}" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="6 3"/>
  <polyline points="18,6 6,6 6,18" fill="none" stroke="${palette.primary}" stroke-width="1.8"/>
  <polyline points="${width - 18},6 ${width - 6},6 ${width - 6},18" fill="none" stroke="${palette.primary}" stroke-width="1.8"/>
  <polyline points="6,${height - 18} 6,${height - 6} 18,${height - 6}" fill="none" stroke="${palette.primary}" stroke-width="1.8"/>
  <polyline points="${width - 6},${height - 18} ${width - 6},${height - 6} ${width - 18},${height - 6}" fill="none" stroke="${palette.primary}" stroke-width="1.8"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="0"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'tarot-filigree') {
    const r = Math.max(10, Math.min(radius, 18));
    const overLayer = `
  <rect x="5" y="5" width="${width - 10}" height="${height - 10}" rx="${Math.max(4, r - 3)}" fill="none" stroke="${palette.primary}" stroke-opacity="0.65" stroke-width="1.5"/>
  <rect x="9" y="9" width="${width - 18}" height="${height - 18}" rx="${Math.max(2, r - 6)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.45" stroke-width="1"/>
  <polygon points="14,9 18,14 14,19 10,14" fill="${palette.primary}"/>
  <polygon points="${width - 14},9 ${width - 10},14 ${width - 14},19 ${width - 18},14" fill="${palette.primary}"/>
  <polygon points="14,${height - 19} 18,${height - 14} 14,${height - 9} 10,${height - 14}" fill="${palette.primary}"/>
  <polygon points="${width - 14},${height - 19} ${width - 10},${height - 14} ${width - 14},${height - 9} ${width - 18},${height - 14}" fill="${palette.primary}"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="${r}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: r,
    };
  }

  if (chrome === 'boarding-stub') {
    const stubR = Math.min(radius, 12);
    const notchY = Math.round(Math.min(height - 24, Math.max(28, height * 0.72)));
    const d = buildTicketStubPath(width, height, stubR, notchY);
    const overLayer = `
  <path d="${d}" fill="none" stroke="${palette.border}" stroke-width="1.4"/>
  <line x1="14" y1="${notchY}" x2="${width - 14}" y2="${notchY}" stroke="${palette.muted}" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    return {
      clipPathMarkup: `<path d="${d}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: stubR,
    };
  }

  if (chrome === 'cyber-deck') {
    const barH = 22;
    const c = 14;
    const d = buildChamferedPath(width, height, c);
    const overLayer = `
  <path d="${d}" fill="none" stroke="${palette.primary}" stroke-opacity="0.7" stroke-width="1.6"/>
  <rect x="0" y="0" width="${width}" height="${barH}" fill="${palette.canvasBg}" fill-opacity="0.88"/>
  <line x1="0" y1="${barH}" x2="${width}" y2="${barH}" stroke="${palette.primary}" stroke-opacity="0.45" stroke-width="1"/>
  <circle cx="16" cy="11" r="2.5" fill="${palette.primary}"/>
  <circle cx="26" cy="11" r="2.5" fill="${palette.accent}"/>
  <line x1="${width - 48}" y1="11" x2="${width - 18}" y2="11" stroke="${palette.muted}" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    return {
      clipPathMarkup: `<path d="${d}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: barH,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'vinyl-sleeve') {
    const overLayer = `
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="${palette.border}" stroke-width="1.5"/>
  <line x1="16" y1="0" x2="16" y2="${height}" stroke="${palette.muted}" stroke-opacity="0.32" stroke-width="1"/>
  <rect x="24" y="8" width="${width - 32}" height="${height - 16}" fill="none" stroke="${palette.primary}" stroke-opacity="0.22" stroke-width="0.9"/>
  <circle cx="${width - 16}" cy="16" r="3" fill="none" stroke="${palette.accent}" stroke-opacity="0.7" stroke-width="1"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="0"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: 0,
    };
  }

  if (chrome === 'arcade-bezel') {
    const r = Math.max(14, radius);
    const overLayer = `
  <rect x="3" y="3" width="${width - 6}" height="${height - 6}" rx="${r}" fill="none" stroke="${palette.primary}" stroke-width="4.5" stroke-opacity="0.82"/>
  <rect x="8" y="8" width="${width - 16}" height="${height - 16}" rx="${Math.max(6, r - 5)}" fill="none" stroke="${palette.accent}" stroke-width="1.2" stroke-opacity="0.6"/>
  <line x1="${Math.round(width / 2) - 24}" y1="6" x2="${Math.round(width / 2) + 24}" y2="6" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="3 4"/>`;
    return {
      clipPathMarkup: `<rect width="${width}" height="${height}" rx="${r}"/>`,
      defsBlock: '',
      underLayer: '',
      overLayer,
      contentOffsetY: 0,
      effectiveRadius: r,
    };
  }

  /* polaroid-frame */
  const overLayer = `
  <rect x="0" y="0" width="${width}" height="10" fill="${palette.canvasBg}"/>
  <rect x="0" y="0" width="10" height="${height}" fill="${palette.canvasBg}"/>
  <rect x="${width - 10}" y="0" width="10" height="${height}" fill="${palette.canvasBg}"/>
  <rect x="0" y="${height - 22}" width="${width}" height="22" fill="${palette.canvasBg}"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="4" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
  <rect x="10" y="10" width="${width - 20}" height="${height - 32}" fill="none" stroke="${palette.border}" stroke-opacity="0.7" stroke-width="1"/>`;
  return {
    clipPathMarkup: `<rect width="${width}" height="${height}" rx="4"/>`,
    defsBlock: '',
    underLayer: '',
    overLayer,
    contentOffsetY: 10,
    effectiveRadius: 4,
  };
}
