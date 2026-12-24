import { getBrandIconMeta } from '../brandIcons';
import {
  buildTextSpacingAttrs,
  escapeXml,
  fitInlineFontSize,
  formatTechTileLabel,
  getFontStack,
  scaledFont,
  wrapAnimatedSvgCard,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

function shortLangSymbol(name: string): string {
  const n = name.trim();
  const known: Record<string, string> = {
    typescript: 'TS',
    javascript: 'JS',
    python: 'PY',
    csharp: 'C#',
    'c#': 'C#',
    'c++': 'C++',
    cpp: 'C++',
    go: 'Go',
    golang: 'Go',
    rust: 'RS',
    java: 'JV',
    kotlin: 'KT',
    swift: 'SW',
    ruby: 'RB',
    php: 'PHP',
    sql: 'SQL',
    html: 'HTM',
    css: 'CSS',
    shell: 'SH',
    bash: 'SH',
    dart: 'DT',
    r: 'R',
  };
  const key = n.toLowerCase();
  if (known[key]) return known[key];
  return n.replace(/[^a-zA-Z0-9#+.]/g, '').slice(0, 3).toUpperCase() || '?';
}

export interface GraphVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  series: number[];
  maxVal: number;
  totalRecent: number;
}

export interface HeatmapVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  cells: number[][];
  totalContribs: number;
}

export interface TopLangItem {
  name: string;
  percent: number;
  bytes?: number;
  color: string;
}

export interface TopLangsVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  langs: TopLangItem[];
  formatBytes: (bytes?: number) => string;
  sourceLabel?: string;
}

export interface LangRadarVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  langs: TopLangItem[];
}

export function renderContribGraphVariant(input: GraphVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, series, maxVal, totalRecent } = input;
  const { width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);
  const padX = 28;
  const topY = 58;
  const baseLine = height - 30;
  const chartH = baseLine - topY;
  const chartW = width - padX * 2;
  const pts = series.length > 0 ? series : [2, 4, 3, 6, 5, 8, 4, 7, 9, 6, 5, 7];
  const peak = Math.max(1, maxVal);

  if (variant === 'audio-equalizer') {
    const count = Math.min(30, pts.length);
    const slice = pts.slice(-count);
    const barGap = 4;
    const barW = Math.max(4, (chartW - barGap * (count - 1)) / count);
    const bars = slice.map((val, i) => {
      const ratio = Math.max(0.08, val / peak);
      const barH = Math.max(8, Math.round(chartH * ratio));
      const x = padX + i * (barW + barGap);
      const y = baseLine - barH;
      const col = i % 3 === 0 ? palette.primary : i % 3 === 1 ? palette.accent : '#10B981';
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${barH}" rx="2.5" fill="${col}" fill-opacity="0.88">
        <animate attributeName="height" values="${Math.max(6, barH - 6)};${barH};${Math.max(6, barH - 6)}" dur="${(1.5 + (i % 6) * 0.25).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="y" values="${y + 6};${y};${y + 6}" dur="${(1.5 + (i % 6) * 0.25).toFixed(2)}s" repeatCount="indefinite" />
      </rect>`;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>30-Day Activity Equalizer</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${scaledFont(11.5, doc.typography)}" font-weight="700">${totalRecent} COMMITS</text>
      <line x1="${padX}" y1="${baseLine}" x2="${width - padX}" y2="${baseLine}" stroke="${palette.border}" />
      ${bars}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: '30-day audio equalizer contribution graph',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `30-Day Activity Equalizer (${totalRecent} commits)`,
    };
  }

  if (variant === 'candlestick-chart') {
    const count = Math.min(20, pts.length);
    const slice = pts.slice(-count);
    const slotW = chartW / count;
    const cycleDur = 8;
    const candleCss = doc.animation.enabled
      ? `@keyframes ${uid}-candle-in { 0% { opacity: 0; transform: scaleY(0.15); } 10%,78% { opacity: 1; transform: scaleY(1); } 90%,100% { opacity: 0.12; transform: scaleY(0.4); } } .${uid}-candle { transform-box: fill-box; transform-origin: center bottom; animation: ${uid}-candle-in ${cycleDur}s ease-out infinite; } @keyframes ${uid}-bid-pulse { 0%,100% { opacity: 0.45; } 50% { opacity: 1; } } .${uid}-bid-dot { animation: ${uid}-bid-pulse 1.4s ease-in-out infinite; }`
      : '';
    const lastVal = slice[slice.length - 1] ?? 0;
    const lastCloseY = baseLine - (lastVal / peak) * chartH * 0.85;
    const lastCx = padX + (slice.length - 1) * slotW + slotW / 2;
    const candles = slice.map((val, i) => {
      const prev = i > 0 ? slice[i - 1] : val;
      const isUp = val >= prev;
      const col = isUp ? '#10B981' : palette.accent;
      const openY = baseLine - (prev / peak) * chartH * 0.85;
      const closeY = baseLine - (val / peak) * chartH * 0.85;
      const bodyTop = Math.min(openY, closeY);
      const bodyH = Math.max(6, Math.abs(closeY - openY));
      const wickTop = Math.max(topY, bodyTop - 10);
      const wickBot = Math.min(baseLine, bodyTop + bodyH + 10);
      const cx = padX + i * slotW + slotW / 2;
      const bodyW = Math.min(12, Math.max(5, slotW * 0.52));
      const delay = (i * 0.28).toFixed(2);
      return `
        <g class="${uid}-candle" style="animation-delay:${delay}s">
          <line x1="${cx.toFixed(1)}" y1="${wickTop.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${wickBot.toFixed(1)}" stroke="${col}" stroke-width="1.6" />
          <rect x="${(cx - bodyW / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${bodyH.toFixed(1)}" rx="1.5" fill="${col}" fill-opacity="0.92" />
        </g>`;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Commit Velocity Tape</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="#10B981" font-family="${fonts.mono}" font-size="${scaledFont(11.5, doc.typography)}" font-weight="800">▲ ${totalRecent} VOL</text>
      <line x1="${padX}" y1="${topY + chartH * 0.5}" x2="${width - padX}" y2="${topY + chartH * 0.5}" stroke="${palette.border}" stroke-dasharray="4 4" />
      <line x1="${padX}" y1="${baseLine}" x2="${width - padX}" y2="${baseLine}" stroke="${palette.border}" />
      ${candles}
      <line x1="${padX}" y1="${lastCloseY.toFixed(1)}" x2="${width - padX}" y2="${lastCloseY.toFixed(1)}" stroke="#10B981" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3" />
      <circle class="${uid}-bid-dot" cx="${lastCx.toFixed(1)}" cy="${lastCloseY.toFixed(1)}" r="3.5" fill="#10B981" />
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Candlestick contribution velocity chart',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraStyles: candleCss,
        body,
      }),
      altText: `Commit Velocity Tape (${totalRecent})`,
    };
  }

  if (variant === 'step-oscilloscope') {
    const stepW = chartW / Math.max(1, pts.length - 1);
    const coords = pts.map((v, i) => ({
      x: padX + i * stepW,
      y: baseLine - (v / peak) * chartH * 0.88,
    }));
    let pathD = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      const midX = ((coords[i - 1].x + coords[i].x) / 2).toFixed(1);
      pathD += ` L ${midX} ${coords[i - 1].y.toFixed(1)} L ${midX} ${coords[i].y.toFixed(1)} L ${coords[i].x.toFixed(1)} ${coords[i].y.toFixed(1)}`;
    }
    const gridLines = [0.25, 0.5, 0.75].map((r) => {
      const gy = (topY + chartH * r).toFixed(1);
      return `<line x1="${padX}" y1="${gy}" x2="${width - padX}" y2="${gy}" stroke="${palette.border}" stroke-opacity="0.45" stroke-dasharray="3 4" />`;
    }).join('');

    const extraDefs = `<filter id="${uid}-osc-glow"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>`;
    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Signal Oscilloscope</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="700">PEAK ${peak}/DAY · ${totalRecent} TOTAL</text>
      ${gridLines}
      <path d="${pathD}" fill="none" stroke="${palette.primary}" stroke-width="2.4" filter="url(#${uid}-osc-glow)" />
      <circle r="4.5" fill="${palette.accent}">
        <animateMotion dur="5.5s" repeatCount="indefinite" path="${pathD}" />
      </circle>
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Step oscilloscope contribution wave',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs,
        body,
      }),
      altText: `Signal Oscilloscope (${totalRecent} commits)`,
    };
  }

  return null;
}

export function renderContribHeatmapVariant(input: HeatmapVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, cells, totalContribs } = input;
  const { width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);
  const weeks = cells.slice(-26);

  if (variant === 'isometric-skyline') {
    const padX = 26;
    const depthX = 5;
    const depthY = 5;
    const availW = width - padX * 2 - depthX;
    const colW = availW / Math.max(1, weeks.length);
    const baseLine = height - 26;
    const maxBldH = height - 92;
    const isoCss = doc.animation.enabled
      ? `@keyframes ${uid}-iso-breathe { 0%,100% { transform: scaleY(0.82); } 50% { transform: scaleY(1.08); } } .${uid}-iso-col { transform-box: fill-box; transform-origin: center bottom; animation: ${uid}-iso-breathe 3.6s ease-in-out infinite; }`
      : '';
    const buildings = weeks.map((week, wi) => {
      const sum = week.reduce((acc, v) => acc + v, 0);
      const bH = Math.max(16, Math.min(maxBldH, 16 + sum * 5.2));
      const bw = Math.max(7, colW - depthX - 2.5);
      const x = padX + wi * colW;
      const y = baseLine - bH;
      const frontCol = sum > 10 ? palette.primary : sum > 4 ? palette.accent : palette.canvasBg;
      const topCol = sum > 10 ? palette.accent : palette.primary;
      const delay = ((wi * 0.19) % 3.4).toFixed(2);
      const frontOp = sum > 0 ? '0.94' : '0.58';
      return `
        <g class="${uid}-iso-col" style="animation-delay:${delay}s">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bH.toFixed(1)}" rx="1" fill="${frontCol}" fill-opacity="${frontOp}" stroke="${palette.border}" stroke-width="0.5" />
          <polygon points="${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw + depthX).toFixed(1)},${(y - depthY).toFixed(1)} ${(x + bw + depthX).toFixed(1)},${(baseLine - depthY).toFixed(1)} ${(x + bw).toFixed(1)},${baseLine.toFixed(1)}" fill="${frontCol}" fill-opacity="0.58" />
          <polygon points="${(x + bw).toFixed(1)},${y.toFixed(1)} ${(x + bw + depthX).toFixed(1)},${(y - depthY).toFixed(1)} ${(x + bw + depthX).toFixed(1)},${(baseLine - depthY).toFixed(1)} ${(x + bw).toFixed(1)},${baseLine.toFixed(1)}" fill="#000000" fill-opacity="0.28" />
          <polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x + depthX).toFixed(1)},${(y - depthY).toFixed(1)} ${(x + bw + depthX).toFixed(1)},${(y - depthY).toFixed(1)} ${(x + bw).toFixed(1)},${y.toFixed(1)}" fill="${topCol}" fill-opacity="0.95" />
        </g>`;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Contribution Skyline</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="700">26-WEEK CITY · ${totalContribs}</text>
      <line x1="${padX}" y1="${baseLine}" x2="${width - padX}" y2="${baseLine}" stroke="${palette.border}" />
      ${buildings}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Isometric contribution skyline',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraStyles: isoCss,
        body,
      }),
      altText: `Contribution Skyline (${totalContribs} commits)`,
    };
  }

  if (variant === 'snake-trail') {
    const cols = Math.min(28, cells.length);
    const rows = 7;
    const gridW = width - 48;
    const cellSize = Math.min(14, Math.floor((gridW - (cols - 1) * 3) / cols));
    const step = cellSize + 3;
    const startX = Math.round((width - cols * step) / 2);
    const startY = 56;
    const recent = cells.slice(-cols);

    const gridSvg = recent.map((week, ci) =>
      week.slice(0, rows).map((val, ri) => {
        const x = startX + ci * step;
        const y = startY + ri * step;
        const fill = val === 0 ? palette.canvasBg : val <= 2 ? `${palette.primary}55` : val <= 3 ? `${palette.primary}99` : palette.primary;
        return `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${fill}" />`;
      }).join('')
    ).join('');

    const leftX = startX + cellSize / 2;
    const rightX = startX + (cols - 1) * step + cellSize / 2;
    const r0 = startY + step * 1 + cellSize / 2;
    const r1 = startY + step * 2.5 + cellSize / 2;
    const r2 = startY + step * 4 + cellSize / 2;
    const r3 = startY + step * 5.5 + cellSize / 2;
    const snakePath = `M ${leftX} ${r0} L ${rightX} ${r0} L ${rightX} ${r1} L ${leftX} ${r1} L ${leftX} ${r2} L ${rightX} ${r2} L ${rightX} ${r3} L ${leftX} ${r3} Z`;

    const foodOrbs = [
      { x: Math.round(leftX + (rightX - leftX) * 0.35), y: r0, b: '0s' },
      { x: Math.round(leftX + (rightX - leftX) * 0.72), y: r1, b: '1.8s' },
      { x: Math.round(leftX + (rightX - leftX) * 0.28), y: r2, b: '3.4s' },
      { x: Math.round(leftX + (rightX - leftX) * 0.65), y: r3, b: '5.1s' },
    ]
      .map(
        (f) => `
      <circle cx="${f.x}" cy="${f.y}" r="4.2" fill="#FBBF24">
        ${doc.animation.enabled ? `<animate attributeName="r" values="3.2;5.2;3.2" dur="1.6s" begin="${f.b}" repeatCount="indefinite" /><animate attributeName="opacity" values="0.65;1;0.65" dur="1.6s" begin="${f.b}" repeatCount="indefinite" />` : ''}
      </circle>`
      )
      .join('');

    const trailCss = doc.animation.enabled
      ? `@keyframes ${uid}-snake-glow { to { stroke-dashoffset: -120; } } .${uid}-snake-trail { stroke-dasharray: 28 92; animation: ${uid}-snake-glow 3.2s linear infinite; }`
      : '';

    const segments = [
      { r: 5.8, op: 1.0, col: '#10B981', begin: '0s', isHead: true },
      { r: 5.1, op: 0.92, col: '#10B981', begin: '-0.14s', isHead: false },
      { r: 4.5, op: 0.80, col: '#34D399', begin: '-0.28s', isHead: false },
      { r: 3.9, op: 0.66, col: '#34D399', begin: '-0.42s', isHead: false },
      { r: 3.3, op: 0.50, col: palette.accent, begin: '-0.56s', isHead: false },
      { r: 2.6, op: 0.36, col: palette.accent, begin: '-0.70s', isHead: false },
    ];
    const snakeSvg = doc.animation.enabled
      ? [...segments]
          .reverse()
          .map(
            (seg) => `
      <g>
        <circle r="${seg.r}" fill="${seg.col}" fill-opacity="${seg.op}" />
        ${seg.isHead ? `<circle cx="1.8" cy="-1.6" r="1" fill="#06130D" /><circle cx="1.8" cy="1.6" r="1" fill="#06130D" />` : ''}
        <animateMotion dur="8.4s" begin="${seg.begin}" repeatCount="indefinite" rotate="auto" path="${snakePath}" />
      </g>`
          )
          .join('')
      : `<circle cx="${leftX}" cy="${r0}" r="5.5" fill="#10B981" />`;

    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Contribution Snake Matrix</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="#10B981" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">SNAKE ACTIVE</text>
      ${gridSvg}
      <path d="${snakePath}" fill="none" stroke="#10B981" stroke-opacity="0.16" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" />
      <path class="${uid}-snake-trail" d="${snakePath}" fill="none" stroke="#34D399" stroke-opacity="0.48" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      ${foodOrbs}
      ${snakeSvg}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Contribution snake grid',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraStyles: trailCss,
        body,
      }),
      altText: 'Contribution Snake Matrix',
    };
  }

  if (variant === 'space-invaders') {
    const cols = Math.min(26, cells.length);
    const rows = 7;
    const cellSize = Math.min(13, Math.floor((width - 56 - (cols - 1) * 3) / cols));
    const step = cellSize + 3;
    const startX = Math.round((width - cols * step) / 2);
    const startY = 58;
    const shipY = height - 28;
    const recent = cells.slice(-cols);
    const shotCols = [
      Math.min(cols - 1, Math.max(0, Math.round(cols * 0.2))),
      Math.min(cols - 1, Math.max(0, Math.round(cols * 0.5))),
      Math.min(cols - 1, Math.max(0, Math.round(cols * 0.8))),
    ];
    const shotMeta = shotCols.map((ci, sIdx) => {
      const colData = recent[ci] || [];
      let targetRi = rows - 1;
      for (let ri = rows - 1; ri >= 0; ri--) {
        if ((colData[ri] ?? 0) > 0) {
          targetRi = ri;
          break;
        }
      }
      return {
        ci,
        ri: targetRi,
        x: startX + ci * step + cellSize / 2,
        y: startY + targetRi * step + cellSize / 2,
        begin: (sIdx * 1.15).toFixed(2),
      };
    });

    const blocks = recent.map((week, ci) =>
      week.slice(0, rows).map((val, ri) => {
        const x = startX + ci * step;
        const y = startY + ri * step;
        const active = val > 0;
        const fill = !active ? palette.canvasBg : val >= 3 ? palette.accent : palette.primary;
        return `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.5" fill="${fill}" fill-opacity="${active ? '0.92' : '0.45'}" />`;
      }).join('')
    ).join('');

    const lasersSvg = doc.animation.enabled
      ? shotMeta
          .map(
            (s) => `
      <rect x="${(s.x - 1.5).toFixed(1)}" y="${shipY - 6}" width="3" height="12" rx="1.5" fill="${palette.accent}" opacity="0">
        <animate attributeName="y" values="${shipY - 6};${s.y};${s.y}" keyTimes="0;0.7;1" dur="3.45s" begin="${s.begin}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.68;0.78;1" dur="3.45s" begin="${s.begin}s" repeatCount="indefinite" />
      </rect>
      <circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="2" fill="none" stroke="#FFFFFF" stroke-width="1.8" opacity="0">
        <animate attributeName="r" values="2;13;16" keyTimes="0;0.8;1" dur="3.45s" begin="${(Number(s.begin) + 2.35).toFixed(2)}s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.95;0.45;0" keyTimes="0;0.14;0.26" dur="3.45s" begin="${(Number(s.begin) + 2.35).toFixed(2)}s" repeatCount="indefinite" />
      </circle>`
          )
          .join('')
      : '';

    const rightPatrol = startX + cols * step - 24;
    const shipPath = `${startX} ${shipY}; ${rightPatrol} ${shipY}; ${startX} ${shipY}`;
    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Arcade Commit Invaders</text>
      <text x="${width - 24}" y="32" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">SCORE ${totalContribs}</text>
      ${blocks}
      ${lasersSvg}
      <g${!doc.animation.enabled ? ` transform="translate(${Math.round((startX + rightPatrol) / 2)} ${shipY})"` : ''}>
        <rect x="9" y="-2" width="4" height="6" rx="1" fill="#FFFFFF" />
        <rect x="5" y="4" width="12" height="5" rx="1" fill="${palette.primary}" />
        <rect x="0" y="9" width="22" height="6" rx="1.5" fill="${palette.primary}" />
        <rect x="3" y="10" width="4" height="2" fill="${palette.accent}" />
        <rect x="15" y="10" width="4" height="2" fill="${palette.accent}" />
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="${shipPath}" dur="6s" repeatCount="indefinite" />` : ''}
      </g>
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Space invaders contribution arcade',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Arcade Commit Invaders (Score ${totalContribs})`,
    };
  }

  if (variant === 'pet-garden') {
    const cardH = Math.max(height, 228);
    const groundY = cardH - 54;
    const gardenWeeks = cells.slice(-14);
    const slotW = (width - 72) / Math.max(1, gardenWeeks.length);
    const sunX = width - 68;
    const sunY = 74;
    const starsSvg = [
      { x: 64, y: 66, d: '2.4s' },
      { x: 148, y: 58, d: '3.1s' },
      { x: 242, y: 72, d: '2.8s' },
      { x: 356, y: 62, d: '3.6s' },
      { x: 472, y: 70, d: '2.5s' },
      { x: 590, y: 60, d: '3.3s' },
      { x: 696, y: 76, d: '2.9s' },
    ]
      .filter((st) => st.x < width - 110)
      .map(
        (st) =>
          `<rect x="${st.x}" y="${st.y}" width="3" height="3" fill="${palette.accent}" opacity="0.5">${doc.animation.enabled ? `<animate attributeName="opacity" values="0.2;0.95;0.2" dur="${st.d}" repeatCount="indefinite"/>` : ''}</rect>`
      )
      .join('');

    const plantsSvg = gardenWeeks
      .map((week, idx) => {
        const sum = week.reduce((acc, v) => acc + v, 0);
        const px = Math.round(36 + idx * slotW + slotW / 2);
        const stemH = Math.max(10, Math.min(64, 10 + sum * 4.2));
        const topY = groundY - stemH;
        const blossomCol = sum >= 8 ? '#F472B6' : sum >= 4 ? '#FBBF24' : palette.primary;
        if (sum >= 9) {
          return `
        <g>
          <rect x="${px - 3}" y="${topY + 18}" width="6" height="${stemH - 18}" fill="#78350F" />
          <rect x="${px - 14}" y="${topY}" width="28" height="20" rx="4" fill="#16A34A" />
          <rect x="${px - 9}" y="${topY - 8}" width="18" height="12" rx="3" fill="#22C55E" />
          <rect x="${px - 4}" y="${topY + 4}" width="4" height="4" fill="${blossomCol}" />
          <rect x="${px + 5}" y="${topY + 10}" width="4" height="4" fill="#FDE047" />
        </g>`;
        }
        if (sum >= 3) {
          return `
        <g>
          <rect x="${px - 1.5}" y="${topY + 8}" width="3" height="${stemH - 8}" fill="#22C55E" />
          <rect x="${px - 7}" y="${groundY - 12}" width="6" height="4" rx="1" fill="#16A34A" />
          <rect x="${px + 1}" y="${groundY - 16}" width="6" height="4" rx="1" fill="#16A34A" />
          <rect x="${px - 5}" y="${topY}" width="10" height="10" rx="2" fill="${blossomCol}" />
          <rect x="${px - 2}" y="${topY + 3}" width="4" height="4" fill="#FEF08A" />
        </g>`;
        }
        return `
        <g>
          <rect x="${px - 1.5}" y="${topY}" width="3" height="${stemH}" fill="#4ADE80" />
          <rect x="${px - 5}" y="${topY - 3}" width="5" height="4" rx="1" fill="#22C55E" />
          <rect x="${px + 1}" y="${topY - 1}" width="5" height="4" rx="1" fill="#86EFAC" />
        </g>`;
      })
      .join('');

    const petStartX = 64;
    const petEndX = Math.max(120, width - 124);
    const petY = groundY - 30;
    const petSprite = `
      <g${!doc.animation.enabled ? ` transform="translate(${Math.round((petStartX + petEndX) / 2)} ${petY})"` : ''}>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="${petStartX} ${petY}; ${petEndX} ${petY - 4}; ${petStartX} ${petY}" dur="9.5s" repeatCount="indefinite" />` : ''}
        <rect x="4" y="4" width="32" height="24" rx="8" fill="${palette.primary}" stroke="#062216" stroke-width="1.8" />
        <rect x="8" y="-2" width="7" height="8" rx="2" fill="${palette.accent}" />
        <rect x="25" y="-2" width="7" height="8" rx="2" fill="${palette.accent}" />
        <rect x="12" y="12" width="4" height="5" rx="1" fill="#062216" />
        <rect x="24" y="12" width="4" height="5" rx="1" fill="#062216" />
        <path d="M 16 20 Q 20 24 24 20" fill="none" stroke="#062216" stroke-width="1.8" stroke-linecap="round" />
        <rect x="10" y="27" width="6" height="5" rx="1.5" fill="${palette.primary}" />
        <rect x="24" y="27" width="6" height="5" rx="1.5" fill="${palette.primary}" />
      </g>`;

    const heartsSvg = doc.animation.enabled
      ? [
          { x: Math.round(width * 0.28), y: groundY - 44, g: '♥', col: '#F472B6', d: '3.6s', b: '0s' },
          { x: Math.round(width * 0.54), y: groundY - 52, g: '✦', col: '#FDE047', d: '4.1s', b: '1.2s' },
          { x: Math.round(width * 0.74), y: groundY - 42, g: '♥', col: '#FB7185', d: '3.9s', b: '2.1s' },
        ]
          .map(
            (h) => `
      <text x="${h.x}" y="${h.y}" text-anchor="middle" fill="${h.col}" font-size="13" opacity="0">${h.g}
        <animate attributeName="y" values="${h.y};${h.y - 34}" dur="${h.d}" begin="${h.b}" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;0" keyTimes="0;0.25;1" dur="${h.d}" begin="${h.b}" repeatCount="indefinite" />
      </text>`
          )
          .join('')
      : '';

    const moodLabel = totalContribs >= 300 ? 'THRIVING' : totalContribs >= 80 ? 'HAPPY' : 'CURIOUS';
    const body = `
      <text data-display-text="true" x="24" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Pet Commit Garden</text>
      <rect x="${width - 134}" y="15" width="110" height="22" rx="11" fill="${palette.canvasBg}" stroke="${palette.primary}" stroke-opacity="0.55" />
      <text x="${width - 79}" y="30" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10" font-weight="800">MOOD: ${moodLabel}</text>
      ${starsSvg}
      <circle cx="${sunX}" cy="${sunY}" r="16" fill="#FDE047" fill-opacity="0.22">
        ${doc.animation.enabled ? `<animate attributeName="r" values="14;19;14" dur="4s" repeatCount="indefinite" />` : ''}
      </circle>
      <circle cx="${sunX}" cy="${sunY}" r="9.5" fill="#FDE047" />
      <rect x="18" y="${groundY}" width="${width - 36}" height="10" rx="3" fill="#22C55E" fill-opacity="0.72" />
      <rect x="18" y="${groundY + 10}" width="${width - 36}" height="14" rx="3" fill="#14532D" fill-opacity="0.75" />
      ${plantsSvg}
      ${petSprite}
      ${heartsSvg}
      <text x="24" y="${cardH - 12}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5" font-weight="700">14-WEEK TERRARIUM · WATERED BY COMMITS</text>
      <text x="${width - 24}" y="${cardH - 12}" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5" font-weight="800">PET XP: ${totalContribs}</text>
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: cardH,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Pet Habitat Tamagotchi commit garden',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Pet Commit Garden (${totalContribs} XP)`,
    };
  }

  if (variant === 'rpg-boss-battle') {
    const cardH = Math.max(height, 232);
    const floorY = cardH - 64;
    const bossMaxHp = 1000;
    const dmgDealt = Math.min(bossMaxHp, Math.max(120, totalContribs * 2));
    const hpRemain = Math.max(0, bossMaxHp - dmgDealt);
    const hpPct = Math.max(0.08, hpRemain / bossMaxHp);
    const hpBarX = 24;
    const hpBarW = width - 48;
    const heroX = Math.round(width * 0.22);
    const dragonX = Math.round(width * 0.72);
    const streakNow = ctx.profile.contributions?.currentStreak ?? 0;
    const rankLabel = totalContribs >= 500 ? 'S' : totalContribs >= 250 ? 'A+' : 'A';
    const hpCol = hpPct > 0.55 ? '#22C55E' : hpPct > 0.25 ? '#F59E0B' : '#EF4444';

    const questChips = [
      { lbl: `QUEST: ${ctx.profile.publicRepos} REPOS`, col: palette.primary },
      { lbl: `STREAK: ${streakNow}D ACTIVE`, col: '#22C55E' },
      { lbl: `RANK: ${rankLabel}-TIER`, col: palette.accent },
    ];
    const chipGap = 10;
    const chipW = Math.floor((width - 48 - chipGap * 2) / 3);
    const chipsSvg = questChips
      .map((q, i) => {
        const cx = 24 + i * (chipW + chipGap);
        return `
      <rect x="${cx}" y="${cardH - 36}" width="${chipW}" height="22" rx="6" fill="${palette.canvasBg}" stroke="${q.col}" stroke-opacity="0.65" />
      <text x="${cx + Math.round(chipW / 2)}" y="${cardH - 21.5}" text-anchor="middle" fill="${q.col}" font-family="${fonts.mono}" font-size="9.5" font-weight="800">${escapeXml(q.lbl)}</text>`;
      })
      .join('');

    const torches = [44, width - 56]
      .map(
        (tx) => `
      <rect x="${tx}" y="${floorY - 46}" width="6" height="22" fill="#78350F" />
      <circle cx="${tx + 3}" cy="${floorY - 50}" r="7" fill="#F59E0B" fill-opacity="0.28">
        ${doc.animation.enabled ? `<animate attributeName="r" values="6;10;6" dur="1.4s" repeatCount="indefinite" />` : ''}
      </circle>
      <polygon points="${tx - 1},${floorY - 46} ${tx + 3},${floorY - 58} ${tx + 7},${floorY - 46}" fill="#FBBF24" />`
      )
      .join('');

    const body = `
      <text data-display-text="true" x="24" y="30" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Dungeon Boss Raid · Bug Dragon</text>
      <text x="${width - 24}" y="30" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5" font-weight="800">YEARLY DMG: ${totalContribs}</text>
      <rect x="${hpBarX}" y="42" width="${hpBarW}" height="12" rx="4" fill="${palette.canvasBg}" stroke="${palette.border}" />
      <rect x="${hpBarX + 1}" y="43" width="${Math.round((hpBarW - 2) * hpPct)}" height="10" rx="3" fill="${hpCol}" />
      <text x="${hpBarX + 8}" y="51.5" fill="#FFFFFF" font-family="${fonts.mono}" font-size="8.5" font-weight="900">BOSS HP ${hpRemain} / ${bossMaxHp}</text>
      <rect x="20" y="${floorY}" width="${width - 40}" height="16" rx="3" fill="${palette.canvasBg}" stroke="${palette.border}" />
      ${torches}
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="0 0; 28 -4; 0 0; 0 0" keyTimes="0;0.2;0.45;1" dur="2.6s" repeatCount="indefinite" />` : ''}
        <rect x="${heroX - 12}" y="${floorY - 38}" width="24" height="26" rx="4" fill="${palette.primary}" stroke="#1C1917" stroke-width="1.6" />
        <rect x="${heroX - 10}" y="${floorY - 50}" width="20" height="14" rx="3" fill="#E5E7EB" />
        <rect x="${heroX}" y="${floorY - 46}" width="8" height="4" fill="#1C1917" />
        <rect x="${heroX + 12}" y="${floorY - 34}" width="24" height="5" rx="1.5" fill="#FDE047" />
        <rect x="${heroX - 10}" y="${floorY - 12}" width="7" height="12" fill="#92400E" />
        <rect x="${heroX + 3}" y="${floorY - 12}" width="7" height="12" fill="#92400E" />
      </g>
      <g>
        ${doc.animation.enabled ? `<animate attributeName="opacity" values="1;1;0.45;1;1" keyTimes="0;0.18;0.26;0.38;1" dur="2.6s" repeatCount="indefinite" />` : ''}
        <rect x="${dragonX - 28}" y="${floorY - 58}" width="56" height="44" rx="10" fill="#DC2626" stroke="#450A0A" stroke-width="2" />
        <polygon points="${dragonX - 28},${floorY - 42} ${dragonX - 54},${floorY - 64} ${dragonX - 18},${floorY - 54}" fill="#991B1B" />
        <polygon points="${dragonX + 28},${floorY - 42} ${dragonX + 54},${floorY - 64} ${dragonX + 18},${floorY - 54}" fill="#991B1B" />
        <rect x="${dragonX - 14}" y="${floorY - 46}" width="7" height="6" rx="1" fill="#FDE047" />
        <rect x="${dragonX + 7}" y="${floorY - 46}" width="7" height="6" rx="1" fill="#FDE047" />
        <rect x="${dragonX - 10}" y="${floorY - 30}" width="20" height="5" rx="1" fill="#450A0A" />
        <rect x="${dragonX - 18}" y="${floorY - 14}" width="11" height="14" fill="#991B1B" />
        <rect x="${dragonX + 7}" y="${floorY - 14}" width="11" height="14" fill="#991B1B" />
      </g>
      ${doc.animation.enabled ? `<path d="M ${dragonX - 42} ${floorY - 56} Q ${dragonX - 22} ${floorY - 36} ${dragonX - 40} ${floorY - 14}" fill="none" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.18;0.24;0.38;1" dur="2.6s" repeatCount="indefinite" /></path>
      <text x="${dragonX}" y="${floorY - 68}" text-anchor="middle" fill="#FDE047" font-family="${fonts.mono}" font-size="11.5" font-weight="900" opacity="0">-CRIT!<animate attributeName="y" values="${floorY - 64};${floorY - 88}" dur="2.6s" repeatCount="indefinite" /><animate attributeName="opacity" values="0;0;1;0;0" keyTimes="0;0.18;0.26;0.58;1" dur="2.6s" repeatCount="indefinite" /></text>` : ''}
      ${chipsSvg}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: cardH,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'RPG Dungeon Boss HP Battle',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Dungeon Boss Raid (${totalContribs} DMG)`,
    };
  }

  return null;
}

export function renderTopLangsVariant(input: TopLangsVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, langs, formatBytes, sourceLabel } = input;
  const { width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);
  const list = langs.slice(0, 6);

  if (variant === 'donut-ring') {
    const cx = width >= 620 ? 130 : 92;
    const cy = Math.round(height / 2 + 14);
    const r = width >= 620 ? 58 : 44;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const arcs = list.map((l) => {
      const seg = (l.percent / 100) * circ;
      const slice = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${l.color}" stroke-width="16" stroke-dasharray="${Math.max(2, seg - 2).toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += seg;
      return slice;
    }).join('');

    const legendX = cx + r + 34;
    const legend = list.map((l, idx) => {
      const y = 72 + idx * 30;
      const legLabel = formatTechTileLabel(l.name, 12);
      const legFont = fitInlineFontSize(legLabel, Math.max(68, width - legendX - 74), scaledFont(12, doc.typography), 9.2, 0.54);
      return `
        <circle cx="${legendX}" cy="${y - 4}" r="4.5" fill="${l.color}" />
        <text x="${legendX + 14}" y="${y}" fill="${palette.text}" font-family="${fonts.body}" font-size="${legFont}" font-weight="700">${escapeXml(legLabel)}</text>
        <text x="${width - 24}" y="${y}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(11.5, doc.typography)}" font-weight="700">${l.percent.toFixed(1)}%</text>
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Language Ring Breakdown</text>
      ${sourceLabel ? `<text x="${width - 24}" y="34" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(sourceLabel)}</text>` : ''}
      ${arcs}
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(14, doc.typography)}" font-weight="800">${list.length} ${list.length === 1 ? 'LANG' : 'LANGS'}</text>
      ${legend}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Top languages donut ring',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: 'Language Ring Breakdown',
    };
  }

  if (variant === 'orbit-bubbles') {
    const cardH = Math.max(height, 232);
    const cx = Math.round(width / 2);
    const cy = Math.round(cardH / 2 + 18);
    const orbitR = width >= 620 ? 118 : 78;
    const orbitRx = orbitR * (width >= 620 ? 1.48 : 1.18);
    const maxRy = Math.max(40, (cardH - 122) / 2);
    const orbitRy = Math.min(orbitR * 0.6, maxRy);
    const bubbles = list.map((l, idx) => {
      const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const bx = cx + Math.cos(angle) * orbitRx;
      const by = cy + Math.sin(angle) * orbitRy;
      const rad = Math.max(21, Math.min(30, 18 + l.percent * 0.34));
      const icon = getBrandIconMeta(l.name);
      const centerGlyph = !icon.isFallback
        ? `<svg x="${(bx - 9).toFixed(1)}" y="${(by - 15).toFixed(1)}" width="18" height="18" viewBox="0 0 24 24">${icon.svgContent}</svg>
           <text x="${bx.toFixed(1)}" y="${(by + 13).toFixed(1)}" text-anchor="middle" fill="${l.color}" font-family="${fonts.mono}" font-size="${scaledFont(9.5, doc.typography)}" font-weight="800">${l.percent.toFixed(0)}%</text>`
        : `<text x="${bx.toFixed(1)}" y="${(by - 2).toFixed(1)}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">${escapeXml(shortLangSymbol(l.name))}</text>
           <text x="${bx.toFixed(1)}" y="${(by + 12).toFixed(1)}" text-anchor="middle" fill="${l.color}" font-family="${fonts.mono}" font-size="${scaledFont(9.5, doc.typography)}" font-weight="800">${l.percent.toFixed(0)}%</text>`;
      return `
        <line x1="${cx}" y1="${cy}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${l.color}" stroke-opacity="0.3" stroke-dasharray="3 3" />
        <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${rad.toFixed(1)}" fill="${l.color}" fill-opacity="0.2" stroke="${l.color}" stroke-width="1.8" />
        ${centerGlyph}
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Language Orbit Cluster</text>
      <circle cx="${cx}" cy="${cy}" r="22" fill="${palette.canvasBg}" stroke="${palette.primary}" stroke-width="1.5" />
      <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(10, doc.typography)}" font-weight="800">CORE</text>
      ${bubbles}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: cardH,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Language orbit cluster',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: 'Language Orbit Cluster',
    };
  }

  if (variant === 'metro-lines') {
    const padX = 24;
    const trackW = Math.max(80, width - padX * 2 - 175);
    const lines = list.map((l, idx) => {
      const y = 72 + idx * 32;
      const stopX = padX + 100 + Math.max(18, (l.percent / 100) * trackW);
      const byteTag = formatBytes(l.bytes);
      const metroLabel = formatTechTileLabel(l.name, 12);
      const metroFont = fitInlineFontSize(metroLabel, 90, scaledFont(11.5, doc.typography), 9.0, 0.54);
      return `
        <text x="${padX}" y="${y + 4}" fill="${palette.text}" font-family="${fonts.body}" font-size="${metroFont}" font-weight="700">${escapeXml(metroLabel)}</text>
        <line x1="${padX + 100}" y1="${y}" x2="${stopX.toFixed(1)}" y2="${y}" stroke="${l.color}" stroke-width="4" stroke-linecap="round" />
        <circle cx="${padX + 100}" cy="${y}" r="4.5" fill="${palette.cardBg}" stroke="${l.color}" stroke-width="2" />
        <circle cx="${stopX.toFixed(1)}" cy="${y}" r="5" fill="${l.color}" />
        <text x="${width - padX}" y="${y + 4}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="700">${l.percent.toFixed(1)}%${byteTag ? ` · ${byteTag}` : ''}</text>
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>Language Transit Lines</text>
      <text x="${width - 24}" y="34" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(10.5, doc.typography)}" font-weight="700">${escapeXml(sourceLabel || 'STACK MAP')}</text>
      ${lines}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Language metro transit lines',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: 'Language Transit Lines',
    };
  }

  return null;
}

export function renderLangRadarVariant(input: LangRadarVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, langs } = input;
  const { width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);
  const list = langs.slice(0, 6);

  if (variant === 'constellation-map') {
    const cx = Math.round(width / 2);
    const cy = Math.round(height / 2 + 12);
    const rMax = Math.min(72, Math.round(height / 2 - 48));
    const nodes = list.map((l, idx) => {
      const a = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const dist = rMax * (0.45 + Math.min(0.55, l.percent / 80));
      return {
        x: cx + Math.cos(a) * dist * 1.35,
        y: cy + Math.sin(a) * dist,
        lx: cx + Math.cos(a) * (rMax + 24) * 1.35,
        ly: cy + Math.sin(a) * (rMax + 18),
        l,
      };
    });

    const links = nodes.map((n, i) => {
      const next = nodes[(i + 1) % nodes.length];
      return `<line x1="${n.x.toFixed(1)}" y1="${n.y.toFixed(1)}" x2="${next.x.toFixed(1)}" y2="${next.y.toFixed(1)}" stroke="${palette.primary}" stroke-opacity="0.45" stroke-width="1.4" />
        <line x1="${cx}" y1="${cy}" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}" stroke="${palette.accent}" stroke-opacity="0.25" stroke-dasharray="3 3" />`;
    }).join('');

    const stars = nodes.map((n, i) => {
      const starLabel = formatTechTileLabel(n.l.name, 12);
      const starFont = fitInlineFontSize(starLabel, 78, scaledFont(10.5, doc.typography), 8.6, 0.54);
      return `
      <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="5" fill="${n.l.color}">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="${(2 + i * 0.4).toFixed(1)}s" repeatCount="indefinite" />
      </circle>
      <text x="${n.lx.toFixed(1)}" y="${n.ly.toFixed(1)}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.body}" font-size="${starFont}" font-weight="700">${escapeXml(starLabel)}</text>
    `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="800"${sp}>Skill Constellation Map</text>
      ${links}
      <circle cx="${cx}" cy="${cy}" r="6" fill="${palette.primary}" />
      ${stars}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Language constellation map',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: 'Skill Constellation Map',
    };
  }

  if (variant === 'polar-rose') {
    const cx = Math.round(width / 2);
    const cy = Math.round(height / 2 + 12);
    const rMax = Math.min(72, Math.round(height / 2 - 48));
    const rings = [0.35, 0.7, 1].map((r) => `<circle cx="${cx}" cy="${cy}" r="${(rMax * r).toFixed(1)}" fill="none" stroke="${palette.border}" stroke-dasharray="3 3" />`).join('');
    const petals = list.map((l, idx) => {
      const a0 = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((idx + 0.8) / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const r = Math.max(22, rMax * Math.min(1, 0.35 + l.percent / 70));
      const x0 = cx + Math.cos(a0) * r;
      const y0 = cy + Math.sin(a0) * r;
      const x1 = cx + Math.cos(a1) * r;
      const y1 = cy + Math.sin(a1) * r;
      const lx = cx + Math.cos((a0 + a1) / 2) * (rMax + 20);
      const ly = cy + Math.sin((a0 + a1) / 2) * (rMax + 18);
      const petalLabel = formatTechTileLabel(l.name, 12);
      const petalFont = fitInlineFontSize(petalLabel, 72, scaledFont(10, doc.typography), 8.5, 0.54);
      return `
        <path d="M ${cx} ${cy} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${l.color}" fill-opacity="0.45" stroke="${l.color}" stroke-width="1.5" />
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.body}" font-size="${petalFont}" font-weight="700">${escapeXml(petalLabel)}</text>
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="800"${sp}>Polar Rose Distribution</text>
      ${rings}
      ${petals}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Polar rose language diagram',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: 'Polar Rose Distribution',
    };
  }

  return null;
}
