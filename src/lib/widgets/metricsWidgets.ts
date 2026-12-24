import type { ProfileData } from '../types';
import type { LanguageBreakdownItem } from '../layoutTypes';
import { dedupeSkills } from '../skillBadges';
import {
  buildTextSpacingAttrs,
  compactPhraseNoEllipsis,
  escapeXml,
  fitInlineFontSize,
  formatTechTileLabel,
  getFontStack,
  scaledFont,
  wrapAnimatedSvgCard,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';
import { renderStatsVariant, renderStreakVariant } from './metricsVariantsA';
import {
  renderContribGraphVariant,
  renderContribHeatmapVariant,
  renderLangRadarVariant,
  renderTopLangsVariant,
} from './metricsVariantsB';

interface ResolvedLanguageMetric {
  name: string;
  percent: number;
  bytes?: number;
  color: string;
}

const FALLBACK_LANG_COLORS = [
  '#6366F1',
  '#10B981',
  '#38BDF8',
  '#F59E0B',
  '#EC4899',
  '#A855F7',
  '#EF4444',
  '#14B8A6',
];

function formatCompactBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}k`;
  return num.toLocaleString('en-US');
}

export interface ResolvedLanguageResult {
  items: ResolvedLanguageMetric[];
  source: 'bytes' | 'repos' | 'skills';
  sourceLabel: string;
}

export interface ResolvedContributionMetrics {
  totalContributions: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  currentStreak: number;
  longestStreak: number;
  hasData: boolean;
}

function computeStreaksFromLevels(levels: number[]): { current: number; longest: number } {
  let longest = 0;
  let running = 0;
  for (const lvl of levels) {
    if (lvl > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }
  let current = 0;
  for (let i = levels.length - 1; i >= 0; i -= 1) {
    if (levels[i] > 0) current += 1;
    else break;
  }
  return { current, longest };
}

/**
 * Resolves internally consistent contribution and streak metrics.
 * Never fabricates contribution counts from repo totals, and ensures
 * Total > 0 never reports a contradictory Longest Streak of 0.
 */
export function resolveContributionMetrics(profile: ProfileData): ResolvedContributionMetrics {
  const contrib = profile.contributions;
  if (!contrib) {
    return {
      totalContributions: 0,
      totalCommits: 0,
      totalPRs: 0,
      totalIssues: 0,
      currentStreak: 0,
      longestStreak: 0,
      hasData: false,
    };
  }

  const totalContributions = Math.max(0, Math.round(contrib.totalContributions || 0));
  const totalCommits = Math.max(0, Math.round(contrib.totalCommits || 0));
  const totalPRs = Math.max(0, Math.round(contrib.totalPRs || 0));
  const totalIssues = Math.max(0, Math.round(contrib.totalIssues || 0));

  let currentStreak = Math.max(0, Math.round(contrib.currentStreak || 0));
  let longestStreak = Math.max(0, Math.round(contrib.longestStreak || 0));

  if (totalContributions > 0 && longestStreak === 0) {
    const heatLevels = (contrib.heatmapWeeks ?? []).flat().map((v) => (Number(v) > 0 ? 1 : 0));
    const recentLevels = (contrib.recentDays ?? []).map((d) => (Number(d.count) > 0 ? 1 : 0));

    if (heatLevels.length > 0) {
      const fromHeat = computeStreaksFromLevels(heatLevels);
      longestStreak = Math.max(longestStreak, fromHeat.longest);
      if (currentStreak === 0) currentStreak = fromHeat.current;
    }
    if (recentLevels.length > 0) {
      const fromRecent = computeStreaksFromLevels(recentLevels);
      longestStreak = Math.max(longestStreak, fromRecent.longest);
      if (currentStreak === 0) currentStreak = fromRecent.current;
    }
    // If calendar grids were unavailable or empty, still enforce physical consistency
    longestStreak = Math.max(1, currentStreak, longestStreak);
  }

  if (currentStreak > longestStreak) {
    longestStreak = currentStreak;
  }

  return {
    totalContributions,
    totalCommits,
    totalPRs,
    totalIssues,
    currentStreak,
    longestStreak,
    hasData: true,
  };
}

function resolveWeightedLanguages(
  profile: ProfileData,
  primaryColor: string,
  accentColor: string
): ResolvedLanguageResult {
  const paletteCycle = [primaryColor, accentColor, ...FALLBACK_LANG_COLORS];

  const breakdown: LanguageBreakdownItem[] = Array.isArray(profile.languageBreakdown)
    ? profile.languageBreakdown.filter((item) => item && item.name.trim())
    : [];
  if (breakdown.length > 0) {
    const top = breakdown.slice(0, 6);
    const totalBytes = top.reduce((sum, item) => sum + Math.max(0, Number(item.bytes) || 0), 0);
    if (totalBytes > 0) {
      return {
        source: 'bytes',
        sourceLabel: 'BY CODE BYTES',
        items: top.map((item, idx) => {
          const bytes = Math.max(0, Number(item.bytes) || 0);
          const percent = Math.round((bytes / totalBytes) * 1000) / 10;
          return {
            name: item.name,
            percent,
            bytes,
            color: item.color || paletteCycle[idx % paletteCycle.length],
          };
        }),
      };
    }
    return {
      source: 'repos',
      sourceLabel: 'BY REPOS',
      items: top.map((item, idx) => ({
        name: item.name,
        percent: item.percent,
        bytes: item.bytes,
        color: item.color || paletteCycle[idx % paletteCycle.length],
      })),
    };
  }

  if (Array.isArray(profile.languageStats) && profile.languageStats.length > 0) {
    const top = profile.languageStats.filter((item) => item && item.name.trim()).slice(0, 6);
    const totalBytes = top.reduce((sum, item) => sum + Math.max(0, Number(item.bytes) || 0), 0);
    if (totalBytes > 0) {
      return {
        source: 'bytes',
        sourceLabel: 'BY CODE BYTES',
        items: top.map((item, idx) => {
          const bytes = Math.max(0, Number(item.bytes) || 0);
          return {
            name: item.name,
            percent: Math.round((bytes / totalBytes) * 1000) / 10,
            bytes,
            color: item.color || paletteCycle[idx % paletteCycle.length],
          };
        }),
      };
    }
    return {
      source: 'repos',
      sourceLabel: 'BY REPOS',
      items: top.map((item, idx) => ({
        name: item.name,
        percent: item.percent,
        bytes: item.bytes,
        color: item.color || paletteCycle[idx % paletteCycle.length],
      })),
    };
  }

  // Fallback only to the user's own listed skills (never dummy languages or misleading byte labels)
  const ownSkills = profile.skills.map((s) => s.trim()).filter(Boolean).slice(0, 5);
  if (ownSkills.length === 0) {
    return { items: [], source: 'skills', sourceLabel: 'BY LISTED STACK' };
  }
  const equalPct = Math.round((100 / ownSkills.length) * 10) / 10;
  return {
    source: 'skills',
    sourceLabel: 'BY LISTED STACK',
    items: ownSkills.map((name, idx) => ({
      name,
      percent: equalPct,
      color: paletteCycle[idx % paletteCycle.length],
    })),
  };
}

function computeDeveloperRank(profile: ProfileData): { grade: string; fillRatio: number } {
  const contrib = profile.contributions;
  const score =
    (contrib?.totalContributions ?? 0) * 1.2 +
    (contrib?.totalPRs ?? 0) * 10 +
    profile.totalStars * 8 +
    profile.publicRepos * 4 +
    profile.followers * 3;

  if (score >= 1200) return { grade: 'S', fillRatio: 0.94 };
  if (score >= 550) return { grade: 'A+', fillRatio: 0.86 };
  if (score >= 220) return { grade: 'A', fillRatio: 0.78 };
  if (score >= 80) return { grade: 'B+', fillRatio: 0.68 };
  return { grade: 'B', fillRatio: 0.56 };
}

/* ============================================================================
   1. GITHUB STATS CARD WIDGET (REAL GRAPHQL COMMITS / PRS / STARS / RANK)
   ============================================================================ */

export function renderStatsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const contrib = profile.contributions;
  const rawName = profile.name.trim() || profile.username.trim() || 'Developer';
  const maxHeadingChars = width >= 480 ? 28 : 18;
  const heading =
    widget.title?.trim() ||
    (rawName.length <= maxHeadingChars ? `${rawName}'s GitHub Stats` : 'GitHub Stats');
  const rank = computeDeveloperRank(profile);
  const metrics = resolveContributionMetrics(profile);
  const customStats = renderStatsVariant({
    ctx,
    variant: widget.variant || 'ring-grade',
    height: 202,
    title: heading,
    totalCommits: metrics.totalCommits,
    totalContribs: metrics.totalContributions,
    totalPRs: metrics.totalPRs,
    totalIssues: metrics.totalIssues,
    grade: rank.grade,
    fillRatio: rank.fillRatio,
    formatNumber: formatCompactNumber,
  });
  if (customStats) return customStats;

  /* --- Variant: kpi-strip (4 horizontal tiles on wider slots) --- */
  if (widget.variant === 'kpi-strip' && width >= 500) {
    const height = 114;
    const padX = 16;
    const gap = 12;
    const tileW = Math.floor((width - padX * 2 - gap * 3) / 4);
    const isTightTile = tileW < 125;
    const items = contrib
      ? [
          {
            val: formatCompactNumber(contrib.totalContributions),
            lbl: isTightTile ? 'Contribs (1y)' : 'Contributions (1y)',
            color: palette.primary,
          },
          {
            val: formatCompactNumber(contrib.totalCommits),
            lbl: isTightTile ? 'Commits' : 'Total Commits',
            color: palette.accent,
          },
          {
            val: formatCompactNumber(profile.publicRepos),
            lbl: isTightTile ? 'Repos' : 'Repositories',
            color: palette.primary,
          },
          {
            val: `${contrib.currentStreak}d`,
            lbl: isTightTile ? 'Streak' : 'Active Streak',
            color: palette.accent,
          },
        ]
      : [
          { val: formatCompactNumber(profile.publicRepos), lbl: 'Public Repos', color: palette.primary },
          { val: formatCompactNumber(dedupeSkills(profile.skills).length), lbl: 'Core Skills', color: palette.accent },
          { val: formatCompactNumber(profile.totalStars), lbl: 'Stars Earned', color: palette.primary },
          { val: formatCompactNumber(profile.followers), lbl: 'Followers', color: palette.accent },
        ];

    const tileRx = Math.max(4, Math.min(14, (doc.typography.cardRadius ?? 12) - 2));
    const kpiValSize = scaledFont(isTightTile ? 20 : 23, doc.typography);
    const kpiLblSize = isTightTile ? 10.5 : 11.5;
    const tiles = items
      .map((item, idx) => {
        const x = padX + idx * (tileW + gap);
        return `
    <rect x="${x}" y="16" width="${tileW}" height="82" rx="${tileRx}" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
    <text data-display-text="true" x="${x + Math.round(tileW / 2)}" y="56" text-anchor="middle" fill="${item.color}" font-family="${fonts.mono}" font-size="${kpiValSize}" font-weight="800">${escapeXml(item.val)}</text>
    <text x="${x + Math.round(tileW / 2)}" y="80" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="${kpiLblSize}">${escapeXml(item.lbl)}</text>`;
      })
      .join('');

    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body: tiles,
      }),
    };
  }

  /* --- Default Variant: telemetry-card (responsive for 850 / 510 / 415 / 330) --- */
  const isCompact = width < 460;
  const isNarrow = width < 380;
  const padX = isNarrow ? 14 : isCompact ? 18 : 26;
  const ringR = isNarrow ? 26 : isCompact ? 30 : 40;
  const ringCx = width - (isNarrow ? 44 : isCompact ? 52 : 76);
  const ringCy = 118;
  const valueX = ringCx - ringR - (isNarrow ? 12 : isCompact ? 14 : 30);

  const rows: Array<[string, string]> = contrib
    ? isNarrow
      ? [
          ['Contribs (1y):', formatCompactNumber(metrics.totalContributions)],
          ['Commits (1y):', formatCompactNumber(metrics.totalCommits)],
          ['PRs & Issues:', `${metrics.totalPRs}P · ${metrics.totalIssues}I`],
          ['Public Repos:', formatCompactNumber(profile.publicRepos)],
          ['Stars:', formatCompactNumber(profile.totalStars)],
          ['Followers:', formatCompactNumber(profile.followers)],
        ]
      : isCompact
        ? [
            ['Contributions (1y):', formatCompactNumber(metrics.totalContributions)],
            ['Commits (1y):', formatCompactNumber(metrics.totalCommits)],
            ['PRs & Issues:', `${metrics.totalPRs} PRs · ${metrics.totalIssues} Issues`],
            ['Public Repos:', formatCompactNumber(profile.publicRepos)],
            ['Stars & Followers:', `${profile.totalStars} stars · ${profile.followers} flw`],
          ]
        : [
            ['Total Contributions (1y):', formatCompactNumber(metrics.totalContributions)],
            ['Commits (Past Year):', formatCompactNumber(metrics.totalCommits)],
            ['Pull Requests & Issues:', `${metrics.totalPRs} PRs · ${metrics.totalIssues} Issues`],
            ['Public Repositories:', formatCompactNumber(profile.publicRepos)],
            ['Stars & Followers:', `Stars ${profile.totalStars} · Followers ${profile.followers}`],
          ]
    : [
        ['Public Repositories:', formatCompactNumber(profile.publicRepos)],
        ['Total Stars Earned:', formatCompactNumber(profile.totalStars)],
        ['GitHub Followers:', formatCompactNumber(profile.followers)],
        ['Featured Projects:', String(profile.projects.length)],
        ['Core Tech Stack:', `${dedupeSkills(profile.skills).length} skills`],
      ];
  const height = rows.length > 5 ? 222 : 202;

  const { grade, fillRatio } = computeDeveloperRank(profile);
  const circumference = Math.round(2 * Math.PI * ringR);
  const targetOffset = Math.round(circumference * (1 - fillRatio));
  const ringCss = doc.animation.enabled
    ? `@keyframes ${uid}-ring { from { stroke-dashoffset: ${circumference}; } to { stroke-dashoffset: ${targetOffset}; } } .${uid}-arc { animation: ${uid}-ring 1.3s ease-out forwards; }`
    : '';

  const rowFont = scaledFont(isNarrow ? 10.5 : isCompact ? 11.5 : 13, doc.typography);
  const rowsSvg = rows
    .map(([label, val], idx) => {
      const y = 76 + idx * 24;
      const labelFont = fitInlineFontSize(label, Math.max(84, valueX - padX - 88), rowFont, 9, 0.52);
      const valFont = fitInlineFontSize(val, Math.max(72, valueX - padX - 110), rowFont, 9, 0.56);
      return `
  <circle cx="${padX + 4}" cy="${y - 4}" r="2.5" fill="${idx % 2 === 0 ? palette.primary : palette.accent}"/>
  <text x="${padX + 14}" y="${y}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${labelFont}" font-weight="600">${escapeXml(label)}</text>
  <text x="${valueX}" y="${y}" text-anchor="end" fill="${palette.text}" font-family="${fonts.mono}" font-size="${valFont}" font-weight="700">${escapeXml(val)}</text>`;
    })
    .join('');

  const body = `
  <text data-display-text="true" x="${padX}" y="38" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(isCompact ? 14.5 : 16.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(heading)}</text>
  <line x1="${padX}" y1="50" x2="${width - padX}" y2="50" stroke="${palette.border}"/>
  ${rowsSvg}
  <circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="${palette.border}" stroke-width="5.5"/>
  <circle class="${uid}-arc" cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="url(#${uid}-grad)" stroke-width="5.5" stroke-dasharray="${circumference}" stroke-dashoffset="${targetOffset}" stroke-linecap="round" transform="rotate(-90 ${ringCx} ${ringCy})"/>
  <text data-display-text="true" x="${ringCx}" y="${ringCy + (isCompact ? 7 : 9)}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(isCompact ? 20 : 24, doc.typography)}" font-weight="800">${grade}</text>
  <text x="${ringCx}" y="${ringCy + ringR + 18}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="9.5">RANK</text>`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraStyles: ringCss,
      body,
    }),
  };
}

/* ============================================================================
   2. STREAK COUNTER WIDGET (REAL GRAPHQL TOTAL / CURRENT / LONGEST STREAK)
   ============================================================================ */

export function renderStreakWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const contrib = profile.contributions;
  const metrics = resolveContributionMetrics(profile);
  const heading = widget.title?.trim() || 'Contribution Streak';
  const height = 202;

  const customStreak = renderStreakVariant({
    ctx,
    variant: widget.variant || 'ring-triple',
    height,
    totalContribs: metrics.totalContributions,
    currentStreak: metrics.currentStreak,
    longestStreak: metrics.longestStreak,
    formatNumber: formatCompactNumber,
  });
  if (customStreak) return customStreak;
  const isNarrow = width < 380;
  const colW = width / 3;
  const cx1 = Math.round(colW * 0.5);
  const cx2 = Math.round(colW * 1.5);
  const cx3 = Math.round(colW * 2.5);
  const div1 = Math.round(colW);
  const div2 = Math.round(colW * 2);

  const ringR = isNarrow ? 25 : width >= 500 ? 36 : 31;
  const bigNumSize = scaledFont(isNarrow ? 22 : width >= 500 ? 30 : 26, doc.typography);
  const centerNumSize = scaledFont(isNarrow ? 19 : width >= 500 ? 25 : 22, doc.typography);
  const lblSize = scaledFont(isNarrow ? 10.5 : 12, doc.typography);
  const subSize = isNarrow ? 9.5 : 10.5;

  const leftVal = contrib
    ? formatCompactNumber(metrics.totalContributions)
    : formatCompactNumber(profile.publicRepos);
  const leftLabel = contrib ? 'Total Contribs' : 'Public Repos';
  const leftSub = contrib ? 'Past 12 Months' : 'Active Portfolio';

  const midVal = contrib ? String(metrics.currentStreak) : String(dedupeSkills(profile.skills).length);
  const midLabel = contrib ? 'Current Streak' : 'Core Skills';
  const midSub = contrib ? (metrics.currentStreak === 1 ? '1 active day' : `${metrics.currentStreak} days`) : 'Tracked Stack';

  const rightVal = contrib
    ? String(metrics.longestStreak)
    : formatCompactNumber(profile.totalStars);
  const rightLabel = contrib ? 'Longest Streak' : 'Total Stars';
  const rightSub = contrib ? '1-Year Best' : 'Earned Stars';

  const glowCss = doc.animation.enabled
    ? `@keyframes ${uid}-flame { 0%,100% { stroke-opacity: 0.72; } 50% { stroke-opacity: 1; } } .${uid}-streak-ring { animation: ${uid}-flame 2.8s ease-in-out infinite; }`
    : '';

  const body = `
  <line x1="${div1}" y1="30" x2="${div1}" y2="${height - 30}" stroke="${palette.border}" stroke-width="1"/>
  <line x1="${div2}" y1="30" x2="${div2}" y2="${height - 30}" stroke="${palette.border}" stroke-width="1"/>

  <text data-display-text="true" x="${cx1}" y="94" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${bigNumSize}" font-weight="800">${escapeXml(leftVal)}</text>
  <text x="${cx1}" y="128" text-anchor="middle" fill="${palette.text}" font-family="${fonts.body}" font-size="${lblSize}" font-weight="600">${escapeXml(leftLabel)}</text>
  <text x="${cx1}" y="148" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${subSize}">${escapeXml(leftSub)}</text>

  <circle cx="${cx2}" cy="82" r="${ringR}" fill="none" stroke="${palette.border}" stroke-width="4.5"/>
  <circle class="${uid}-streak-ring" cx="${cx2}" cy="82" r="${ringR}" fill="none" stroke="url(#${uid}-grad)" stroke-width="4.5"/>
  <circle cx="${cx2}" cy="${82 - ringR}" r="4.5" fill="${palette.accent}"/>
  <text data-display-text="true" x="${cx2}" y="${82 + Math.round(centerNumSize * 0.34)}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${centerNumSize}" font-weight="800">${escapeXml(midVal)}</text>
  <text x="${cx2}" y="136" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.body}" font-size="${lblSize}" font-weight="700">${escapeXml(midLabel)}</text>
  <text x="${cx2}" y="156" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${subSize}">${escapeXml(midSub)}</text>

  <text data-display-text="true" x="${cx3}" y="94" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${bigNumSize}" font-weight="800">${escapeXml(rightVal)}</text>
  <text x="${cx3}" y="128" text-anchor="middle" fill="${palette.text}" font-family="${fonts.body}" font-size="${lblSize}" font-weight="600">${escapeXml(rightLabel)}</text>
  <text x="${cx3}" y="148" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${subSize}">${escapeXml(rightSub)}</text>`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraStyles: glowCss,
      body,
    }),
  };
}

/* ============================================================================
   3. CONTRIBUTION ACTIVITY LINE GRAPH (REAL 30-DAY DAILY COMMIT CURVE)
   ============================================================================ */

export function renderContribGraphWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const rawName = profile.name.trim() || profile.username.trim() || 'Developer';
  const heading =
    widget.title?.trim() ||
    (rawName.length <= (width >= 500 ? 24 : 14)
      ? `${rawName}'s 30-Day Contribution Graph`
      : '30-Day Contribution Graph');
  const recent = profile.contributions?.recentDays ?? [];

  const height = 220;
  const padL = width >= 480 ? 48 : 34;
  const padR = 24;
  const topY = 66;
  const baseY = 170;
  const plotW = Math.max(120, width - padL - padR);
  const plotH = baseY - topY;

  if (recent.length >= 2) {
    const series = recent.map((d) => d.count);
    const maxVal = Math.max(1, ...series);
    const totalRecent = series.reduce((a, b) => a + b, 0);
    const customGraph = renderContribGraphVariant({
      ctx,
      variant: widget.variant || 'smooth-wave',
      height,
      series,
      maxVal,
      totalRecent,
    });
    if (customGraph) return customGraph;
  }

  if (recent.length < 2) {
    const body = `
    <text data-display-text="true" x="${Math.round(width / 2)}" y="38" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <line x1="${padL}" y1="${baseY}" x2="${width - padR}" y2="${baseY}" stroke="${palette.border}" stroke-dasharray="4 4"/>
    <text x="${Math.round(width / 2)}" y="118" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12.5">No contributions recorded in the past 30 days.</text>
    <text x="${Math.round(width / 2)}" y="142" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11">${profile.publicRepos} repositories · ${profile.totalStars} stars</text>`;

    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  const maxCount = Math.max(...recent.map((d) => d.count), 1);
  const total30 = recent.reduce((sum, d) => sum + d.count, 0);
  const stepX = plotW / (recent.length - 1);

  const coords = recent.map((d, i) => ({
    x: padL + i * stepX,
    y: baseY - (d.count / maxCount) * plotH,
    count: d.count,
    date: d.date,
  }));

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${(padL + plotW).toFixed(1)} ${baseY} L ${padL} ${baseY} Z`;

  const gridLines = [0, 0.5, 1]
    .map((frac) => {
      const y = Math.round(baseY - frac * plotH);
      const tickVal = Math.round(maxCount * frac);
      return `
  <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${palette.border}" stroke-opacity="0.55" stroke-width="1"/>
  <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="9.5">${tickVal}</text>`;
    })
    .join('');

  // Show dots at peak & non-zero points (thin out on narrow widths)
  const dotStep = width >= 600 ? 1 : 2;
  const dots = coords
    .filter((_, idx) => idx % dotStep === 0 || idx === coords.length - 1)
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.count === maxCount && p.count > 0 ? 4 : 2.6}" fill="${p.count === maxCount && p.count > 0 ? palette.accent : palette.text}" stroke="${palette.cardBg}" stroke-width="1.2"/>`
    )
    .join('');

  const startLabel = recent[0]?.date?.slice(5) || '';
  const midLabel = recent[Math.floor(recent.length / 2)]?.date?.slice(5) || '';
  const endLabel = recent[recent.length - 1]?.date?.slice(5) || '';

  const extraDefs = `
  <linearGradient id="${uid}-area" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.34"/>
    <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0.02"/>
  </linearGradient>`;

  const drawCss = doc.animation.enabled
    ? `@keyframes ${uid}-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -240; } } .${uid}-flow-beam { stroke-dasharray: 56 184; animation: ${uid}-flow 3.8s linear infinite; }`
    : '';

  const graphHeading = compactPhraseNoEllipsis(heading, width >= 480 ? 44 : 28);
  const graphHeadingSize = fitInlineFontSize(
    graphHeading,
    Math.max(120, width - padL - padR - 84),
    scaledFont(width >= 480 ? 15 : 13.5, doc.typography),
    10.5,
    0.58
  );
  const body = `
  <text data-display-text="true" x="${padL}" y="36" fill="${palette.text}" font-family="${fonts.display}" font-size="${graphHeadingSize}" font-weight="700"${spacingAttrs}>${escapeXml(graphHeading)}</text>
  <text x="${width - padR}" y="36" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11" font-weight="700">${total30} in 30d</text>
  ${gridLines}
  <path d="${areaPath}" fill="url(#${uid}-area)"/>
  <path d="${linePath}" fill="none" stroke="url(#${uid}-grad)" stroke-opacity="0.88" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  ${doc.animation.enabled ? `<path class="${uid}-flow-beam" d="${linePath}" fill="none" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
  ${dots}
  ${doc.animation.enabled ? `<circle r="4.5" fill="${palette.accent}" stroke="#FFFFFF" stroke-width="1.2"><animateMotion dur="5.2s" repeatCount="indefinite" path="${linePath}"/></circle>` : ''}
  <text x="${padL}" y="192" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(startLabel)}</text>
  <text x="${Math.round(padL + plotW / 2)}" y="192" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(midLabel)}</text>
  <text x="${width - padR}" y="192" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(endLabel)}</text>`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraDefs,
      extraStyles: drawCss,
      body,
    }),
  };
}

/* ============================================================================
   4. 52-WEEK CONTRIBUTION HEATMAP TABLE (REAL GRAPHQL CALENDAR GRID)
   ============================================================================ */

export function renderContribHeatmapWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const contrib = profile.contributions;
  const heading = widget.title?.trim() || 'Contribution Calendar';
  const weeks = contrib?.heatmapWeeks ?? [];
  const height = 204;

  const emptyFill = surfaceMode === 'dark' ? '#1E242E' : '#EBEDF0';
  const levelOpacities = [0, 0.25, 0.48, 0.74, 1];

  const padX = 32;
  const gridStartY = 62;

  if (weeks.length === 0) {
    const body = `
    <text data-display-text="true" x="${padX}" y="38" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <text x="${Math.round(width / 2)}" y="114" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12.5">No contribution activity recorded in the past 52 weeks.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  const weekCount = Math.min(52, weeks.length);
  const sliced = weeks.slice(-weekCount);

  const customHeatmap = renderContribHeatmapVariant({
    ctx,
    variant: widget.variant || 'calendar-grid',
    height,
    cells: sliced,
    totalContribs: contrib?.totalContributions ?? 0,
  });
  if (customHeatmap) return customHeatmap;

  const availW = width - padX * 2;
  const pitch = Math.floor(availW / Math.max(weekCount, 1));
  const cellSize = Math.max(7, Math.min(12, pitch - 3));
  const step = cellSize + 3;
  const actualGridW = weekCount * step - 3;
  const startX = Math.round((width - actualGridW) / 2);

  const cells: string[] = [];
  for (let w = 0; w < sliced.length; w += 1) {
    const days = sliced[w];
    const x = startX + w * step;
    for (let d = 0; d < Math.min(7, days.length); d += 1) {
      const level = Math.max(0, Math.min(4, Number(days[d]) || 0));
      const y = gridStartY + d * step;
      if (level === 0) {
        cells.push(
          `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${emptyFill}"/>`
        );
      } else {
        cells.push(
          `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" fill="${palette.primary}" fill-opacity="${levelOpacities[level]}"/>`
        );
      }
    }
  }

  const legendY = gridStartY + 7 * step + 16;
  const legendRight = startX + actualGridW;
  const legendSquares = [0, 1, 2, 3, 4]
    .map((lvl, idx) => {
      const lx = legendRight - 104 + idx * 14;
      return lvl === 0
        ? `<rect x="${lx}" y="${legendY - 9}" width="10" height="10" rx="2" fill="${emptyFill}"/>`
        : `<rect x="${lx}" y="${legendY - 9}" width="10" height="10" rx="2" fill="${palette.primary}" fill-opacity="${levelOpacities[lvl]}"/>`;
    })
    .join('');

  const metrics = resolveContributionMetrics(profile);
  const totalLabel = `${formatCompactNumber(metrics.totalContributions)} contributions in the last year`;
  const streakMeta = metrics.hasData ? `Streak: ${metrics.currentStreak}d current · ${metrics.longestStreak}d best` : '';

  const body = `
  <text data-display-text="true" x="${startX}" y="36" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
  <text x="${legendRight}" y="36" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11.5" font-weight="700">${escapeXml(totalLabel)}</text>
  ${cells.join('\n  ')}
  <text x="${startX}" y="${legendY}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">${escapeXml(streakMeta)}</text>
  <text x="${legendRight - 112}" y="${legendY}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.body}" font-size="10">Less</text>
  ${legendSquares}
  <text x="${legendRight}" y="${legendY}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.body}" font-size="10">More</text>`;

  return {
    kind: 'svg',
    altText: `${heading} — ${totalLabel}`,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      body,
    }),
  };
}

/* ============================================================================
   5. LANGUAGE RADAR CHART (BYTE-WEIGHTED SPIDER POLYGON)
   ============================================================================ */

export function renderLangRadarWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const heading = widget.title?.trim() || 'Language Radar';
  const { items: langs } = resolveWeightedLanguages(profile, palette.primary, palette.accent);

  const height = 276;
  const cx = Math.round(width / 2);
  const cy = 148;
  const maxR = width >= 460 ? 74 : width >= 380 ? 64 : 52;

  if (langs.length === 0) {
    const body = `
    <text data-display-text="true" x="22" y="34" fill="${palette.primary}" font-family="${fonts.display}" font-size="15" font-weight="700">${escapeXml(heading)}</text>
    <text x="${cx}" y="${cy}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12">No language data available yet.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  const radarItems = langs.slice(0, 6);
  const customRadar = renderLangRadarVariant({
    ctx,
    variant: widget.variant || 'polygon-glow',
    height,
    langs: radarItems,
  });
  if (customRadar) return customRadar;
  const axisCount = Math.max(4, radarItems.length);
  const maxPct = Math.max(...radarItems.map((l) => l.percent), 1);

  const rings = [0.33, 0.66, 1]
    .map((scale) => {
      const pts = Array.from({ length: axisCount }, (_, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
        return `${(cx + Math.cos(angle) * maxR * scale).toFixed(1)},${(cy + Math.sin(angle) * maxR * scale).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="${palette.border}" stroke-width="1"/>`;
    })
    .join('\n  ');

  const spokes = Array.from({ length: axisCount }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
    const x2 = cx + Math.cos(angle) * maxR;
    const y2 = cy + Math.sin(angle) * maxR;
    return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${palette.border}" stroke-opacity="0.6" stroke-width="1"/>`;
  }).join('\n  ');

  const dataVertices = Array.from({ length: axisCount }, (_, i) => {
    const item = radarItems[i];
    const ratio = item ? Math.max(0.24, Math.sqrt(item.percent / maxPct)) : 0.22;
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
      color: item?.color || palette.primary,
    };
  });

  const dataPts = dataVertices.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' ');
  const vertexDots = dataVertices
    .map((v) => `<circle cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="3.2" fill="${v.color}"/>`)
    .join('');

  const labels = radarItems
    .map((item, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const lx = cx + cos * (maxR + (width < 380 ? 15 : 20));
      const ly = cy + sin * (maxR + 16) + 4;
      const anchor = Math.abs(cos) < 0.28 ? 'middle' : cos > 0 ? 'start' : 'end';
      const radarLabel = formatTechTileLabel(item.name, width < 380 ? 11 : 18);
      const radarFont = fitInlineFontSize(radarLabel, width < 380 ? 64 : 88, width < 380 ? 10.5 : 11.5, 8.8, 0.54);
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.body}" font-size="${radarFont}" font-weight="600">${escapeXml(radarLabel)}</text>`;
    })
    .join('\n  ');

  const radarCss = doc.animation.enabled
    ? `@keyframes ${uid}-rad { 0%,100% { fill-opacity: 0.2; } 50% { fill-opacity: 0.36; } } .${uid}-poly { animation: ${uid}-rad 3.8s ease-in-out infinite; }`
    : '';

  const footerNote = profile.languageBreakdown?.length
    ? 'Byte-weighted GitHub repository scale'
    : 'Repository language distribution';

  const body = `
  <text data-display-text="true" x="22" y="34" fill="${palette.primary}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
  ${rings}
  ${spokes}
  <polygon class="${uid}-poly" points="${dataPts}" fill="${palette.primary}" fill-opacity="0.24" stroke="${palette.primary}" stroke-width="2"/>
  ${vertexDots}
  ${labels}
  <text x="${cx}" y="${height - 14}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(footerNote)}</text>`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraStyles: radarCss,
      body,
    }),
  };
}

/* ============================================================================
   6. TOP LANGUAGES PROGRESS BARS (REAL BYTE-WEIGHTED BREAKDOWN)
   ============================================================================ */

export function renderTopLangsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const heading = widget.title?.trim() || 'Top Languages';
  const { items: langs, sourceLabel } = resolveWeightedLanguages(profile, palette.primary, palette.accent);

  const height = 276;
  const padX = width >= 460 ? 24 : 18;
  const barW = width - padX * 2;

  if (langs.length === 0) {
    const body = `
    <text data-display-text="true" x="${padX}" y="34" fill="${palette.primary}" font-family="${fonts.display}" font-size="15" font-weight="700">${escapeXml(heading)}</text>
    <text x="${Math.round(width / 2)}" y="140" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12">No language data available yet.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  const customTopLangs = renderTopLangsVariant({
    ctx,
    variant: widget.variant || 'progress-bars',
    height,
    langs,
    formatBytes: formatCompactBytes,
    sourceLabel,
  });
  if (customTopLangs) return customTopLangs;

  const totalPct = langs.reduce((sum, l) => sum + l.percent, 0) || 100;
  let cursorX = padX;
  const stackedSegments = langs
    .map((lang, idx) => {
      const segW =
        idx === langs.length - 1
          ? padX + barW - cursorX
          : Math.max(5, Math.round((lang.percent / totalPct) * barW));
      const rect = `<rect x="${cursorX}" y="52" width="${Math.max(3, segW)}" height="9" fill="${lang.color}"/>`;
      cursorX += segW;
      return rect;
    })
    .join('');

  const showBytes = width >= 460;
  const visibleLangs = langs.slice(0, 5);
  const barCss = doc.animation.enabled
    ? `@keyframes ${uid}-grow { from { transform: scaleX(0.05); } to { transform: scaleX(1); } } .${uid}-bar { transform-box: fill-box; transform-origin: left center; animation: ${uid}-grow 1.1s ease-out forwards; }`
    : '';

  const rowsSvg = visibleLangs
    .map((lang, idx) => {
      const y = 92 + idx * 36;
      const fillW = Math.max(10, Math.round((Math.min(100, lang.percent) / 100) * barW));
      const byteTag = showBytes && lang.bytes ? ` · ${formatCompactBytes(lang.bytes)}` : '';
      const langLabel = formatTechTileLabel(lang.name, width < 380 ? 11 : 18);
      const langFont = fitInlineFontSize(langLabel, Math.max(76, width - padX * 2 - 120), scaledFont(12.5, doc.typography), 9.5, 0.55);
      return `
  <circle cx="${padX + 5}" cy="${y - 4}" r="4" fill="${lang.color}"/>
  <text x="${padX + 16}" y="${y}" fill="${palette.text}" font-family="${fonts.body}" font-size="${langFont}" font-weight="600">${escapeXml(langLabel)}</text>
  <text x="${width - padX}" y="${y}" text-anchor="end" fill="${lang.color}" font-family="${fonts.mono}" font-size="11.5" font-weight="700">${lang.percent.toFixed(1)}%${escapeXml(byteTag)}</text>
  <rect x="${padX}" y="${y + 8}" width="${barW}" height="5.5" rx="2.75" fill="${palette.border}"/>
  <rect class="${uid}-bar" x="${padX}" y="${y + 8}" width="${fillW}" height="5.5" rx="2.75" fill="${lang.color}"/>`;
    })
    .join('');

  const extraDefs = `<clipPath id="${uid}-stk"><rect x="${padX}" y="52" width="${barW}" height="9" rx="4.5"/></clipPath>`;

  const body = `
  <text data-display-text="true" x="${padX}" y="34" fill="${palette.primary}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
  <text x="${width - padX}" y="34" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10">${escapeXml(sourceLabel)}</text>
  <g clip-path="url(#${uid}-stk)">${stackedSegments}</g>
  ${rowsSvg}`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraDefs,
      extraStyles: barCss,
      body,
    }),
  };
}