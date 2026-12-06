import { resolveDropdownValue, type BadgeColorMode, type ProfileData } from '../types';
import type { StudioPalette } from '../layoutTypes';
import { getGreetingFirstName } from '../brandIcons';
import { buildAssetZipPath } from '../mediaStore';
import {
  buildTextSpacingAttrs,
  escapeXml,
  getFontStack,
  lineAdvance,
  scaledFont,
  stripHash,
  truncateText,
  wrapAnimatedSvgCard,
  wrapTextLines,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

function encodeShieldsPart(text: string): string {
  return encodeURIComponent(
    text
      .trim()
      .replace(/-/g, '--')
      .replace(/_/g, '__')
  );
}

interface SocialLinkItem {
  label: string;
  message: string;
  href: string;
  brandColor: string;
  logo: string;
}

function collectSocialLinks(
  profile: ProfileData,
  palette: StudioPalette
): SocialLinkItem[] {
  const primary = stripHash(palette.primary, '6366F1');
  const accent = stripHash(palette.accent, '10B981');
  const items: SocialLinkItem[] = [];

  if (profile.linkedin.trim()) {
    const handle = profile.linkedin
      .replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'LINKEDIN',
      message: (handle || profile.name || 'PROFILE').toUpperCase().slice(0, 26),
      href: profile.linkedin.trim(),
      brandColor: '0A66C2',
      logo: 'linkedin',
    });
  }

  if (profile.portfolio.trim()) {
    const host = profile.portfolio
      .replace(/^https?:\/\/(www\.)?/i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'WEBSITE',
      message: (host || 'PORTFOLIO').toUpperCase().slice(0, 28),
      href: profile.portfolio.trim(),
      brandColor: accent,
      logo: 'googlechrome',
    });
  }

  if (profile.email.trim()) {
    items.push({
      label: 'EMAIL',
      message: profile.email.trim().toUpperCase().slice(0, 30),
      href: `mailto:${profile.email.trim()}`,
      brandColor: primary,
      logo: 'gmail',
    });
  }

  if (profile.twitter.trim()) {
    const handle = profile.twitter
      .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'X / TWITTER',
      message: `@${handle || profile.username || 'DEV'}`.toUpperCase().slice(0, 22),
      href: profile.twitter.trim(),
      brandColor: '1D9BF0',
      logo: 'x',
    });
  }

  if (profile.username.trim()) {
    items.push({
      label: 'GITHUB',
      message: `@${profile.username.trim()}`.toUpperCase().slice(0, 24),
      href: `https://github.com/${profile.username.trim()}`,
      brandColor: primary,
      logo: 'github',
    });
  }

  return items;
}

function buildThemedSocialShieldUrl(
  item: SocialLinkItem,
  style: 'for-the-badge' | 'flat-square' | 'flat',
  colorMode: BadgeColorMode,
  palette: StudioPalette
): string {
  const base = 'https://' + 'img.shields.io/badge/';
  const label = encodeShieldsPart(item.label);
  const message = encodeShieldsPart(item.message);

  if (colorMode === 'monochrome-dark') {
    const params = new URLSearchParams({
      style,
      logo: item.logo,
      logoColor: 'white',
    });
    return `${base}${label}-111317?${params.toString()}`;
  }

  if (colorMode === 'monochrome-light') {
    const params = new URLSearchParams({
      style,
      logo: item.logo,
      logoColor: '111827',
    });
    return `${base}${label}-F3F4F6?${params.toString()}`;
  }

  if (colorMode === 'accent-uniform') {
    const uniform = stripHash(palette.primary, '14B8A6');
    const params = new URLSearchParams({
      style,
      logo: item.logo,
      logoColor: 'white',
    });
    return `${base}${label}-${uniform}?${params.toString()}`;
  }

  const params = new URLSearchParams({
    style,
    labelColor: stripHash(palette.badgeLabelBg, '21262D'),
    logo: item.logo,
    logoColor: 'white',
  });
  return `${base}${label}-${message}-${item.brandColor}?${params.toString()}`;
}

/* ============================================================================
   1. HERO BANNER WIDGET (8 DISTINCT ANIMATED VARIANTS + CUSTOM MEDIA SUPPORT)
   ============================================================================ */

export function renderHeroWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, mediaMap, uid } = ctx;
  const displayName = profile.name.trim() || profile.username.trim() || 'Developer';
  const firstName = getGreetingFirstName(profile.name, profile.username);
  const role =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Full-Stack Software Engineer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const education = resolveDropdownValue(profile.educationPreset, profile.educationCustom);

  // If user uploaded a custom Hero Banner image or animated GIF, emit native <img> so GIFs animate cleanly on GitHub
  const customHeroId = widget.mediaAssetId || doc.heroMediaId;
  if (customHeroId && mediaMap[customHeroId]) {
    const rec = mediaMap[customHeroId];
    const assetPath = buildAssetZipPath(rec.ref);
    const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';
    const caption = widget.customText?.trim();
    const mdParts = [
      `<p align="${alignAttr}">`,
      `  <img src="./${assetPath}" alt="${escapeXml(rec.ref.altText || displayName)}" width="100%" />`,
      `</p>`,
    ];
    if (caption) {
      mdParts.push(`<p align="${alignAttr}"><sub>${escapeXml(caption)}</sub></p>`);
    }
    return {
      kind: 'markdown',
      markdown: mdParts.join('\n'),
      altText: `${displayName} Hero Banner`,
      usedMediaIds: [customHeroId],
    };
  }

  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const align = widget.align ?? doc.alignment;
  const isCenter = align === 'center';
  const variant = widget.variant || 'aurora-wave';
  const titleClass =
    doc.animation.enabled && doc.animation.textEffect !== 'none' ? `${uid}-title-fx` : '';

  const titleSize = scaledFont(width >= 700 ? 34 : 26, doc.typography);
  const roleSize = scaledFont(width >= 700 ? 15.5 : 13.5, doc.typography);
  const metaSize = scaledFont(11.5, doc.typography);
  const handle = profile.username.trim() || 'developer';

  const metaItems = [
    profile.location.trim(),
    profile.focusArea.trim(),
    education,
  ].filter(Boolean);
  const metaLine = truncateText(metaItems.join('  ·  '), width >= 700 ? 84 : 46);
  const tagline = truncateText(widget.customText?.trim() || role, width >= 700 ? 72 : 42);

  /* --- Variant: terminal-window --- */
  if (variant === 'terminal-window') {
    const height = 216;
    const blinkStyle = doc.animation.enabled
      ? `@keyframes ${uid}-blink { 0%,49% { opacity: 1; } 50%,100% { opacity: 0; } } .${uid}-cur { animation: ${uid}-blink 1.1s steps(1,end) infinite; }`
      : '';
    const body = `
    <rect x="0" y="0" width="${width}" height="36" fill="${palette.canvasBg}"/>
    <line x1="0" y1="36" x2="${width}" y2="36" stroke="${palette.border}" stroke-width="1"/>
    <circle cx="22" cy="18" r="5.5" fill="#FF5F56"/>
    <circle cx="40" cy="18" r="5.5" fill="#FFBD2E"/>
    <circle cx="58" cy="18" r="5.5" fill="#27C93F"/>
    <text x="${Math.round(width / 2)}" y="22" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11.5">${escapeXml(handle)}@github: ~/readme</text>

    <text x="30" y="72" fill="${palette.primary}" font-family="${fonts.mono}" font-size="13" font-weight="700">$ whoami --verbose</text>
    <text class="${titleClass}" x="30" y="112" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(28, doc.typography)}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName, 34))}</text>
    <text x="30" y="144" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="600"${spacingAttrs}>&gt; ${escapeXml(tagline)}</text>
    ${metaLine ? `<text x="30" y="174" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
    <text x="30" y="198" fill="${palette.primary}" font-family="${fonts.mono}" font-size="12">$</text>
    <rect class="${uid}-cur" x="44" y="187" width="8" height="14" rx="1.5" fill="${palette.primary}"/>`;

    return {
      kind: 'svg',
      altText: `${displayName} Terminal Hero`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        extraStyles: blinkStyle,
        body,
      }),
    };
  }

  /* --- Variant: monochrome-landscape --- */
  if (variant === 'monochrome-landscape') {
    const height = 228;
    const isDark = surfaceMode === 'dark';
    const skyTop = isDark ? '#CBD5E1' : '#E2E8F0';
    const skyBot = '#F8FAFC';
    const mtnBack = isDark ? '#1E242D' : '#334155';
    const mtnFront = isDark ? '#0B0E14' : '#0F172A';

    const extraDefs = `
    <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>
    <linearGradient id="${uid}-river" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#CBD5E1" stop-opacity="0.72"/>
    </linearGradient>`;

    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-sky)"/>
    <text class="${titleClass}" x="${Math.round(width / 2)}" y="68" text-anchor="middle" fill="#1E293B" font-family="${fonts.mono}" font-size="${scaledFont(23, doc.typography)}" font-weight="700"${spacingAttrs}>Welcome to ${escapeXml(firstName)}&apos;s GitHub</text>
    <text x="${Math.round(width / 2)}" y="96" text-anchor="middle" fill="#475569" font-family="${fonts.mono}" font-size="14" font-weight="600">&lt;/&gt;  ${escapeXml(truncateText(role, 46))}</text>
    <path d="M0 150 Q ${Math.round(width * 0.18)} 110, ${Math.round(width * 0.37)} 146 T ${Math.round(width * 0.76)} 132 T ${width} 126 L ${width} ${height} L 0 ${height} Z" fill="${mtnBack}"/>
    <path d="M0 170 Q ${Math.round(width * 0.25)} 138, ${Math.round(width * 0.52)} 164 T ${width} 152 L ${width} ${height} L 0 ${height} Z" fill="${mtnFront}"/>
    <path d="M ${Math.round(width * 0.56)} 150 C ${Math.round(width * 0.49)} 166, ${Math.round(width * 0.67)} 174, ${Math.round(width * 0.54)} 192 C ${Math.round(width * 0.45)} 206, ${Math.round(width * 0.61)} 214, ${Math.round(width * 0.49)} ${height} L ${Math.round(width * 0.56)} ${height} C ${Math.round(width * 0.66)} 214, ${Math.round(width * 0.52)} 206, ${Math.round(width * 0.62)} 192 C ${Math.round(width * 0.73)} 174, ${Math.round(width * 0.55)} 164, ${Math.round(width * 0.61)} 150 Z" fill="url(#${uid}-river)"/>`;

    return {
      kind: 'svg',
      altText: `Welcome to ${firstName}'s GitHub`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `Welcome to ${firstName}'s GitHub`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        extraDefs,
        body,
      }),
    };
  }

  /* --- Variant: cyber-hud --- */
  if (variant === 'cyber-hud') {
    const height = 224;
    const scanCss = doc.animation.enabled
      ? `@keyframes ${uid}-sweep { 0% { transform: translateX(-140px); } 100% { transform: translateX(${width + 140}px); } } .${uid}-beam { animation: ${uid}-sweep 4.5s linear infinite; }`
      : '';
    const extraDefs = `
    <linearGradient id="${uid}-beam-g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${palette.primary}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </linearGradient>`;

    const textX = isCenter ? Math.round(width / 2) : 40;
    const anchor = isCenter ? 'middle' : 'start';

    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.canvasBg}"/>
    <rect class="${uid}-beam" x="0" y="0" width="140" height="${height}" fill="url(#${uid}-beam-g)"/>
    <path d="M 24 44 L 180 44 L 194 30 L ${width - 24} 30" fill="none" stroke="${palette.primary}" stroke-opacity="0.35" stroke-width="1"/>
    <text x="32" y="24" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10.5" letter-spacing="1.8">SYS // ONLINE :: @${escapeXml(handle.toUpperCase())}</text>
    <text x="${width - 32}" y="24" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5">${profile.publicRepos} REPOS · ${profile.skills.length} STACK</text>
    <text class="${titleClass}" x="${textX}" y="106" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName, 36))}</text>
    <text x="${textX}" y="142" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700"${spacingAttrs}>${escapeXml(tagline)}</text>
    ${metaLine ? `<text x="${textX}" y="176" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
    <line x1="28" y1="${height - 22}" x2="${width - 28}" y2="${height - 22}" stroke="${palette.border}" stroke-dasharray="4 6"/>`;

    return {
      kind: 'svg',
      altText: `${displayName} Cyber HUD`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        extraDefs,
        extraStyles: scanCss,
        body,
      }),
    };
  }

  /* --- Variant: brutalist-poster --- */
  if (variant === 'brutalist-poster') {
    const height = 216;
    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.canvasBg}"/>
    <rect x="24" y="24" width="${width - 54}" height="${height - 54}" rx="4" fill="${palette.primary}"/>
    <rect x="16" y="16" width="${width - 54}" height="${height - 54}" rx="4" fill="${palette.cardBg}" stroke="${palette.text}" stroke-width="2.5"/>
    <rect x="34" y="34" width="124" height="24" rx="2" fill="${palette.accent}"/>
    <text x="96" y="50" text-anchor="middle" fill="#0B0E14" font-family="${fonts.mono}" font-size="11" font-weight="800">PORTFOLIO</text>
    <text class="${titleClass}" x="34" y="106" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(34, doc.typography)}" font-weight="900"${spacingAttrs}>${escapeXml(truncateText(displayName, 32))}</text>
    <text x="34" y="138" fill="${palette.text}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700"${spacingAttrs}>${escapeXml(tagline)}</text>
    ${metaLine ? `<text x="34" y="164" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}`;

    return {
      kind: 'svg',
      altText: `${displayName} Neo-Brutalist Header`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Variant: pixel-retro --- */
  if (variant === 'pixel-retro') {
    const height = 218;
    const level = Math.min(99, Math.max(10, profile.publicRepos + profile.skills.length * 2));
    const xpFill = Math.round(Math.min(1, (level % 25) / 25 + 0.25) * 180);
    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.canvasBg}"/>
    <rect x="18" y="18" width="10" height="10" fill="${palette.primary}"/>
    <rect x="32" y="18" width="10" height="10" fill="${palette.accent}"/>
    <rect x="46" y="18" width="10" height="10" fill="${palette.primary}" opacity="0.5"/>
    <text x="${width - 26}" y="28" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="12" font-weight="800">LVL ${level} DEV</text>
    <text class="${titleClass}" x="${Math.round(width / 2)}" y="96" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(30, doc.typography)}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName.toUpperCase(), 32))}</text>
    <text x="${Math.round(width / 2)}" y="130" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700">${escapeXml(tagline)}</text>
    <rect x="${Math.round(width / 2) - 90}" y="152" width="180" height="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.5"/>
    <rect x="${Math.round(width / 2) - 88}" y="154" width="${xpFill}" height="8" fill="${palette.accent}"/>
    <text x="${Math.round(width / 2)}" y="188" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">PRESS START · ${escapeXml(truncateText(status || metaLine || `@${handle}`, 48))}</text>`;

    return {
      kind: 'svg',
      altText: `${displayName} Retro Arcade Header`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Variant: minimal-editorial --- */
  if (variant === 'minimal-editorial') {
    const height = 188;
    const textX = isCenter ? Math.round(width / 2) : 42;
    const anchor = isCenter ? 'middle' : 'start';
    const body = `
    <text x="${textX}" y="52" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11" font-weight="700" letter-spacing="2.2">${escapeXml(truncateText(role.toUpperCase(), 54))}</text>
    <text class="${titleClass}" x="${textX}" y="102" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(36, doc.typography)}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName, 36))}</text>
    <line x1="${isCenter ? Math.round(width / 2) - 42 : 42}" y1="122" x2="${isCenter ? Math.round(width / 2) + 42 : 126}" y2="122" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="${textX}" y="152" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${metaSize}"${spacingAttrs}>${escapeXml(metaLine || `@${handle}`)}</text>`;

    return {
      kind: 'svg',
      altText: `${displayName} Editorial Header`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        bgFill: palette.canvasBg,
        body,
      }),
    };
  }

  /* --- Variant: bento-split --- */
  if (variant === 'bento-split') {
    const height = 212;
    const rightX = Math.round(width * 0.68);
    const rightW = width - rightX - 24;
    const pulseCss = doc.animation.enabled
      ? `@keyframes ${uid}-dot { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } } .${uid}-live { animation: ${uid}-dot 2.2s ease-in-out infinite; }`
      : '';
    const body = `
    <text x="34" y="48" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11.5">@${escapeXml(handle)}</text>
    <text class="${titleClass}" x="34" y="96" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(32, doc.typography)}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName, 26))}</text>
    <text x="34" y="130" fill="${palette.primary}" font-family="${fonts.body}" font-size="${roleSize}" font-weight="600"${spacingAttrs}>${escapeXml(truncateText(tagline, 46))}</text>
    ${metaLine ? `<text x="34" y="164" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(truncateText(metaLine, 52))}</text>` : ''}
    <rect x="${rightX}" y="24" width="${rightW}" height="${height - 48}" rx="12" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
    <circle class="${uid}-live" cx="${rightX + 20}" cy="48" r="4.5" fill="${palette.accent}"/>
    <text x="${rightX + 32}" y="52" fill="${palette.text}" font-family="${fonts.mono}" font-size="11" font-weight="700">STATUS</text>
    <text x="${rightX + 18}" y="82" fill="${palette.text}" font-family="${fonts.body}" font-size="12.5" font-weight="600">${escapeXml(truncateText(status || 'Shipping software', 22))}</text>
    <line x1="${rightX + 18}" y1="104" x2="${rightX + rightW - 18}" y2="104" stroke="${palette.border}"/>
    <text x="${rightX + 18}" y="132" fill="${palette.primary}" font-family="${fonts.mono}" font-size="20" font-weight="800">${profile.publicRepos}</text>
    <text x="${rightX + 18}" y="150" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.5">Public Repos</text>
    <text x="${rightX + Math.round(rightW / 2) + 8}" y="132" fill="${palette.accent}" font-family="${fonts.mono}" font-size="20" font-weight="800">${profile.skills.length}</text>
    <text x="${rightX + Math.round(rightW / 2) + 8}" y="150" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.5">Core Skills</text>`;

    return {
      kind: 'svg',
      altText: `${displayName} Bento Hero`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        extraStyles: pulseCss,
        body,
      }),
    };
  }

  /* --- Default Variant: aurora-wave --- */
  const height = 220;
  const textX = isCenter ? Math.round(width / 2) : 40;
  const anchor = isCenter ? 'middle' : 'start';
  const waveCss = doc.animation.enabled
    ? `@keyframes ${uid}-wv { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-18px); } } .${uid}-wave { animation: ${uid}-wv 7s ease-in-out infinite; }`
    : '';

  const body = `
  <rect x="0" y="0" width="${width}" height="4" fill="url(#${uid}-grad)"/>
  <path class="${uid}-wave" d="M -20 ${height - 34} Q ${Math.round(width * 0.28)} ${height - 62}, ${Math.round(width * 0.55)} ${height - 32} T ${width + 40} ${height - 42} L ${width + 40} ${height + 10} L -20 ${height + 10} Z" fill="url(#${uid}-grad)" opacity="0.18"/>
  <text x="${textX}" y="48" text-anchor="${anchor}" fill="${palette.accent}" font-family="${fonts.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">${escapeXml(status ? `● ${status.toUpperCase()}` : `@${handle.toUpperCase()}`)}</text>
  <text class="${titleClass}" x="${textX}" y="102" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize}" font-weight="800"${spacingAttrs}>${escapeXml(truncateText(displayName, 36))}</text>
  <text x="${textX}" y="138" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.body}" font-size="${roleSize}" font-weight="600"${spacingAttrs}>${escapeXml(tagline)}</text>
  ${metaLine ? `<text x="${textX}" y="170" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}`;

  return {
    kind: 'svg',
    altText: `${displayName} Profile Banner`,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      ariaLabel: `${displayName} — ${role}`,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      extraStyles: waveCss,
      body,
    }),
  };
}

/* ============================================================================
   2. SOCIAL & CONTACT BAR WIDGET
   ============================================================================ */

export function renderSocialsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, palette } = ctx;
  const items = collectSocialLinks(profile, palette);
  const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';

  if (items.length === 0) {
    return {
      kind: 'markdown',
      markdown: '',
      altText: 'Social Links',
    };
  }

  if (widget.variant === 'minimal-links') {
    const links = items.map((item) => `<a href="${item.href}" target="_blank" rel="noopener noreferrer"><strong>${escapeXml(item.label)}</strong></a>`).join(' &nbsp;·&nbsp; ');
    return {
      kind: 'markdown',
      markdown: `<p align="${alignAttr}">${links}</p>`,
      altText: 'Social Links',
    };
  }

  const shieldStyle =
    widget.variant === 'shields-flat-square'
      ? 'flat-square'
      : widget.variant === 'shields-flat'
        ? 'flat'
        : 'for-the-badge';

  const badges = items
    .map((item) => {
      const url = buildThemedSocialShieldUrl(
        item,
        shieldStyle,
        doc.badgeColorMode,
        palette
      );
      return `  <a href="${item.href}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${escapeXml(item.label)}" /></a>`;
    })
    .join('\n');

  return {
    kind: 'markdown',
    markdown: `<p align="${alignAttr}">\n${badges}\n</p>`,
    altText: 'Social & Contact Links',
  };
}

/* ============================================================================
   3. ABOUT ME WIDGET (RESPONSIVE TO 850 / 510 / 425 / 340 PX + EQUAL HEIGHT)
   ============================================================================ */

export function renderAboutWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const displayName = profile.name.trim() || profile.username.trim() || 'Developer';
  const firstName = getGreetingFirstName(profile.name, profile.username);
  const role =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Full-Stack Developer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const education = resolveDropdownValue(profile.educationPreset, profile.educationCustom);
  const heading = widget.title?.trim() || 'About Me';
  const variant = widget.variant || 'editorial-card';

  const bioText =
    profile.bio.trim() ||
    `Hi, I'm ${firstName}, a ${role.toLowerCase()} focused on building clean, scalable software and developer tools.`;

  const facts: Array<{ k: string; v: string }> = [
    { k: 'ROLE', v: role },
    profile.focusArea.trim() ? { k: 'FOCUS', v: profile.focusArea.trim() } : null,
    education ? { k: 'EDUCATION', v: education } : null,
    profile.location.trim() ? { k: 'LOCATION', v: profile.location.trim() } : null,
    status ? { k: 'STATUS', v: status } : null,
  ].filter((f): f is { k: string; v: string } => Boolean(f));

  const padX = width >= 500 ? 28 : 20;
  const bodyFont = scaledFont(width >= 500 ? 13.5 : 12.5, doc.typography);
  const lineH = lineAdvance(bodyFont, doc.typography);
  const headingSize = scaledFont(16, doc.typography);

  /* --- Variant: terminal-neofetch --- */
  if (variant === 'terminal-neofetch') {
    const bioLines = wrapTextLines(
      bioText,
      width - padX * 2,
      scaledFont(12, doc.typography),
      doc.typography,
      3
    );
    const kvStartY = 66 + bioLines.length * lineAdvance(12, doc.typography) + 12;
    const rowH = 22;
    const height = Math.max(210, Math.round(kvStartY + facts.length * rowH + 22));

    const bioSvg = bioLines
      .map(
        (line, i) =>
          `<text x="${padX}" y="${66 + i * lineAdvance(12, doc.typography)}" fill="${palette.text}" font-family="${fonts.mono}" font-size="${scaledFont(12, doc.typography)}"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');

    const kvSvg = facts
      .map((f, idx) => {
        const y = kvStartY + idx * rowH;
        return `
    <text x="${padX}" y="${y}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11.5" font-weight="700">${escapeXml(f.k.padEnd(10, ' '))}:</text>
    <text x="${padX + 94}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11.5">${escapeXml(truncateText(f.v, Math.max(18, Math.floor((width - padX * 2 - 96) / 7))))}</text>`;
      })
      .join('');

    const body = `
    <text x="${padX}" y="36" fill="${palette.accent}" font-family="${fonts.mono}" font-size="12" font-weight="700">// ${escapeXml(heading.toUpperCase())}</text>
    <line x1="${padX}" y1="46" x2="${width - padX}" y2="46" stroke="${palette.border}"/>
    ${bioSvg}
    ${kvSvg}`;

    return {
      kind: 'svg',
      altText: `${displayName} — ${heading}`,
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
        body,
      }),
    };
  }

  /* --- Variant: quote-minimal --- */
  if (variant === 'quote-minimal') {
    const bioLines = wrapTextLines(bioText, width - padX * 2 - 16, bodyFont, doc.typography, 5);
    const textStartY = 66;
    const metaY = textStartY + bioLines.length * lineH + 14;
    const height = Math.max(160, Math.round(metaY + 26));

    const linesSvg = bioLines
      .map(
        (line, idx) =>
          `<text x="${padX + 16}" y="${textStartY + idx * lineH}" fill="${palette.text}" font-family="${fonts.body}" font-size="${bodyFont}"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');

    const footerSummary = truncateText(
      facts.slice(0, 3).map((f) => f.v).join('  ·  '),
      Math.max(24, Math.floor((width - padX * 2) / 6.8))
    );

    const body = `
    <text x="${padX}" y="36" fill="${palette.primary}" font-family="${fonts.display}" font-size="${headingSize}" font-weight="700">${escapeXml(heading)}</text>
    <rect x="${padX}" y="52" width="3.5" height="${Math.max(36, Math.round(bioLines.length * lineH - 4))}" rx="2" fill="${palette.accent}"/>
    ${linesSvg}
    <text x="${padX + 16}" y="${metaY}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">${escapeXml(footerSummary)}</text>`;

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
        body,
      }),
    };
  }

  /* --- Default Variant: editorial-card (2-col on full width, stacked on split slots) --- */
  const isWide = width >= 680;
  const bioColW = isWide ? Math.round(width * 0.56) - padX : width - padX * 2;
  const bioLines = wrapTextLines(bioText, bioColW, bodyFont, doc.typography, isWide ? 5 : 4);

  if (isWide) {
    const rightX = Math.round(width * 0.6);
    const rightW = width - rightX - padX;
    const factRowH = 27;
    const contentH = Math.max(bioLines.length * lineH + 10, facts.length * factRowH + 14);
    const height = Math.max(195, Math.round(64 + contentH + 20));

    const bioSvg = bioLines
      .map(
        (line, i) =>
          `<text x="${padX}" y="${74 + i * lineH}" fill="${palette.text}" font-family="${fonts.body}" font-size="${bodyFont}"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');

    const factsSvg = facts
      .slice(0, 5)
      .map((f, i) => {
        const y = 76 + i * factRowH;
        return `
    <text x="${rightX + 16}" y="${y}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10.5" font-weight="700">${escapeXml(f.k)}</text>
    <text x="${rightX + 94}" y="${y}" fill="${palette.text}" font-family="${fonts.body}" font-size="12">${escapeXml(truncateText(f.v, Math.max(16, Math.floor((rightW - 106) / 6.8))))}</text>`;
      })
      .join('');

    const body = `
    <rect x="${padX}" y="22" width="4" height="20" rx="2" fill="${palette.primary}"/>
    <text x="${padX + 14}" y="38" fill="${palette.text}" font-family="${fonts.display}" font-size="${headingSize}" font-weight="700">${escapeXml(heading)}</text>
    ${bioSvg}
    <rect x="${rightX}" y="52" width="${rightW}" height="${height - 72}" rx="10" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
    ${factsSvg}`;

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
        body,
      }),
    };
  }

  // Stacked layout for 510px / 425px / 340px split slots — expands cleanly to equalized row height
  const bioStartY = 66;
  const factsStartY = bioStartY + bioLines.length * lineH + 16;
  const baseRowH = 22;
  const visibleFacts = facts.slice(0, 4);
  const naturalHeight = Math.max(220, Math.round(factsStartY + visibleFacts.length * baseRowH + 18));
  const height =
    ctx.targetHeight && ctx.targetHeight > naturalHeight
      ? Math.round(ctx.targetHeight)
      : naturalHeight;

  const extraSpace = Math.max(0, height - naturalHeight);
  const effectiveRowH =
    visibleFacts.length > 0
      ? Math.min(30, baseRowH + Math.floor(extraSpace / visibleFacts.length))
      : baseRowH;

  const bioSvg = bioLines
    .map(
      (line, i) =>
        `<text x="${padX}" y="${bioStartY + i * lineH}" fill="${palette.text}" font-family="${fonts.body}" font-size="${bodyFont}"${spacingAttrs}>${escapeXml(line)}</text>`
    )
    .join('\n    ');

  const factsSvg = visibleFacts
    .map((f, i) => {
      const y = factsStartY + i * effectiveRowH;
      return `
    <circle cx="${padX + 4}" cy="${y - 4}" r="3" fill="${palette.accent}"/>
    <text x="${padX + 14}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11"><tspan fill="${palette.text}" font-weight="700">${escapeXml(f.k)}:</tspan> ${escapeXml(truncateText(f.v, Math.max(16, Math.floor((width - padX * 2 - 72) / 6.6))))}</text>`;
    })
    .join('');

  const body = `
  <rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>
  <text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${headingSize}" font-weight="700">${escapeXml(heading)}</text>
  ${bioSvg}
  <line x1="${padX}" y1="${factsStartY - 12}" x2="${width - padX}" y2="${factsStartY - 12}" stroke="${palette.border}"/>
  ${factsSvg}`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      contentFillsHeight: true,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      body,
    }),
  };
}

/* ============================================================================
   4. STATUS / CURRENTLY BUILDING WIDGET (LIVE PULSING BEACON + EQUAL HEIGHT)
   ============================================================================ */

export function renderStatusWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);

  const status =
    resolveDropdownValue(profile.statusPreset, profile.statusCustom) ||
    'Open to Full-Time Roles & Collaborations';
  const focus =
    profile.focusArea.trim() || profile.skills.slice(0, 3).join(', ') || 'Full-Stack Engineering';
  const latestProject = profile.projects[0]?.name || 'Open-Source Tools';
  const location = profile.location.trim() || 'Remote Worldwide';
  const heading = widget.title?.trim() || 'Currently Building';

  const padX = width >= 500 ? 26 : 20;
  const pulseCss = doc.animation.enabled
    ? `@keyframes ${uid}-ping { 0% { r: 5; opacity: 0.9; } 100% { r: 13; opacity: 0; } } .${uid}-ring { animation: ${uid}-ping 2.2s ease-out infinite; }`
    : '';

  if (width >= 680) {
    const height = 148;
    const colW = Math.floor((width - padX * 2) / 3);
    const cards = [
      { k: 'AVAILABILITY', v: status, color: palette.accent },
      { k: 'CURRENT FOCUS', v: focus, color: palette.primary },
      { k: 'ACTIVE BUILD', v: `${latestProject} · ${location}`, color: palette.text },
    ];

    const cellsSvg = cards
      .map((c, i) => {
        const x = padX + i * colW;
        return `
    ${i > 0 ? `<line x1="${x - 10}" y1="62" x2="${x - 10}" y2="124" stroke="${palette.border}"/>` : ''}
    <text x="${x}" y="80" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="1">${c.k}</text>
    <text x="${x}" y="108" fill="${c.color}" font-family="${fonts.body}" font-size="${scaledFont(13.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(truncateText(c.v, 28))}</text>`;
      })
      .join('');

    const body = `
    <circle class="${uid}-ring" cx="${padX + 8}" cy="34" r="5" fill="${palette.accent}"/>
    <circle cx="${padX + 8}" cy="34" r="4.5" fill="${palette.accent}"/>
    <text x="${padX + 24}" y="39" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <line x1="${padX}" y1="52" x2="${width - padX}" y2="52" stroke="${palette.border}"/>
    ${cellsSvg}`;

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
        extraStyles: pulseCss,
        body,
      }),
    };
  }

  // Compact / Half / Narrow card — evenly distributes all 4 tiles across the equalized row height
  const height = Math.max(220, Math.round(ctx.targetHeight ?? 220));
  const maxChars = Math.max(20, Math.floor((width - padX * 2 - 22) / 7.0));
  const rows = [
    { k: 'STATUS', v: status, color: palette.accent },
    { k: 'FOCUS', v: focus, color: palette.primary },
    { k: 'BUILDING', v: latestProject, color: palette.text },
    { k: 'BASE', v: location, color: palette.muted },
  ];

  const listTop = 60;
  const listBottom = height - 14;
  const slotGap = 7;
  const tileH = Math.max(
    30,
    Math.floor((listBottom - listTop - slotGap * (rows.length - 1)) / rows.length)
  );

  const rowsSvg = rows
    .map((r, idx) => {
      const y = listTop + idx * (tileH + slotGap);
      const labelY = y + Math.round(tileH * 0.38);
      const valueY = y + Math.round(tileH * 0.8);
      return `
  <rect x="${padX}" y="${y}" width="${width - padX * 2}" height="${tileH}" rx="8" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
  <text x="${padX + 12}" y="${labelY}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="9.5" font-weight="700" letter-spacing="0.8">${r.k}</text>
  <text x="${padX + 12}" y="${valueY}" fill="${r.color}" font-family="${fonts.body}" font-size="${scaledFont(12, doc.typography)}" font-weight="600"${spacingAttrs}>${escapeXml(truncateText(r.v, maxChars))}</text>`;
    })
    .join('');

  const body = `
  <circle class="${uid}-ring" cx="${padX + 7}" cy="32" r="4.5" fill="${palette.accent}"/>
  <circle cx="${padX + 7}" cy="32" r="4" fill="${palette.accent}"/>
  <text x="${padX + 22}" y="37" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
  <line x1="${padX}" y1="50" x2="${width - padX}" y2="50" stroke="${palette.border}"/>
  ${rowsSvg}`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      contentFillsHeight: true,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      extraStyles: pulseCss,
      body,
    }),
  };
}
/* ============================================================================
   5. CUSTOM MEDIA / QUOTE / FOOTER BANNER WIDGET
   ============================================================================ */

export function renderMediaBannerWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, mediaMap, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const handle = profile.username.trim() || 'developer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);

  // If user attached a custom image, photo, or animated GIF from IndexedDB, render native <img>
  if (widget.mediaAssetId && mediaMap[widget.mediaAssetId]) {
    const rec = mediaMap[widget.mediaAssetId];
    const assetPath = buildAssetZipPath(rec.ref);
    const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';
    const caption = widget.customText?.trim();
    const lines = [
      `<p align="${alignAttr}">`,
      `  <img src="./${assetPath}" alt="${escapeXml(rec.ref.altText || 'Custom Media')}" width="100%" />`,
      `</p>`,
    ];
    if (caption) {
      lines.push(`<p align="${alignAttr}"><sub>${escapeXml(caption)}</sub></p>`);
    }
    return {
      kind: 'markdown',
      markdown: lines.join('\n'),
      altText: rec.ref.altText || 'Custom Media',
      usedMediaIds: [widget.mediaAssetId],
    };
  }

  const variant = widget.variant || 'wave-cta';
  const message =
    widget.customText?.trim() ||
    status ||
    "Thanks for visiting — let's build something remarkable together.";

  /* --- Variant: cyber-footer --- */
  if (variant === 'cyber-footer') {
    const height = 152;
    const cx = Math.round(width / 2);
    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.canvasBg}"/>
    <path d="M 32 76 L ${cx - 64} 76 M ${cx + 64} 76 L ${width - 32} 76 M 96 46 L ${cx - 48} 76 L 96 106 M ${width - 96} 46 L ${cx + 48} 76 L ${width - 96} 106" stroke="${palette.primary}" stroke-opacity="0.4" stroke-width="1.5" fill="none"/>
    <circle cx="${cx}" cy="74" r="34" fill="none" stroke="${palette.primary}" stroke-width="2" stroke-dasharray="6 4"/>
    <text x="${cx}" y="82" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="20" font-weight="800">&lt;/&gt;</text>
    <text x="${cx}" y="134" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">@${escapeXml(handle)} · ${escapeXml(truncateText(message, 48))}</text>`;

    return {
      kind: 'svg',
      altText: 'Footer Visual Banner',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: 'Footer Visual Banner',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Variant: quote-card --- */
  if (variant === 'quote-card') {
    const padX = 28;
    const quoteFont = scaledFont(width >= 500 ? 15 : 13.5, doc.typography);
    const lines = wrapTextLines(`"${message}"`, width - padX * 2, quoteFont, doc.typography, 3);
    const lineH = lineAdvance(quoteFont, doc.typography);
    const height = Math.max(122, Math.round(52 + lines.length * lineH + 34));

    const textSvg = lines
      .map(
        (line, i) =>
          `<text x="${Math.round(width / 2)}" y="${54 + i * lineH}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.display}" font-size="${quoteFont}" font-style="italic" font-weight="600"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');

    const body = `
    ${textSvg}
    <text x="${Math.round(width / 2)}" y="${height - 22}" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11">— @${escapeXml(handle)}</text>`;

    return {
      kind: 'svg',
      altText: 'Quote Banner',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: 'Quote Banner',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Default Variant: wave-cta / framed-media --- */
  const height = 104;
  const waveCss = doc.animation.enabled
    ? `@keyframes ${uid}-cta-w { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-16px); } } .${uid}-cta-wv { animation: ${uid}-cta-w 6s ease-in-out infinite; }`
    : '';
  const body = `
  <path class="${uid}-cta-wv" d="M -20 52 Q ${Math.round(width * 0.28)} 22, ${Math.round(width * 0.56)} 54 T ${width + 40} 46 L ${width + 40} ${height + 10} L -20 ${height + 10} Z" fill="url(#${uid}-grad)" opacity="0.86"/>
  <text x="${Math.round(width / 2)}" y="68" text-anchor="middle" fill="#FFFFFF" font-family="${fonts.display}" font-size="${scaledFont(13.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(truncateText(message, Math.max(26, Math.floor(width / 11))))}</text>`;

  return {
    kind: 'svg',
    altText: 'Footer Banner',
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      ariaLabel: 'Footer Banner',
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      extraStyles: waveCss,
      body,
    }),
  };
}