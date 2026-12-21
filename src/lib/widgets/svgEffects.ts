import type { SurfaceMode } from '../types';
import type {
  AnimationConfig,
  AnimationSpeed,
  StudioPalette,
} from '../layoutTypes';

function getSpeedMultiplier(speed: AnimationSpeed): number {
  if (speed === 'calm') return 1.55;
  if (speed === 'vivid') return 0.65;
  return 1.0;
}

export function sec(baseSeconds: number, speed: AnimationSpeed): string {
  return `${(baseSeconds * getSpeedMultiplier(speed)).toFixed(2)}s`;
}

function computeGradientCoords(angleDeg = 135): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const rad = ((angleDeg % 360) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const x1 = Math.round((0.5 - dx * 0.5) * 100);
  const y1 = Math.round((0.5 - dy * 0.5) * 100);
  const x2 = Math.round((0.5 + dx * 0.5) * 100);
  const y2 = Math.round((0.5 + dy * 0.5) * 100);
  return { x1: `${x1}%`, y1: `${y1}%`, x2: `${x2}%`, y2: `${y2}%` };
}

/**
 * Generates GitHub-safe pure-SVG CSS animations, SMIL filters, <defs>, background motion layers,
 * and animated border overlays scoped to `uid`.
 */
export function buildSvgEffectsBundle(options: {
  uid: string;
  width: number;
  height: number;
  radius: number;
  palette: StudioPalette;
  animation: AnimationConfig;
  surfaceMode: SurfaceMode;
}): {
  styleBlock: string;
  defsBlock: string;
  backgroundLayer: string;
  borderLayer: string;
  titleClass: string;
} {
  const { uid, width, height, radius, palette, animation, surfaceMode } = options;
  const enabled = animation.enabled;
  const speed = animation.speed;
  const effRadius = Math.max(0, Math.min(28, Math.round(animation.borderRadius ?? radius)));
  const strokeW = Math.max(1, Math.min(6, Number(animation.borderWidth ?? 1.8)));
  const borderOpacity = Math.max(0.25, Math.min(1, Number(animation.borderOpacity ?? 1)));
  const glowIntensity = Math.max(0, Math.min(2, Number(animation.glowIntensity ?? 1)));
  const inset = Math.max(1, Number((strokeW / 2 + 0.5).toFixed(1)));
  const rectW = Math.max(10, Number((width - inset * 2).toFixed(1)));
  const rectH = Math.max(10, Number((height - inset * 2).toFixed(1)));
  const rClamped = Math.min(effRadius, rectW / 2, rectH / 2);
  const perimeter = Math.round((rectW + rectH) * 2 - rClamped * (8 - 2 * Math.PI));

  const gradCoords = computeGradientCoords(palette.gradientAngle ?? 135);
  const stopB = palette.accentMode === 'single' ? palette.primary : palette.accent;

  const cssRules: string[] = [];
  const defs: string[] = [
    `<clipPath id="${uid}-clip"><rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}"/></clipPath>`,
    `<linearGradient id="${uid}-grad" x1="${gradCoords.x1}" y1="${gradCoords.y1}" x2="${gradCoords.x2}" y2="${gradCoords.y2}">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="50%" stop-color="${stopB}"/>
      <stop offset="100%" stop-color="${palette.primary}"/>
    </linearGradient>`,
    `<linearGradient id="${uid}-rainbow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="33%" stop-color="#A855F7"/>
      <stop offset="66%" stop-color="#EC4899"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>`,
  ];

  let backgroundLayer = '';
  let borderLayer = `<rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="${Math.max(1, Number((strokeW * 0.72).toFixed(1)))}"/>`;
  let titleClass = '';

  /* --- Background Motion Effects --- */
  if (animation.backgroundEffect === 'aurora-orbs') {
    defs.push(
      `<radialGradient id="${uid}-orb1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.primary}" stop-opacity="${surfaceMode === 'dark' ? '0.26' : '0.16'}"/>
        <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
      </radialGradient>`,
      `<radialGradient id="${uid}-orb2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${stopB}" stop-opacity="${surfaceMode === 'dark' ? '0.22' : '0.14'}"/>
        <stop offset="100%" stop-color="${stopB}" stop-opacity="0"/>
      </radialGradient>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-float1 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(22px, -12px); } }`,
        `@keyframes ${uid}-float2 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(-20px, 14px); } }`,
        `.${uid}-orb-a { animation: ${uid}-float1 ${sec(8, speed)} ease-in-out infinite; }`,
        `.${uid}-orb-b { animation: ${uid}-float2 ${sec(10, speed)} ease-in-out infinite; }`
      );
    }
    const r1 = Math.round(Math.min(width, height) * 0.65);
    const r2 = Math.round(Math.min(width, height) * 0.55);
    backgroundLayer = `
    <circle class="${uid}-orb-a" cx="${Math.round(width * 0.18)}" cy="${Math.round(height * 0.25)}" r="${r1}" fill="url(#${uid}-orb1)"/>
    <circle class="${uid}-orb-b" cx="${Math.round(width * 0.84)}" cy="${Math.round(height * 0.78)}" r="${r2}" fill="url(#${uid}-orb2)"/>`;
  } else if (animation.backgroundEffect === 'drifting-grid') {
    defs.push(
      `<pattern id="${uid}-grid" width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${palette.primary}" stroke-opacity="${surfaceMode === 'dark' ? '0.13' : '0.09'}" stroke-width="1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-grid-drift { 0% { transform: translate(0px, 0px); } 100% { transform: translate(28px, 28px); } }`,
        `.${uid}-grid-layer { animation: ${uid}-grid-drift ${sec(18, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `<rect class="${uid}-grid-layer" x="-28" y="-28" width="${width + 56}" height="${height + 56}" fill="url(#${uid}-grid)"/>`;
  } else if (animation.backgroundEffect === 'starfield') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-twinkle { 0%,100% { opacity: 0.2; } 50% { opacity: 0.88; } }`,
        `.${uid}-p1 { animation: ${uid}-twinkle ${sec(3.4, speed)} ease-in-out infinite; }`,
        `.${uid}-p2 { animation: ${uid}-twinkle ${sec(4.8, speed)} ease-in-out infinite 1.1s; }`
      );
    }
    const pts = [
      [0.08, 0.22, 1.8], [0.22, 0.78, 1.4], [0.36, 0.18, 2.0], [0.51, 0.84, 1.5],
      [0.67, 0.26, 1.9], [0.79, 0.64, 1.5], [0.91, 0.3, 2.1], [0.15, 0.54, 1.3],
      [0.86, 0.82, 1.6], [0.44, 0.42, 1.2],
    ];
    backgroundLayer = pts
      .map(
        ([rx, ry, r], i) =>
          `<circle class="${i % 2 === 0 ? `${uid}-p1` : `${uid}-p2`}" cx="${Math.round(width * rx)}" cy="${Math.round(height * ry)}" r="${r}" fill="${i % 3 === 0 ? stopB : palette.primary}" opacity="0.5"/>`
      )
      .join('\n    ');
  } else if (animation.backgroundEffect === 'floating-particles') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-fup-a { 0% { transform: translateY(14px); opacity: 0; } 25% { opacity: 0.7; } 80% { opacity: 0.55; } 100% { transform: translateY(-22px); opacity: 0; } }`,
        `@keyframes ${uid}-fup-b { 0% { transform: translateY(18px); opacity: 0; } 30% { opacity: 0.6; } 85% { opacity: 0.45; } 100% { transform: translateY(-18px); opacity: 0; } }`,
        `.${uid}-fp-a { animation: ${uid}-fup-a ${sec(5.6, speed)} ease-in-out infinite; }`,
        `.${uid}-fp-b { animation: ${uid}-fup-b ${sec(7.2, speed)} ease-in-out infinite 1.4s; }`
      );
    }
    const pts = [
      [0.12, 0.35, 2.6], [0.27, 0.68, 2.1], [0.42, 0.48, 3.0], [0.58, 0.72, 2.3],
      [0.73, 0.32, 2.8], [0.87, 0.62, 2.2], [0.19, 0.82, 1.8], [0.65, 0.85, 2.4],
    ];
    backgroundLayer = pts
      .map(
        ([rx, ry, r], i) =>
          `<circle class="${i % 2 === 0 ? `${uid}-fp-a` : `${uid}-fp-b`}" cx="${Math.round(width * rx)}" cy="${Math.round(height * ry)}" r="${r}" fill="${i % 2 === 0 ? palette.primary : stopB}" opacity="0.45"/>`
      )
      .join('\n    ');
  } else if (animation.backgroundEffect === 'scanlines') {
    defs.push(
      `<pattern id="${uid}-scan" width="4" height="6" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="4" y2="0" stroke="${palette.primary}" stroke-opacity="0.1" stroke-width="1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-scanbar { 0% { transform: translateY(-20px); } 100% { transform: translateY(${height + 20}px); } }`,
        `.${uid}-scan-beam { animation: ${uid}-scanbar ${sec(6, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-scan)"/>
    <rect class="${uid}-scan-beam" x="0" y="0" width="${width}" height="16" fill="${palette.primary}" opacity="0.08"/>`;
  } else if (animation.backgroundEffect === 'matrix-rain') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-rain { 0% { transform: translateY(-40px); opacity: 0; } 25% { opacity: 0.35; } 85% { opacity: 0.2; } 100% { transform: translateY(${height + 20}px); opacity: 0; } }`,
        `.${uid}-drop-a { animation: ${uid}-rain ${sec(5.2, speed)} linear infinite; }`,
        `.${uid}-drop-b { animation: ${uid}-rain ${sec(6.8, speed)} linear infinite 1.7s; }`
      );
    }
    const cols = Math.max(6, Math.floor(width / 72));
    const lines: string[] = [];
    for (let i = 0; i < cols; i += 1) {
      const x = Math.round(((i + 0.5) * width) / cols);
      lines.push(
        `<line class="${i % 2 === 0 ? `${uid}-drop-a` : `${uid}-drop-b`}" x1="${x}" y1="0" x2="${x}" y2="38" stroke="${palette.primary}" stroke-width="1.5" stroke-opacity="0.3" stroke-dasharray="3 4"/>`
      );
    }
    backgroundLayer = lines.join('\n    ');
  } else if (animation.backgroundEffect === 'circuit-pulse') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-circ { 0% { stroke-dashoffset: 180; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-circuit-line { stroke-dasharray: 26 154; animation: ${uid}-circ ${sec(4.5, speed)} linear infinite; }`
      );
    }
    const midY = Math.round(height * 0.52);
    backgroundLayer = `
    <g fill="none" stroke="${palette.border}" stroke-opacity="0.45" stroke-width="1.2">
      <path d="M 0 ${midY} H ${Math.round(width * 0.28)} L ${Math.round(width * 0.34)} ${midY - 22} H ${width}"/>
      <path d="M 0 ${height - 28} H ${Math.round(width * 0.62)} L ${Math.round(width * 0.68)} ${height - 46} H ${width}"/>
    </g>
    <g class="${uid}-circuit-line" fill="none" stroke="${palette.primary}" stroke-opacity="0.55" stroke-width="1.8">
      <path d="M 0 ${midY} H ${Math.round(width * 0.28)} L ${Math.round(width * 0.34)} ${midY - 22} H ${width}"/>
      <path d="M 0 ${height - 28} H ${Math.round(width * 0.62)} L ${Math.round(width * 0.68)} ${height - 46} H ${width}"/>
    </g>`;
  } else if (animation.backgroundEffect === 'prism-beams') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-beam { 0%,100% { opacity: 0.14; transform: translateX(-12px); } 50% { opacity: 0.28; transform: translateX(14px); } }`,
        `.${uid}-pbeam { animation: ${uid}-beam ${sec(7.5, speed)} ease-in-out infinite; }`
      );
    }
    backgroundLayer = `
    <g class="${uid}-pbeam" opacity="0.2">
      <polygon points="${Math.round(width * 0.08)},0 ${Math.round(width * 0.24)},0 ${Math.round(width * 0.42)},${height} ${Math.round(width * 0.26)},${height}" fill="url(#${uid}-grad)"/>
      <polygon points="${Math.round(width * 0.58)},0 ${Math.round(width * 0.7)},0 ${Math.round(width * 0.88)},${height} ${Math.round(width * 0.76)},${height}" fill="${stopB}"/>
    </g>`;
  } else if (animation.backgroundEffect === 'cyber-waves') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-wshift { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-18px); } }`,
        `.${uid}-cwave { animation: ${uid}-wshift ${sec(6.5, speed)} ease-in-out infinite; }`
      );
    }
    const yBase = Math.max(48, height - 34);
    backgroundLayer = `
    <path class="${uid}-cwave" d="M -24 ${yBase} Q ${Math.round(width * 0.25)} ${yBase - 22} ${Math.round(width * 0.5)} ${yBase} T ${width + 24} ${yBase} L ${width + 24} ${height} L -24 ${height} Z" fill="url(#${uid}-grad)" opacity="${surfaceMode === 'dark' ? '0.14' : '0.1'}"/>`;
  } else if (animation.backgroundEffect === 'liquid-glass') {
    defs.push(
      `<linearGradient id="${uid}-glass-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${surfaceMode === 'dark' ? '0.07' : '0.32'}"/>
        <stop offset="50%" stop-color="${palette.primary}" stop-opacity="0.03"/>
        <stop offset="100%" stop-color="${stopB}" stop-opacity="${surfaceMode === 'dark' ? '0.06' : '0.04'}"/>
      </linearGradient>`,
      `<filter id="${uid}-caustic" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="24"/>
      </filter>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-glint { 0%,100% { transform: translate(0px, 0px); opacity: 0.72; } 50% { transform: translate(12px, -8px); opacity: 1; } }`,
        `.${uid}-glass-glint { animation: ${uid}-glint ${sec(9.5, speed)} ease-in-out infinite; }`
      );
    }
    const glowOp = surfaceMode === 'dark' ? '0.14' : '0.10';
    backgroundLayer = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-glass-sheen)"/>
    <circle class="${uid}-glass-glint" cx="${Math.round(width * 0.88)}" cy="${Math.round(height * 0.12)}" r="${Math.round(Math.min(width, height) * 0.38)}" fill="${palette.primary}" opacity="${glowOp}" filter="url(#${uid}-caustic)"/>
    <circle cx="${Math.round(width * 0.1)}" cy="${Math.round(height * 0.94)}" r="${Math.round(Math.min(width, height) * 0.3)}" fill="${stopB}" opacity="${glowOp}" filter="url(#${uid}-caustic)"/>`;
  } else if (animation.backgroundEffect === 'gooey-metaball') {
    defs.push(
      `<filter id="${uid}-goo" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur"/>
        <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo"/>
        <feComposite in="SourceGraphic" in2="goo" operator="atop"/>
      </filter>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-goo1 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(26px, 10px); } }`,
        `@keyframes ${uid}-goo2 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(-24px, -12px); } }`,
        `.${uid}-gblob-a { animation: ${uid}-goo1 ${sec(6.5, speed)} ease-in-out infinite; }`,
        `.${uid}-gblob-b { animation: ${uid}-goo2 ${sec(8.0, speed)} ease-in-out infinite; }`
      );
    }
    const cx = Math.round(width * 0.78);
    const cy = Math.round(height * 0.45);
    backgroundLayer = `
    <g filter="url(#${uid}-goo)" opacity="${surfaceMode === 'dark' ? '0.26' : '0.16'}">
      <circle class="${uid}-gblob-a" cx="${cx - 24}" cy="${cy}" r="26" fill="${palette.primary}"/>
      <circle class="${uid}-gblob-b" cx="${cx + 16}" cy="${cy + 6}" r="22" fill="${stopB}"/>
    </g>`;
  } else if (animation.backgroundEffect === 'crt-phosphor') {
    defs.push(
      `<pattern id="${uid}-crt-lines" width="4" height="4" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="4" y2="0" stroke="${palette.primary}" stroke-opacity="0.11" stroke-width="1"/>
      </pattern>`,
      `<radialGradient id="${uid}-crt-vig" cx="50%" cy="50%" r="65%">
        <stop offset="60%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="${surfaceMode === 'dark' ? '0.35' : '0.12'}"/>
      </radialGradient>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-crtflick { 0%,100% { opacity: 0.92; } 50% { opacity: 1; } }`,
        `.${uid}-crt-layer { animation: ${uid}-crtflick ${sec(2.2, speed)} ease-in-out infinite; }`
      );
    }
    backgroundLayer = `
    <rect class="${uid}-crt-layer" x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-crt-lines)"/>
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-crt-vig)"/>`;
  } else if (animation.backgroundEffect === 'riso-halftone') {
    defs.push(
      `<pattern id="${uid}-dots" width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.4" fill="${palette.primary}" fill-opacity="${surfaceMode === 'dark' ? '0.16' : '0.14'}"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-risoshift { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(2px, -2px); } }`,
        `.${uid}-riso-layer { animation: ${uid}-risoshift ${sec(5.0, speed)} steps(2, end) infinite; }`
      );
    }
    backgroundLayer = `
    <rect class="${uid}-riso-layer" x="0" y="0" width="${Math.round(width * 0.34)}" height="${height}" fill="url(#${uid}-dots)"/>
    <circle cx="${width - 28}" cy="28" r="42" fill="${stopB}" opacity="${surfaceMode === 'dark' ? '0.12' : '0.1'}"/>`;
  } else if (animation.backgroundEffect === 'constellation-mesh') {
    const nodes = [
      [0.1, 0.24], [0.26, 0.72], [0.39, 0.3], [0.55, 0.78],
      [0.68, 0.22], [0.83, 0.65], [0.91, 0.32],
    ].map(([rx, ry]) => [Math.round(width * rx), Math.round(height * ry)]);
    const edges = [
      [0, 2], [0, 1], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [4, 6], [5, 6],
    ];
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-mesh { 0%,100% { opacity: 0.42; } 50% { opacity: 0.85; } }`,
        `.${uid}-mesh-g { animation: ${uid}-mesh ${sec(4.8, speed)} ease-in-out infinite; }`
      );
    }
    const lineSvg = edges
      .map(([a, b]) => `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" stroke="${palette.primary}" stroke-opacity="0.22" stroke-width="1"/>`)
      .join('\n      ');
    const dotSvg = nodes
      .map(([nx, ny], i) => `<circle cx="${nx}" cy="${ny}" r="${i % 2 === 0 ? 2.4 : 1.8}" fill="${i % 3 === 0 ? stopB : palette.primary}" fill-opacity="0.65"/>`)
      .join('\n      ');
    backgroundLayer = `
    <g class="${uid}-mesh-g">
      ${lineSvg}
      ${dotSvg}
    </g>`;
  } else if (animation.backgroundEffect === 'topographic-lines') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-topo { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-14px); } }`,
        `.${uid}-topo-g { animation: ${uid}-topo ${sec(8.5, speed)} ease-in-out infinite; }`
      );
    }
    const curves = [0.22, 0.38, 0.54, 0.7, 0.86]
      .map((f, idx) => {
        const y = Math.round(height * f);
        const amp = 16 + idx * 4;
        const color = idx % 2 === 0 ? palette.primary : stopB;
        return `<path d="M -24 ${y} Q ${Math.round(width * 0.25)} ${y - amp} ${Math.round(width * 0.5)} ${y} T ${width + 24} ${y}" fill="none" stroke="${color}" stroke-opacity="${surfaceMode === 'dark' ? '0.16' : '0.12'}" stroke-width="1.2"/>`;
      })
      .join('\n      ');
    backgroundLayer = `
    <g class="${uid}-topo-g">
      ${curves}
    </g>`;
  } else if (animation.backgroundEffect === 'blueprint-grid') {
    const strokeOp = surfaceMode === 'dark' ? '0.12' : '0.09';
    defs.push(
      `<pattern id="${uid}-bp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 10 0 V 40 M 20 0 V 40 M 30 0 V 40 M 0 10 H 40 M 0 20 H 40 M 0 30 H 40" fill="none" stroke="${palette.primary}" stroke-opacity="0.05" stroke-width="0.7"/>
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${palette.primary}" stroke-opacity="${strokeOp}" stroke-width="1.1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-bpscan { 0% { transform: translateX(-12px); opacity: 0.25; } 50% { opacity: 0.75; } 100% { transform: translateX(${width + 12}px); opacity: 0.25; } }`,
        `.${uid}-bp-scan { animation: ${uid}-bpscan ${sec(9.0, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-bp-grid)"/>
    <line class="${uid}-bp-scan" x1="0" y1="0" x2="0" y2="${height}" stroke="${stopB}" stroke-opacity="0.22" stroke-width="1.5"/>`;
  }

  /* --- Animated Border Effects --- */
  if (animation.borderEffect === 'electric-arc') {
    const durA = sec(6.0, speed);
    const arcInset = Math.max(10, inset + 8);
    const arcW = Math.max(10, Number((width - arcInset * 2).toFixed(1)));
    const arcH = Math.max(10, Number((height - arcInset * 2).toFixed(1)));
    const arcRx = Math.max(0, effRadius - 2);
    const dispScale = enabled ? 20 : 8;
    const regX = -60;
    const regY = -60;
    const regW = width + 120;
    const regH = height + 120;
    const gScale = Math.max(0.35, glowIntensity);
    const coreW = Math.max(2, Number(strokeW.toFixed(1)));

    defs.push(
      `<filter id="${uid}-electric" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="${regX}" y="${regY}" width="${regW}" height="${regH}">
        <feTurbulence type="turbulence" baseFrequency="0.02" numOctaves="8" result="noise1" seed="1" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="noise1" dx="0" dy="0" result="offsetNoise1">
          ${enabled ? `<animate attributeName="dy" values="420;0" dur="${durA}" repeatCount="indefinite" calcMode="linear"/>` : ''}
        </feOffset>
        <feTurbulence type="turbulence" baseFrequency="0.02" numOctaves="8" result="noise2" seed="1" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="noise2" dx="0" dy="0" result="offsetNoise2">
          ${enabled ? `<animate attributeName="dy" values="0;-420" dur="${durA}" repeatCount="indefinite" calcMode="linear"/>` : ''}
        </feOffset>
        <feTurbulence type="turbulence" baseFrequency="0.02" numOctaves="8" result="noise3" seed="2" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="noise3" dx="0" dy="0" result="offsetNoise3">
          ${enabled ? `<animate attributeName="dx" values="360;0" dur="${durA}" repeatCount="indefinite" calcMode="linear"/>` : ''}
        </feOffset>
        <feTurbulence type="turbulence" baseFrequency="0.02" numOctaves="8" result="noise4" seed="2" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="noise4" dx="0" dy="0" result="offsetNoise4">
          ${enabled ? `<animate attributeName="dx" values="0;-360" dur="${durA}" repeatCount="indefinite" calcMode="linear"/>` : ''}
        </feOffset>
        <feComposite in="offsetNoise1" in2="offsetNoise2" result="part1"/>
        <feComposite in="offsetNoise3" in2="offsetNoise4" result="part2"/>
        <feBlend in="part1" in2="part2" mode="color-dodge" result="combinedNoise"/>
        <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="${dispScale}" xChannelSelector="R" yChannelSelector="B"/>
      </filter>`,
      `<filter id="${uid}-glow-1" x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur stdDeviation="${Number((1 * gScale).toFixed(1))}"/>
      </filter>`,
      `<filter id="${uid}-glow-2" x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur stdDeviation="${Number((4 * gScale).toFixed(1))}"/>
      </filter>`,
      `<filter id="${uid}-glow-halo" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="${Number((10 * gScale).toFixed(1))}"/>
      </filter>`,
      `<linearGradient id="${uid}-spec" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${(0.32 * borderOpacity).toFixed(2)}"/>
        <stop offset="30%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="70%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="${(0.28 * borderOpacity).toFixed(2)}"/>
      </linearGradient>`
    );

    const haloOp = Math.min(0.65, 0.35 * borderOpacity * gScale).toFixed(2);
    borderLayer = `
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="${palette.primary}" stroke-opacity="${(0.35 * borderOpacity).toFixed(2)}" stroke-width="1.5"/>
  ${glowIntensity > 0.05 ? `<rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="${palette.primary}" stroke-opacity="${haloOp}" stroke-width="${Number((coreW + 3).toFixed(1))}" filter="url(#${uid}-glow-halo)"/>` : ''}
  ${glowIntensity > 0.05 ? `<rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="${stopB}" stroke-opacity="${Math.min(0.85, 0.6 * borderOpacity).toFixed(2)}" stroke-width="${coreW}" filter="url(#${uid}-glow-2)"/>` : ''}
  ${glowIntensity > 0.05 ? `<rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="${palette.primary}" stroke-opacity="${Math.min(0.9, 0.65 * borderOpacity).toFixed(2)}" stroke-width="${coreW}" filter="url(#${uid}-glow-1)"/>` : ''}
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${coreW}" filter="url(#${uid}-electric)"/>
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="#FFFFFF" stroke-opacity="${(0.52 * borderOpacity).toFixed(2)}" stroke-width="0.9" filter="url(#${uid}-electric)"/>
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="url(#${uid}-spec)" stroke-width="1"/>`;
  } else if (animation.borderEffect === 'conic-laser') {
    const diag = Math.ceil(Math.hypot(width, height)) + 40;
    const cx = Math.round(width / 2);
    const cy = Math.round(height / 2);
    const innerW = Math.max(4, Number((rectW - strokeW * 2).toFixed(1)));
    const innerH = Math.max(4, Number((rectH - strokeW * 2).toFixed(1)));
    const innerRx = Math.max(0, effRadius - strokeW);
    defs.push(
      `<linearGradient id="${uid}-conic-beam" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0"/>
        <stop offset="35%" stop-color="${palette.primary}" stop-opacity="0.95"/>
        <stop offset="55%" stop-color="${stopB}" stop-opacity="1"/>
        <stop offset="75%" stop-color="${palette.primary}" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
      </linearGradient>`,
      `<mask id="${uid}-ring-mask">
        <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="#FFFFFF"/>
        <rect x="${inset + strokeW}" y="${inset + strokeW}" width="${innerW}" height="${innerH}" rx="${innerRx}" fill="#000000"/>
      </mask>`
    );
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1" stroke-opacity="${borderOpacity.toFixed(2)}"/>
  <g mask="url(#${uid}-ring-mask)" opacity="${borderOpacity.toFixed(2)}">
    <rect x="${cx - diag / 2}" y="${cy - diag / 2}" width="${diag}" height="${diag}" fill="url(#${uid}-conic-beam)">
      ${enabled ? `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="${sec(4.2, speed)}" repeatCount="indefinite"/>` : ''}
    </rect>
  </g>`;
  } else if (animation.borderEffect === 'volumetric-neon') {
    const blurA = Number((2.5 * Math.max(0.3, glowIntensity)).toFixed(1));
    const blurB = Number((7.5 * Math.max(0.3, glowIntensity)).toFixed(1));
    defs.push(
      `<filter id="${uid}-vneon" color-interpolation-filters="sRGB" x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="${blurA}" result="blurA"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="${blurB}" result="blurB"/>
        <feMerge>
          <feMergeNode in="blurB"/>
          <feMergeNode in="blurA"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-npulse { 0%,100% { opacity: ${(0.72 * borderOpacity).toFixed(2)}; } 50% { opacity: ${borderOpacity.toFixed(2)}; } }`,
        `.${uid}-vneon-stroke { animation: ${uid}-npulse ${sec(3.0, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-vneon-stroke" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}" filter="url(#${uid}-vneon)"/>`;
  } else if (animation.borderEffect === 'holo-foil') {
    defs.push(
      `<linearGradient id="${uid}-holo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#38BDF8"/>
        <stop offset="28%" stop-color="#A855F7"/>
        <stop offset="52%" stop-color="#FFFFFF"/>
        <stop offset="76%" stop-color="#EC4899"/>
        <stop offset="100%" stop-color="#F59E0B"/>
        ${enabled ? `<animateTransform attributeName="gradientTransform" type="translate" values="-0.5 0;0.5 0;-0.5 0" dur="${sec(4.5, speed)}" repeatCount="indefinite"/>` : ''}
      </linearGradient>`
    );
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-rainbow)" stroke-opacity="${(0.32 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(1, Number((strokeW * 0.7).toFixed(1)))}"/>
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-holo-grad)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'neon-trace') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-trace { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-trace { stroke-dasharray: ${Math.round(perimeter * 0.24)} ${Math.round(perimeter * 0.76)}; animation: ${uid}-trace ${sec(5.5, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <rect class="${uid}-border-trace" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'dual-beam') {
    const seg = Math.round(perimeter * 0.16);
    const gap = Math.round(perimeter * 0.34);
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-dbeam { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-dbeam { stroke-dasharray: ${seg} ${gap}; animation: ${uid}-dbeam ${sec(4.8, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <rect class="${uid}-border-dbeam" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'rainbow-flow') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-rflow { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-rflow { stroke-dasharray: ${Math.round(perimeter * 0.65)} ${Math.round(perimeter * 0.35)}; animation: ${uid}-rflow ${sec(5.2, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-rainbow)" stroke-opacity="0.35" stroke-width="${Math.max(1, Number((strokeW * 0.7).toFixed(1)))}"/>
  <rect class="${uid}-border-rflow" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-rainbow)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'gradient-shimmer') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-shim { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }`,
        `.${uid}-border-shim { animation: ${uid}-shim ${sec(3.8, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-shim" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'marching-dashes') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-march { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -36; } }`,
        `.${uid}-border-march { animation: ${uid}-march ${sec(2.4, speed)} linear infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-march" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-width="${strokeW}" stroke-dasharray="10 8"/>`;
  } else if (animation.borderEffect === 'pulse-glow') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-pulse { 0%,100% { stroke-opacity: ${(0.35 * borderOpacity).toFixed(2)}; } 50% { stroke-opacity: ${borderOpacity.toFixed(2)}; } }`,
        `.${uid}-border-pulse { animation: ${uid}-pulse ${sec(3.2, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-pulse" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'breathe-halo') {
    const haloMin = Math.min(0.8, 0.16 * borderOpacity * Math.max(0.3, glowIntensity)).toFixed(2);
    const haloMax = Math.min(0.95, 0.5 * borderOpacity * Math.max(0.3, glowIntensity)).toFixed(2);
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-halo { 0%,100% { stroke-opacity: ${haloMin}; } 50% { stroke-opacity: ${haloMax}; } }`,
        `.${uid}-border-halo { animation: ${uid}-halo ${sec(3.6, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect class="${uid}-border-halo" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="${haloMax}" stroke-width="${Number((strokeW + 2.8 * Math.max(0.4, glowIntensity)).toFixed(1))}"/>
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'hud-corners') {
    const c = 18;
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-hud { 0%,100% { opacity: 0.65; } 50% { opacity: 1; } }`,
        `.${uid}-hud-c { animation: ${uid}-hud ${sec(2.6, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${Math.min(effRadius, 8)}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <g class="${uid}-hud-c" fill="none" stroke="${palette.primary}" stroke-width="${Math.max(2, strokeW)}" stroke-linecap="square">
    <path d="M ${inset} ${c} L ${inset} ${inset} L ${c} ${inset}"/>
    <path d="M ${width - c} ${inset} L ${width - inset} ${inset} L ${width - inset} ${c}"/>
    <path d="M ${inset} ${height - c} L ${inset} ${height - inset} L ${c} ${height - inset}"/>
    <path d="M ${width - c} ${height - inset} L ${width - inset} ${height - inset} L ${width - inset} ${height - c}"/>
  </g>`;
  } else if (animation.borderEffect === 'cyber-brackets') {
    const b = 26;
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-cbrk { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }`,
        `.${uid}-cbrk { animation: ${uid}-cbrk ${sec(2.8, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <g class="${uid}-cbrk" fill="none" stroke="url(#${uid}-grad)" stroke-width="${Math.max(2, strokeW)}" stroke-linecap="round">
    <path d="M ${inset + 6} ${b} L ${inset + 6} ${inset + 6} L ${b + 10} ${inset + 6}"/>
    <path d="M ${width - b - 10} ${inset + 6} L ${width - inset - 6} ${inset + 6} L ${width - inset - 6} ${b}"/>
    <path d="M ${inset + 6} ${height - b} L ${inset + 6} ${height - inset - 6} L ${b + 10} ${height - inset - 6}"/>
    <path d="M ${width - b - 10} ${height - inset - 6} L ${width - inset - 6} ${height - inset - 6} L ${width - inset - 6} ${height - b}"/>
  </g>`;
  } else if (animation.borderEffect === 'plasma-surge') {
    const durA = sec(4.4, speed);
    const durB = sec(5.9, speed);
    const arcInset = Math.max(7.5, inset + 5);
    const arcW = Math.max(10, Number((width - arcInset * 2).toFixed(1)));
    const arcH = Math.max(10, Number((height - arcInset * 2).toFixed(1)));
    const arcRx = Math.max(0, effRadius - 2);
    const regX = -140;
    const regY = -140;
    const regW = width + 280;
    const regH = height + 280;
    const glowBlur = Number((3.0 * Math.max(0.35, glowIntensity)).toFixed(1));
    defs.push(
      `<filter id="${uid}-plasma" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="${regX}" y="${regY}" width="${regW}" height="${regH}">
        <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" result="pNoiseA" seed="9" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="pNoiseA" dx="0" dy="0" result="pOffA">
          ${enabled ? `<animate attributeName="dy" values="-75;75;-75" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1" dur="${durA}" repeatCount="indefinite"/>` : ''}
        </feOffset>
        <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" result="pNoiseB" seed="17" x="${regX}" y="${regY}" width="${regW}" height="${regH}"/>
        <feOffset in="pNoiseB" dx="0" dy="0" result="pOffB">
          ${enabled ? `<animate attributeName="dx" values="75;-75;75" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1" dur="${durB}" repeatCount="indefinite"/>` : ''}
        </feOffset>
        <feComposite in="pOffA" in2="pOffB" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="pBlend"/>
        <feDisplacementMap in="SourceGraphic" in2="pBlend" scale="${enabled ? 8 : 4}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`,
      `<filter id="${uid}-plasma-aura" x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur stdDeviation="${glowBlur}"/>
      </filter>`
    );
    borderLayer = `
  ${glowIntensity > 0.05 ? `<rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="${stopB}" stroke-opacity="${Math.min(0.85, 0.45 * borderOpacity * Math.max(0.35, glowIntensity)).toFixed(2)}" stroke-width="${Number((strokeW + 2.4).toFixed(1))}" filter="url(#${uid}-plasma-aura)"/>` : ''}
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}" filter="url(#${uid}-plasma)"/>
  <rect x="${arcInset}" y="${arcInset}" width="${arcW}" height="${arcH}" rx="${arcRx}" fill="none" stroke="#FFFFFF" stroke-opacity="${(0.28 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(0.8, Number((strokeW * 0.4).toFixed(1)))}" filter="url(#${uid}-plasma)"/>`;
  } else if (animation.borderEffect === 'double-rail') {
    const innerInset = inset + 5;
    const innerW = Math.max(10, Number((width - innerInset * 2).toFixed(1)));
    const innerH = Math.max(10, Number((height - innerInset * 2).toFixed(1)));
    const innerRx = Math.max(0, effRadius - 3);
    const innerPerim = Math.round((innerW + innerH) * 2 - Math.min(innerRx, innerW / 2, innerH / 2) * (8 - 2 * Math.PI));
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-railA { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `@keyframes ${uid}-railB { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: ${innerPerim}; } }`,
        `.${uid}-rail-outer { stroke-dasharray: ${Math.round(perimeter * 0.18)} ${Math.round(perimeter * 0.32)}; animation: ${uid}-railA ${sec(5.0, speed)} linear infinite; }`,
        `.${uid}-rail-inner { stroke-dasharray: ${Math.round(innerPerim * 0.15)} ${Math.round(innerPerim * 0.35)}; animation: ${uid}-railB ${sec(6.2, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-opacity="${(0.55 * borderOpacity).toFixed(2)}" stroke-width="1"/>
  <rect x="${innerInset}" y="${innerInset}" width="${innerW}" height="${innerH}" rx="${innerRx}" fill="none" stroke="${palette.border}" stroke-opacity="${(0.45 * borderOpacity).toFixed(2)}" stroke-width="1"/>
  <rect class="${uid}-rail-outer" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${Math.max(1.2, strokeW * 0.85)}" stroke-linecap="round"/>
  <rect class="${uid}-rail-inner" x="${innerInset}" y="${innerInset}" width="${innerW}" height="${innerH}" rx="${innerRx}" fill="none" stroke="${stopB}" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${Math.max(1, strokeW * 0.72)}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'corner-sparks') {
    const c = 18;
    const sparkInset = inset + 2;
    const pts = [
      [sparkInset + 2, sparkInset + 2],
      [width - sparkInset - 2, sparkInset + 2],
      [sparkInset + 2, height - sparkInset - 2],
      [width - sparkInset - 2, height - sparkInset - 2],
    ];
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-spark { 0%,100% { opacity: ${(0.45 * borderOpacity).toFixed(2)}; transform: scale(0.85); } 50% { opacity: ${borderOpacity.toFixed(2)}; transform: scale(1.25); } }`,
        `.${uid}-spark-node { transform-box: fill-box; transform-origin: center; animation: ${uid}-spark ${sec(2.4, speed)} ease-in-out infinite; }`
      );
    }
    const diamonds = pts
      .map(
        ([sx, sy]) =>
          `<polygon class="${uid}-spark-node" points="${sx},${sy - 4.5} ${sx + 4.5},${sy} ${sx},${sy + 4.5} ${sx - 4.5},${sy}" fill="${stopB}"/>`
      )
      .join('\n    ');
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-opacity="${(0.65 * borderOpacity).toFixed(2)}" stroke-width="1"/>
  <g fill="none" stroke="${palette.primary}" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${Math.max(1.8, strokeW)}" stroke-linecap="round">
    <path d="M ${sparkInset} ${c + 8} L ${sparkInset} ${sparkInset} L ${c + 8} ${sparkInset}"/>
    <path d="M ${width - c - 8} ${sparkInset} L ${width - sparkInset} ${sparkInset} L ${width - sparkInset} ${c + 8}"/>
    <path d="M ${sparkInset} ${height - c - 8} L ${sparkInset} ${height - sparkInset} L ${c + 8} ${height - sparkInset}"/>
    <path d="M ${width - c - 8} ${height - sparkInset} L ${width - sparkInset} ${height - sparkInset} L ${width - sparkInset} ${height - c - 8}"/>
  </g>
  ${diamonds}`;
  } else if (animation.borderEffect === 'prism-frame') {
    defs.push(
      `<linearGradient id="${uid}-prism-rot" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#38BDF8"/>
        <stop offset="25%" stop-color="#818CF8"/>
        <stop offset="50%" stop-color="#EC4899"/>
        <stop offset="75%" stop-color="#F59E0B"/>
        <stop offset="100%" stop-color="#34D399"/>
        ${enabled ? `<animateTransform attributeName="gradientTransform" type="rotate" from="0 0.5 0.5" to="360 0.5 0.5" dur="${sec(6.0, speed)}" repeatCount="indefinite"/>` : ''}
      </linearGradient>`
    );
    borderLayer = `<rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-prism-rot)" stroke-opacity="${borderOpacity.toFixed(2)}" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'glitch-frame') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-fglitchA { 0%,86%,100% { transform: translate(0,0); } 88% { transform: translate(-2px, 0); } 92% { transform: translate(2px, 0); } 96% { transform: translate(-1px, 0); } }`,
        `@keyframes ${uid}-fglitchB { 0%,86%,100% { transform: translate(0,0); } 89% { transform: translate(2px, 0); } 93% { transform: translate(-2px, 0); } 97% { transform: translate(1px, 0); } }`,
        `.${uid}-gf-a { animation: ${uid}-fglitchA ${sec(3.8, speed)} steps(2, end) infinite; }`,
        `.${uid}-gf-b { animation: ${uid}-fglitchB ${sec(3.8, speed)} steps(2, end) infinite; }`
      );
    }
    borderLayer = `
  <rect class="${uid}-gf-a" x="${inset + 1}" y="${inset + 1}" width="${Math.max(10, rectW - 2)}" height="${Math.max(10, rectH - 2)}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-opacity="${(0.55 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(1.2, strokeW * 0.8)}"/>
  <rect class="${uid}-gf-b" x="${inset + 1}" y="${inset + 1}" width="${Math.max(10, rectW - 2)}" height="${Math.max(10, rectH - 2)}" rx="${effRadius}" fill="none" stroke="${stopB}" stroke-opacity="${(0.55 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(1.2, strokeW * 0.8)}"/>
  <rect x="${inset + 1}" y="${inset + 1}" width="${Math.max(10, rectW - 2)}" height="${Math.max(10, rectH - 2)}" rx="${effRadius}" fill="none" stroke="${palette.text}" stroke-opacity="${(0.75 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(1, strokeW * 0.65)}"/>`;
  } else if (animation.borderEffect === 'liquid-mercury') {
    const arc = Math.round(perimeter * 0.14);
    const gap = Math.round(perimeter * 0.36);
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-merc { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-merc-glint { stroke-dasharray: ${arc} ${gap}; animation: ${uid}-merc ${sec(4.4, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="#94A3B8" stroke-opacity="${(0.45 * borderOpacity).toFixed(2)}" stroke-width="${strokeW}"/>
  <rect class="${uid}-merc-glint" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="#F8FAFC" stroke-opacity="${(0.92 * borderOpacity).toFixed(2)}" stroke-width="${Math.max(1.4, strokeW * 0.9)}" stroke-linecap="round"/>`;
  }

  /* --- Animated Text Effects --- */
  if (enabled && animation.textEffect !== 'none') {
    titleClass = `${uid}-title-fx`;
    if (animation.textEffect === 'shimmer') {
      cssRules.push(
        `@keyframes ${uid}-tshim { 0%,100% { opacity: 0.78; } 50% { opacity: 1; } }`,
        `.${titleClass} { animation: ${uid}-tshim ${sec(3, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'glitch') {
      cssRules.push(
        `@keyframes ${uid}-tglitch { 0%,92%,100% { transform: translate(0,0); } 94% { transform: translate(-1.5px, 0.5px); } 96% { transform: translate(1.5px, -0.5px); } 98% { transform: translate(-1px, 0); } }`,
        `.${titleClass} { animation: ${uid}-tglitch ${sec(4.2, speed)} steps(2, end) infinite; }`
      );
    } else if (animation.textEffect === 'soft-reveal') {
      cssRules.push(
        `@keyframes ${uid}-treveal { 0% { opacity: 0.35; transform: translateY(3px); } 100% { opacity: 1; transform: translateY(0); } }`,
        `.${titleClass} { animation: ${uid}-treveal ${sec(1.2, speed)} ease-out forwards; }`
      );
    } else if (animation.textEffect === 'typewriter') {
      cssRules.push(
        `@keyframes ${uid}-ttype { 0% { opacity: 0.45; letter-spacing: -0.6px; } 60% { opacity: 0.92; letter-spacing: 0.3px; } 100% { opacity: 1; letter-spacing: 0px; } }`,
        `.${titleClass} { animation: ${uid}-ttype ${sec(2.0, speed)} steps(16, end) forwards; }`
      );
    } else if (animation.textEffect === 'chromatic-glitch') {
      cssRules.push(
        `@keyframes ${uid}-tchroma {
          0%, 88%, 100% { transform: translate(0, 0); filter: none; }
          90% { transform: translate(-1.8px, 0.4px) skewX(-2deg); filter: drop-shadow(2px 0 0 ${palette.primary}) drop-shadow(-2px 0 0 ${stopB}); }
          93% { transform: translate(1.8px, -0.4px) skewX(2deg); filter: drop-shadow(-2px 0 0 ${palette.primary}) drop-shadow(2px 0 0 ${stopB}); }
          96% { transform: translate(-1px, 0); filter: drop-shadow(1px 0 0 ${stopB}); }
        }`,
        `.${titleClass} { animation: ${uid}-tchroma ${sec(3.8, speed)} steps(2, end) infinite; }`
      );
    } else if (animation.textEffect === 'redaction-wipe') {
      cssRules.push(
        `@keyframes ${uid}-tredact {
          0% { opacity: 0.35; transform: translateX(-8px); }
          100% { opacity: 1; transform: translateX(0); }
        }`,
        `.${titleClass} { animation: ${uid}-tredact ${sec(1.4, speed)} cubic-bezier(0.22, 1, 0.36, 1) forwards; }`
      );
    } else if (animation.textEffect === 'gradient-flow') {
      cssRules.push(
        `@keyframes ${uid}-tflow { 0%,100% { fill: ${palette.text}; } 50% { fill: ${palette.primary}; } }`,
        `.${titleClass} { animation: ${uid}-tflow ${sec(4.5, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'neon-pulse') {
      cssRules.push(
        `@keyframes ${uid}-tneon { 0%,100% { fill: ${palette.text}; opacity: 0.92; } 50% { fill: ${stopB}; opacity: 1; } }`,
        `.${titleClass} { animation: ${uid}-tneon ${sec(2.8, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'wave-float') {
      cssRules.push(
        `@keyframes ${uid}-tfloat { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-2.5px); } }`,
        `.${titleClass} { animation: ${uid}-tfloat ${sec(3.4, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'tracking-expand') {
      cssRules.push(
        `@keyframes ${uid}-ttrack { 0%,100% { letter-spacing: 0px; } 50% { letter-spacing: 1.4px; } }`,
        `.${titleClass} { animation: ${uid}-ttrack ${sec(4.2, speed)} ease-in-out infinite; }`
      );
    }
  }

  const styleBlock =
    cssRules.length > 0 ? `<style>${cssRules.join(' ')}</style>` : '';

  return {
    styleBlock,
    defsBlock: defs.join('\n    '),
    backgroundLayer,
    borderLayer,
    titleClass,
  };
}
