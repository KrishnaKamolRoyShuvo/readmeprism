import type { ProfileData } from '../types';
import {
  buildTextSpacingAttrs,
  compactPhraseNoEllipsis,
  escapeXml,
  fitInlineFontSize,
  getFontStack,
  scaledFont,
  wrapAnimatedSvgCard,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

export interface StatsVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  title: string;
  totalCommits: number;
  totalContribs: number;
  totalPRs: number;
  totalIssues: number;
  grade: string;
  fillRatio: number;
  formatNumber: (n: number) => string;
}

export interface StreakVariantContext {
  ctx: WidgetRenderContext;
  variant: string;
  height: number;
  totalContribs: number;
  currentStreak: number;
  longestStreak: number;
  formatNumber: (n: number) => string;
}

function resolveStatsRows(
  profile: ProfileData,
  totalContribs: number,
  totalCommits: number,
  totalPRs: number,
  totalIssues: number,
  formatNumber: (n: number) => string
) {
  return [
    { label: 'Contributions', short: 'CONTRIBS', val: formatNumber(totalContribs), ratio: Math.min(1, totalContribs / 1000) },
    { label: 'Commits (1Y)', short: 'COMMITS', val: formatNumber(totalCommits), ratio: Math.min(1, totalCommits / 800) },
    { label: 'PRs & Issues', short: 'PR / ISS', val: `${totalPRs} / ${totalIssues}`, ratio: Math.min(1, (totalPRs + totalIssues) / 80) },
    { label: 'Repositories', short: 'REPOS', val: formatNumber(profile.publicRepos), ratio: Math.min(1, profile.publicRepos / 50) },
    { label: 'Stars / Followers', short: 'STARS / FLW', val: `${formatNumber(profile.totalStars)} / ${formatNumber(profile.followers)}`, ratio: Math.min(1, (profile.totalStars + profile.followers) / 100) },
  ];
}

export function renderStatsVariant(input: StatsVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, title, totalCommits, totalContribs, totalPRs, totalIssues, grade, fillRatio, formatNumber } = input;
  const { profile, width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);
  const rows = resolveStatsRows(profile, totalContribs, totalCommits, totalPRs, totalIssues, formatNumber);

  if (variant === 'breathing-tiles') {
    const padX = 24;
    const cols = width >= 660 ? 5 : 3;
    const tileRows = cols === 5 ? 1 : 2;
    const gap = 12;
    const cardH = tileRows === 2 ? Math.max(height, 232) : height;
    const tileW = (width - padX * 2 - gap * (cols - 1)) / cols;
    const tileH = tileRows === 1 ? cardH - 86 : Math.floor((cardH - 84 - gap) / 2);
    const tileColors = [palette.primary, palette.accent, '#10B981', '#F59E0B', '#A855F7'];

    const tiles = rows.slice(0, 5).map((r, idx) => {
      const col = idx % cols;
      const rowIdx = Math.floor(idx / cols);
      const x = padX + col * (tileW + gap);
      const y = 58 + rowIdx * (tileH + gap);
      const colAccent = tileColors[idx % tileColors.length];
      const valSize = fitInlineFontSize(r.val, Math.max(44, tileW - 24), scaledFont(width >= 660 ? 22 : 18, doc.typography), 9.5, 0.62);
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${tileH}" rx="12" fill="${palette.canvasBg}" stroke="${colAccent}" stroke-opacity="0.35" stroke-width="1">
            <animate attributeName="stroke-opacity" values="0.28;0.75;0.28" dur="${(3 + idx * 0.4).toFixed(1)}s" repeatCount="indefinite" />
          </rect>
          <rect x="${(x + 12).toFixed(1)}" y="${y + 1}" width="${Math.max(24, tileW - 24).toFixed(1)}" height="3" rx="1.5" fill="${colAccent}" />
          <text x="${(x + 14).toFixed(1)}" y="${y + 22}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(10, doc.typography)}" font-weight="700" letter-spacing="0.08em">${escapeXml(r.short)}</text>
          <text x="${(x + 14).toFixed(1)}" y="${y + (tileRows === 1 ? 66 : 50)}" fill="${palette.text}" font-family="${fonts.display}" font-size="${valSize}" font-weight="800"${sp}>${escapeXml(r.val)}</text>
          <circle cx="${(x + tileW - 14).toFixed(1)}" cy="${y + 20}" r="3.5" fill="${colAccent}">
            <animate attributeName="opacity" values="0.35;1;0.35" dur="${(2.2 + idx * 0.35).toFixed(1)}s" repeatCount="indefinite" />
          </circle>
        </g>`;
    }).join('');

    const tileTitle = compactPhraseNoEllipsis(title, 36);
    const tileTitleSize = fitInlineFontSize(tileTitle, Math.max(120, width - 134), scaledFont(16, doc.typography), 11, 0.58);
    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${tileTitleSize}" font-weight="800"${sp}>${escapeXml(tileTitle)}</text>
      <rect x="${width - 96}" y="16" width="72" height="24" rx="12" fill="${palette.primary}" fill-opacity="0.16" stroke="${palette.primary}" stroke-opacity="0.5" />
      <text x="${width - 60}" y="32" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">RANK ${escapeXml(grade)}</text>
      ${tiles}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: cardH,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${title} breathing tiles`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `${title} — Rank ${grade}`,
    };
  }

  if (variant === 'rpg-bars') {
    const padX = 24;
    const rpgH = Math.max(height, 224);
    const barW = Math.max(80, width - padX * 2 - 180);
    const levelNum = Math.max(1, Math.round(fillRatio * 99));
    const statLabels = ['CONTRIBS', 'COMMITS', 'PR / ISS', 'REPOS', 'STARS'];

    const barsSvg = rows.map((r, i) => {
      const y = 68 + i * 30;
      const fillW = Math.max(14, Math.round(barW * Math.max(0.14, r.ratio)));
      const barCol = i % 2 === 0 ? palette.primary : palette.accent;
      return `
        <text x="${padX}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(10.5, doc.typography)}" font-weight="700" letter-spacing="0.06em">${statLabels[i]}</text>
        <rect x="${padX + 94}" y="${y - 10}" width="${barW}" height="12" rx="3" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1" />
        <rect x="${padX + 94}" y="${y - 10}" width="${fillW}" height="12" rx="3" fill="${barCol}" fill-opacity="0.88">
          <animate attributeName="width" from="8" to="${fillW}" dur="0.9s" fill="freeze" />
        </rect>
        <text x="${width - padX}" y="${y}" text-anchor="end" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(r.val, 72, scaledFont(12, doc.typography), 9.5, 0.62)}" font-weight="800"${sp}>${escapeXml(r.val)}</text>
      `;
    }).join('');

    const rpgTitle = compactPhraseNoEllipsis(title, 26);
    const rpgTitleSize = fitInlineFontSize(rpgTitle, Math.max(110, width - 224), scaledFont(15, doc.typography), 10.5, 0.58);
    const body = `
      <rect x="18" y="16" width="54" height="24" rx="6" fill="${palette.accent}" fill-opacity="0.2" stroke="${palette.accent}" />
      <text x="45" y="32" text-anchor="middle" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">LV.${levelNum}</text>
      <text data-display-text="true" x="84" y="33" fill="${palette.text}" font-family="${fonts.display}" font-size="${rpgTitleSize}" font-weight="800"${sp}>${escapeXml(rpgTitle)}</text>
      <text x="${width - 24}" y="33" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(11.5, doc.typography)}" font-weight="800">RANK ${escapeXml(grade)}</text>
      <line x1="24" y1="48" x2="${width - 24}" y2="48" stroke="${palette.border}" />
      ${barsSvg}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: rpgH,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${title} RPG attribute bars`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `${title} — LV.${levelNum} (${grade})`,
    };
  }

  if (variant === 'signal-bars') {
    const padX = 24;
    const slotW = (width - padX * 2) / rows.length;
    const baseLine = height - 42;
    const maxH = height - 106;

    const eqCols = rows.map((r, i) => {
      const cx = padX + i * slotW + slotW / 2;
      const colW = Math.min(48, slotW - 18);
      const barH = Math.max(18, Math.round(maxH * Math.max(0.18, r.ratio)));
      const yTop = baseLine - barH;
      return `
        <rect x="${(cx - colW / 2).toFixed(1)}" y="${baseLine - maxH}" width="${colW}" height="${maxH}" rx="6" fill="${palette.canvasBg}" opacity="0.6" />
        <rect x="${(cx - colW / 2).toFixed(1)}" y="${yTop}" width="${colW}" height="${barH}" rx="6" fill="url(#${uid}-sig-${i})">
          <animate attributeName="height" values="${Math.max(12, barH - 8)};${barH};${Math.max(12, barH - 8)}" dur="${(2.1 + i * 0.35).toFixed(1)}s" repeatCount="indefinite" />
          <animate attributeName="y" values="${yTop + 8};${yTop};${yTop + 8}" dur="${(2.1 + i * 0.35).toFixed(1)}s" repeatCount="indefinite" />
        </rect>
        <text x="${cx.toFixed(1)}" y="${yTop - 8}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(r.val, Math.max(42, slotW - 8), scaledFont(11, doc.typography), 9.5, 0.62)}" font-weight="800">${escapeXml(r.val)}</text>
        <text x="${cx.toFixed(1)}" y="${height - 18}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(9.5, doc.typography)}" font-weight="700" letter-spacing="0.06em">${escapeXml(r.short)}</text>
      `;
    }).join('');

    const extraDefs = rows.map((_, i) => {
      const c = i % 2 === 0 ? palette.primary : palette.accent;
      return `<linearGradient id="${uid}-sig-${i}" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="${c}" stop-opacity="0.35" /><stop offset="100%" stop-color="${c}" stop-opacity="1" /></linearGradient>`;
    }).join('');

    const eqTitle = compactPhraseNoEllipsis(title, 30);
    const eqTitleSize = fitInlineFontSize(eqTitle, Math.max(120, width - 160), scaledFont(15, doc.typography), 10.5, 0.58);
    const body = `
      <text data-display-text="true" x="24" y="30" fill="${palette.text}" font-family="${fonts.display}" font-size="${eqTitleSize}" font-weight="800"${sp}>${escapeXml(eqTitle)}</text>
      <text x="${width - 24}" y="30" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(11, doc.typography)}" font-weight="800">TELEMETRY · ${escapeXml(grade)}</text>
      ${eqCols}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${title} telemetry signal bars`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs,
        body,
      }),
      altText: `${title} telemetry`,
    };
  }

  if (variant === 'newspaper-columns') {
    const padX = 24;
    const colW = (width - padX * 2) / 3;
    const topItems = [
      { k: 'CONTRIBUTIONS', v: formatNumber(totalContribs) },
      { k: 'COMMITS (1Y)', v: formatNumber(totalCommits) },
      { k: 'GRADE INDEX', v: grade },
    ];
    const bottomItems = [
      { k: 'PULL REQUESTS', v: String(totalPRs) },
      { k: 'REPOSITORIES', v: formatNumber(profile.publicRepos) },
      { k: 'STARS EARNED', v: formatNumber(profile.totalStars) },
    ];

    const renderRow = (items: Array<{ k: string; v: string }>, y: number) => items.map((it, idx) => {
      const x = padX + idx * colW;
      const divider = idx > 0 ? `<line x1="${x.toFixed(1)}" y1="${y - 12}" x2="${x.toFixed(1)}" y2="${y + 38}" stroke="${palette.border}" />` : '';
      return `${divider}
        <text x="${(x + 10).toFixed(1)}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(9.5, doc.typography)}" font-weight="700" letter-spacing="0.08em">${it.k}</text>
        <text x="${(x + 10).toFixed(1)}" y="${y + 28}" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(22, doc.typography)}" font-weight="800"${sp}>${escapeXml(it.v)}</text>
      `;
    }).join('');

    const newsTitle = compactPhraseNoEllipsis(title, 34).toUpperCase();
    const newsTitleSize = fitInlineFontSize(newsTitle, Math.max(120, width - 150), scaledFont(15, doc.typography), 10.5, 0.62);
    const body = `
      <text data-display-text="true" x="24" y="30" fill="${palette.text}" font-family="${fonts.display}" font-size="${newsTitleSize}" font-weight="800" letter-spacing="0.04em">${escapeXml(newsTitle)}</text>
      <text x="${width - 24}" y="30" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(10, doc.typography)}" font-weight="700">EDITION NO. ${profile.publicRepos}</text>
      <line x1="24" y1="42" x2="${width - 24}" y2="42" stroke="${palette.text}" stroke-opacity="0.35" stroke-width="1.5" />
      ${renderRow(topItems, 68)}
      <line x1="24" y1="122" x2="${width - 24}" y2="122" stroke="${palette.border}" />
      ${renderRow(bottomItems, 146)}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${title} editorial columns`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `${title} — Editorial Metrics`,
    };
  }

  return null;
}

export function renderStreakVariant(input: StreakVariantContext): WidgetRenderOutput | null {
  const { ctx, variant, height, totalContribs, currentStreak, longestStreak, formatNumber } = input;
  const { width, palette, doc, uid, surfaceMode } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const sp = buildTextSpacingAttrs(doc.typography);

  if (variant === 'flame-ledger') {
    const isNarrow = width < 440;
    const padX = isNarrow ? 16 : 24;
    const cols = 3;
    const gap = isNarrow ? 8 : 12;
    const cardW = (width - padX * 2 - gap * (cols - 1)) / cols;
    const cards = [
      { label: isNarrow ? 'TOTAL' : 'TOTAL OUTPUT', val: formatNumber(totalContribs), sub: isNarrow ? '12m total' : '12-month ledger', col: palette.primary },
      { label: isNarrow ? 'ACTIVE' : 'ACTIVE STREAK', val: `${currentStreak}d`, sub: currentStreak > 0 ? (isNarrow ? 'Lit' : 'Flame lit') : (isNarrow ? 'Ready' : 'Ready today'), col: palette.accent },
      { label: isNarrow ? 'PEAK' : 'ALL-TIME PEAK', val: `${longestStreak}d`, sub: isNarrow ? 'Best' : 'Personal best', col: '#F59E0B' },
    ];
    const blocks = cards.map((c, idx) => {
      const x = padX + idx * (cardW + gap);
      const textX = isNarrow ? x + 10 : x + 28;
      const barMarkup = isNarrow
        ? `<rect x="${(x + 10).toFixed(1)}" y="57" width="${Math.max(18, cardW - 20).toFixed(1)}" height="3" rx="1.5" fill="${c.col}"><animate attributeName="opacity" values="0.5;1;0.5" dur="${(1.8 + idx * 0.4).toFixed(1)}s" repeatCount="indefinite" /></rect>`
        : `<rect x="${(x + 12).toFixed(1)}" y="68" width="8" height="28" rx="4" fill="${c.col}"><animate attributeName="opacity" values="0.5;1;0.5" dur="${(1.8 + idx * 0.4).toFixed(1)}s" repeatCount="indefinite" /></rect>`;
      return `
        <rect x="${x.toFixed(1)}" y="56" width="${cardW.toFixed(1)}" height="${height - 80}" rx="12" fill="${palette.canvasBg}" stroke="${c.col}" stroke-opacity="0.4" />
        ${barMarkup}
        <text x="${textX.toFixed(1)}" y="80" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(isNarrow ? 9 : 9.5, doc.typography)}" font-weight="700" letter-spacing="0.06em">${c.label}</text>
        <text x="${textX.toFixed(1)}" y="114" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(isNarrow ? 20 : 24, doc.typography)}" font-weight="800"${sp}>${escapeXml(c.val)}</text>
        <text x="${textX.toFixed(1)}" y="${height - 38}" fill="${c.col}" font-family="${fonts.body}" font-size="${scaledFont(isNarrow ? 10 : 11, doc.typography)}" font-weight="600">${escapeXml(c.sub)}</text>
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="${padX}" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(isNarrow ? 14 : 15, doc.typography)}" font-weight="800"${sp}>${isNarrow ? 'Streak Ledger' : 'Commit Cadence &amp; Streak Ledger'}</text>
      <text x="${width - padX}" y="34" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${scaledFont(10.5, doc.typography)}" font-weight="700">${isNarrow ? 'STREAK' : 'CONSISTENCY'}</text>
      ${blocks}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Commit streak flame ledger',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Streak: ${currentStreak}d active, ${longestStreak}d best`,
    };
  }

  if (variant === 'odometer-dial') {
    const colW = width / 3;
    const cy = Math.round(height / 2 + 10);
    const r = Math.min(46, Math.round(height / 2 - 44));
    const dials = [
      { label: 'TOTAL', val: formatNumber(totalContribs), ratio: Math.min(1, totalContribs / 1000), col: palette.primary },
      { label: 'CURRENT', val: `${currentStreak}d`, ratio: Math.min(1, currentStreak / 30), col: palette.accent },
      { label: 'LONGEST', val: `${longestStreak}d`, ratio: Math.min(1, longestStreak / 60), col: '#10B981' },
    ];
    const arcCirc = 2 * Math.PI * r;
    const dialSvg = dials.map((d, i) => {
      const cx = Math.round(colW * i + colW / 2);
      const visibleArc = arcCirc * 0.72 * Math.max(0.12, d.ratio);
      const trackArc = arcCirc * 0.72;
      return `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette.canvasBg}" stroke-width="8" stroke-dasharray="${trackArc.toFixed(1)} ${arcCirc.toFixed(1)}" stroke-linecap="round" transform="rotate(140 ${cx} ${cy})" />
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.col}" stroke-width="8" stroke-dasharray="${visibleArc.toFixed(1)} ${arcCirc.toFixed(1)}" stroke-linecap="round" transform="rotate(140 ${cx} ${cy})">
          <animate attributeName="stroke-dasharray" from="0 ${arcCirc.toFixed(1)}" to="${visibleArc.toFixed(1)} ${arcCirc.toFixed(1)}" dur="1s" fill="freeze" />
        </circle>
        <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(19, doc.typography)}" font-weight="800">${escapeXml(d.val)}</text>
        <text x="${cx}" y="${cy + r + 18}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(10, doc.typography)}" font-weight="700" letter-spacing="0.08em">${d.label}</text>
      `;
    }).join('');

    const body = `
      <text data-display-text="true" x="24" y="30" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="800">Velocity Odometer</text>
      <text x="${width - 24}" y="30" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${scaledFont(10.5, doc.typography)}" font-weight="700">365-DAY GAUGE</text>
      ${dialSvg}
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Streak odometer dials',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Velocity odometer: ${currentStreak}d current`,
    };
  }

  if (variant === 'battery-cells') {
    const padX = 24;
    const segments = 14;
    const segGap = 6;
    const segW = (width - padX * 2 - segGap * (segments - 1)) / segments;
    const litCount = Math.max(2, Math.min(segments, Math.round((currentStreak / Math.max(7, longestStreak)) * segments)));
    const cells = Array.from({ length: segments }).map((_, idx) => {
      const x = padX + idx * (segW + segGap);
      const isLit = idx < litCount;
      const col = idx < 5 ? palette.primary : idx < 10 ? palette.accent : '#10B981';
      return `<rect x="${x.toFixed(1)}" y="74" width="${segW.toFixed(1)}" height="44" rx="5" fill="${isLit ? col : palette.canvasBg}" fill-opacity="${isLit ? '0.92' : '0.75'}" stroke="${isLit ? col : palette.border}">
        ${isLit ? `<animate attributeName="fill-opacity" values="0.65;1;0.65" dur="${(1.8 + idx * 0.12).toFixed(2)}s" repeatCount="indefinite" />` : ''}
      </rect>`;
    }).join('');

    const batteryTitle = ctx.widget.title?.trim() || 'Contribution Streak';
    const body = `
      <text data-display-text="true" x="24" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="800"${sp}>${escapeXml(batteryTitle)}</text>
      <text x="${width - 24}" y="34" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${scaledFont(12, doc.typography)}" font-weight="800">${currentStreak}D ACTIVE</text>
      ${cells}
      <text x="24" y="${height - 26}" fill="${palette.text}" font-family="${fonts.body}" font-size="${scaledFont(13, doc.typography)}" font-weight="700">Total: ${escapeXml(formatNumber(totalContribs))}</text>
      <text x="${width / 2}" y="${height - 26}" text-anchor="middle" fill="${palette.accent}" font-family="${fonts.body}" font-size="${scaledFont(13, doc.typography)}" font-weight="700">Current: ${currentStreak} days</text>
      <text x="${width - 24}" y="${height - 26}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.body}" font-size="${scaledFont(13, doc.typography)}" font-weight="700">Best: ${longestStreak} days</text>
    `;
    return {
      kind: 'svg',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Streak battery cells',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
      altText: `Streak charge: ${currentStreak}d active / ${longestStreak}d best`,
    };
  }

  return null;
}
