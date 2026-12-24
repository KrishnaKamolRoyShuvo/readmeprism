import { resolveDropdownValue, type BadgeColorMode, type ProfileData } from '../types';
import type {
  EmailVisibility,
  MediaCropConfig,
  MediaFrameStyle,
  StudioPalette,
} from '../layoutTypes';
import { getGreetingFirstName } from '../brandIcons';
import { pickReadableInk } from '../colorContrast';
import { dedupeSkills } from '../skillBadges';
import { renderHeroGalleryA, type HeroSharedContext } from './heroGalleryA';
import { renderHeroGalleryB } from './heroGalleryB';
import { renderHeroGalleryC } from './heroGalleryC';
import { buildAssetZipPath, type StoredMediaRecord } from '../mediaStore';
import { sanitizeHref } from '../sanitize';
import {
  buildTextSpacingAttrs,
  compactPhraseNoEllipsis,
  escapeXml,
  fitDisplayFontSize,
  fitInlineFontSize,
  getFontStack,
  lineAdvance,
  scaledFont,
  stripHash,
  trimToCleanSentence,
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
  palette: StudioPalette,
  emailVisibility: EmailVisibility = 'contact-link'
): SocialLinkItem[] {
  const primary = stripHash(palette.primary, '6366F1');
  const accent = stripHash(palette.accent, '10B981');
  const items: SocialLinkItem[] = [];

  if (profile.linkedin.trim()) {
    const handle = profile.linkedin
      .replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, '')
      .replace(/\/+$/, '');
    const cleanHandle = handle.length > 0 && handle.length <= 18 ? handle.toUpperCase() : 'CONNECT';
    items.push({
      label: 'LINKEDIN',
      message: cleanHandle,
      href: profile.linkedin.trim(),
      brandColor: '0A66C2',
      logo: 'linkedin',
    });
  }

  if (profile.portfolio.trim()) {
    const host = profile.portfolio
      .replace(/^https?:\/\/(www\.)?/i, '')
      .replace(/\/+$/, '');
    const cleanHost = host.length > 0 && host.length <= 18 ? host.toUpperCase() : 'PORTFOLIO';
    items.push({
      label: 'WEBSITE',
      message: cleanHost,
      href: profile.portfolio.trim(),
      brandColor: accent,
      logo: 'googlechrome',
    });
  }

  if (profile.email.trim() && emailVisibility !== 'hide') {
    const emailTrimmed = profile.email.trim();
    items.push({
      label: 'EMAIL',
      message: emailVisibility === 'show' ? emailTrimmed.toUpperCase() : 'CONTACT ME',
      href: `mailto:${emailTrimmed}`,
      brandColor: primary,
      logo: 'gmail',
    });
  }

  if (profile.twitter.trim()) {
    const handle = profile.twitter
      .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '')
      .replace(/\/+$/, '');
    const rawHandle = (handle || profile.username || 'DEV').trim();
    items.push({
      label: 'X / TWITTER',
      message: rawHandle.length <= 18 ? `@${rawHandle}`.toUpperCase() : 'PROFILE',
      href: profile.twitter.trim(),
      brandColor: '1D9BF0',
      logo: 'x',
    });
  }

  if (profile.username.trim()) {
    const ghHandle = profile.username.trim();
    items.push({
      label: 'GITHUB',
      message: ghHandle.length <= 18 ? `@${ghHandle}`.toUpperCase() : 'PROFILE',
      href: `https://github.com/${ghHandle}`,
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

function computeCroppedImageRect(
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  natW: number,
  natH: number,
  crop?: MediaCropConfig
): { x: number; y: number; w: number; h: number } {
  const zoom = Math.max(1, Math.min(2.5, crop?.zoom ?? 1));
  const panX = Math.max(0, Math.min(100, crop?.panX ?? 50));
  const panY = Math.max(0, Math.min(100, crop?.panY ?? 50));

  const safeNatW = natW > 0 ? natW : boxW;
  const safeNatH = natH > 0 ? natH : boxH;
  const natRatio = safeNatW / safeNatH;
  const boxRatio = boxW / boxH;

  let baseW = boxW;
  let baseH = boxH;
  if (natRatio > boxRatio) {
    baseH = boxH;
    baseW = boxH * natRatio;
  } else {
    baseW = boxW;
    baseH = boxW / natRatio;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const slackX = Math.max(0, drawW - boxW);
  const slackY = Math.max(0, drawH - boxH);

  return {
    x: Number((boxX - slackX * (panX / 100)).toFixed(1)),
    y: Number((boxY - slackY * (panY / 100)).toFixed(1)),
    w: Number(drawW.toFixed(1)),
    h: Number(drawH.toFixed(1)),
  };
}

function buildFramedSvgMedia(options: {
  clipId: string;
  rec: StoredMediaRecord;
  x: number;
  y: number;
  w: number;
  h: number;
  palette: StudioPalette;
  uid: string;
  frameOverride?: MediaFrameStyle;
  caption?: string;
  fontMono?: string;
}): { defs: string; markup: string } {
  const { clipId, rec, x, y, w, h, palette, uid, frameOverride, caption, fontMono } = options;
  const frame: MediaFrameStyle = frameOverride ?? rec.ref.frameStyle ?? 'rounded';

  const isPolaroid = frame === 'polaroid';
  const pad = isPolaroid ? 8 : 0;
  const bottomExtra = isPolaroid ? 22 : 0;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerW = Math.max(24, w - pad * 2);
  const innerH = Math.max(24, h - pad - bottomExtra);

  const isCircle = frame === 'circle';
  const radius = isCircle
    ? Math.round(Math.min(innerW, innerH) / 2)
    : frame === 'none'
      ? 0
      : frame === 'polaroid'
        ? 4
        : 14;

  const draw = computeCroppedImageRect(
    innerX,
    innerY,
    innerW,
    innerH,
    rec.ref.width || innerW,
    rec.ref.height || innerH,
    rec.ref.crop
  );

  const clipShape = isCircle
    ? `<circle cx="${innerX + innerW / 2}" cy="${innerY + innerH / 2}" r="${Math.min(innerW, innerH) / 2}"/>`
    : `<rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" rx="${radius}"/>`;

  const defs = `<clipPath id="${clipId}">${clipShape}</clipPath>`;

  const bgMat = isPolaroid
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#F8FAFC" stroke="${palette.border}" stroke-width="1.2"/>`
    : frame === 'glow-border'
      ? `<rect x="${innerX - 3}" y="${innerY - 3}" width="${innerW + 6}" height="${innerH + 6}" rx="${radius + 3}" fill="none" stroke="url(#${uid}-grad)" stroke-width="3" stroke-opacity="0.9"/>`
      : '';

  const isGlow = frame === 'glow-border';
  const outline = isCircle
    ? `<circle cx="${innerX + innerW / 2}" cy="${innerY + innerH / 2}" r="${Math.min(innerW, innerH) / 2}" fill="none" stroke="${palette.primary}" stroke-width="1.8" stroke-opacity="0.85"/>`
    : frame === 'none'
      ? ''
      : `<rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" rx="${radius}" fill="none" stroke="${isGlow ? `url(#${uid}-grad)` : palette.border}" stroke-width="${isGlow ? 2.2 : 1.2}"/>`;

  const polaroidCaption =
    isPolaroid && (caption || rec.ref.altText)
      ? `<text x="${x + w / 2}" y="${y + h - 7}" text-anchor="middle" fill="#334155" font-family="${fontMono || 'monospace'}" font-size="10" font-weight="700">${escapeXml(compactPhraseNoEllipsis(caption || rec.ref.altText || '', 24))}</text>`
      : '';

  const markup = `
  ${bgMat}
  <g clip-path="url(#${clipId})">
    <rect x="${innerX}" y="${innerY}" width="${innerW}" height="${innerH}" fill="${palette.canvasBg}"/>
    <image href="${escapeXml(rec.dataUrl)}" x="${draw.x}" y="${draw.y}" width="${draw.w}" height="${draw.h}" preserveAspectRatio="none"/>
  </g>
  ${outline}
  ${polaroidCaption}`;

  return { defs, markup };
}

/* ============================================================================
   1. HERO BANNER WIDGET (8 DISTINCT ANIMATED VARIANTS + INVISIBLE MEDIA SLOT)
   ============================================================================ */

export function renderHeroWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, mediaMap, uid } = ctx;
  const displayName = profile.name.trim() || profile.username.trim() || 'Developer';
  const firstName = getGreetingFirstName(profile.name, profile.username);
  const role =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Full-Stack Software Engineer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const education = resolveDropdownValue(profile.educationPreset, profile.educationCustom);

  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const align = widget.align ?? doc.alignment;
  const variant = widget.variant || 'aurora-wave';
  const titleClass =
    doc.animation.enabled && doc.animation.textEffect !== 'none' ? `${uid}-title-fx` : '';
  const titleClassAttr = titleClass ? ` class="${titleClass}"` : '';

  // Creative invisible-until-uploaded Hero portrait/GIF slot
  const customHeroId = widget.mediaAssetId || doc.heroMediaId;
  const heroRec = customHeroId ? mediaMap[customHeroId] : undefined;
  const hasHeroMedia = Boolean(heroRec);
  const usedHeroMediaIds = customHeroId && heroRec ? [customHeroId] : undefined;
  const mediaPos: 'right' | 'left' = doc.heroMediaPosition ?? 'right';

  // When Hero media is present, reserve a framed slot and keep text cleanly on the opposite side
  const slotW = hasHeroMedia ? (width >= 700 ? 156 : 112) : 0;
  const slotH = hasHeroMedia ? (width >= 700 ? 156 : 112) : 0;
  const slotPadX = 28;
  const textAreaLeft = hasHeroMedia && mediaPos === 'left' ? slotPadX + slotW + 26 : 36;
  const textAreaRight =
    hasHeroMedia && mediaPos === 'right' ? width - slotW - slotPadX - 24 : width - 36;
  const textAreaW = Math.max(240, textAreaRight - textAreaLeft);
  const isCenter = !hasHeroMedia && align === 'center';

  const makeHeroSlot = (cardHeight: number, topOffset = 0): { defs: string; markup: string } => {
    if (!heroRec) return { defs: '', markup: '' };
    const sx = mediaPos === 'left' ? slotPadX : width - slotW - slotPadX;
    const sy = Math.max(
      topOffset + 12,
      Math.round(topOffset + (cardHeight - topOffset - slotH) / 2)
    );
    return buildFramedSvgMedia({
      clipId: `${uid}-heromedia`,
      rec: heroRec,
      x: sx,
      y: sy,
      w: slotW,
      h: slotH,
      palette,
      uid,
      caption: profile.username ? `@${profile.username}` : displayName,
      fontMono: fonts.mono,
    });
  };

  const baseTitleSize = scaledFont(width >= 700 ? (hasHeroMedia ? 30 : 34) : 24, doc.typography);
  const titleSize = fitDisplayFontSize(displayName, baseTitleSize, textAreaW, doc.typography.fontId, 13.5);
  const rawTag = widget.customText?.trim() || role;
  const baseRoleSize = scaledFont(width >= 700 ? 15 : 13, doc.typography);
  const roleSize = Math.min(
    baseRoleSize,
    Math.max(11.5, Number((textAreaW / Math.max(1, rawTag.length * 0.56)).toFixed(1)))
  );
  const metaSize = scaledFont(11.5, doc.typography);
  const handle = profile.username.trim() || 'developer';

  const maxTitleChars = Math.max(48, displayName.length);
  const maxTagChars = Math.max(54, Math.floor(textAreaW / (roleSize * 0.48)));
  const maxMetaChars = Math.max(60, Math.floor(textAreaW / 6.1));

  const metaItems = [profile.location.trim(), profile.focusArea.trim(), education].filter(Boolean);
  const metaLine = compactPhraseNoEllipsis(metaItems.join('  ·  '), maxMetaChars);
  const tagline = compactPhraseNoEllipsis(rawTag, maxTagChars);

  const heroShared: HeroSharedContext = {
    displayName,
    firstName,
    role,
    tagline,
    metaLine,
    status,
    handle,
    hasHeroMedia,
    usedHeroMediaIds,
    mediaPos,
    textAreaLeft,
    textAreaW,
    isCenter,
    titleClassAttr,
    titleSize,
    roleSize,
    metaSize,
    maxTitleChars,
    maxTagChars,
    fonts,
    spacingAttrs,
    makeHeroSlot,
  };

  const galleryHit =
    renderHeroGalleryA(ctx, heroShared) ||
    renderHeroGalleryB(ctx, heroShared) ||
    renderHeroGalleryC(ctx, heroShared);
  if (galleryHit) return galleryHit;

  /* --- Variant: terminal-window --- */
  if (variant === 'terminal-window') {
    const hasOuterOsChrome =
      doc.cardChrome === 'win95-bevel' || doc.cardChrome === 'macos-terminal';
    const topBarH = hasOuterOsChrome ? 0 : 36;
    const height = hasOuterOsChrome ? 186 : 220;
    const yShift = hasOuterOsChrome ? 32 : 0;
    const slot = makeHeroSlot(height, topBarH);
    const blinkStyle = doc.animation.enabled
      ? `@keyframes ${uid}-blink { 0%,49% { opacity: 1; } 50%,100% { opacity: 0; } } .${uid}-cur { animation: ${uid}-blink 1.1s steps(1,end) infinite; }`
      : '';
    const tx = hasHeroMedia && mediaPos === 'left' ? textAreaLeft : 30;
    const innerBar = hasOuterOsChrome
      ? ''
      : `
    <rect x="0" y="0" width="${width}" height="36" fill="${palette.canvasBg}"/>
    <line x1="0" y1="36" x2="${width}" y2="36" stroke="${palette.border}" stroke-width="1"/>
    <circle cx="22" cy="18" r="5.5" fill="#FF5F56"/>
    <circle cx="40" cy="18" r="5.5" fill="#FFBD2E"/>
    <circle cx="58" cy="18" r="5.5" fill="#27C93F"/>
    <text x="${Math.round(width / 2)}" y="22" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11.5">${escapeXml(handle)}@github: ~/readme</text>`;
    const typedText = metaLine ? `$ ${metaLine}` : '';
    const typedFontSize = Math.min(metaSize, 11);
    const typedEstW = Math.min(textAreaW, Math.max(120, Math.round(typedText.length * typedFontSize * 0.62) + 12));
    const typeDefs =
      typedText && doc.animation.enabled
        ? `<clipPath id="${uid}-typeclip"><rect x="${tx}" y="${158 - yShift}" width="0" height="24"><animate attributeName="width" values="0;${typedEstW};${typedEstW};0" keyTimes="0;0.58;0.92;1" dur="5.8s" repeatCount="indefinite"/></rect></clipPath>`
        : '';
    const typingMetaMarkup = typedText
      ? doc.animation.enabled
        ? `<text x="${tx}" y="${174 - yShift}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${typedFontSize}" clip-path="url(#${uid}-typeclip)"><tspan fill="${palette.primary}" font-weight="700">$ </tspan>${escapeXml(metaLine)}</text>
    <rect x="${tx}" y="${163 - yShift}" width="7" height="13" rx="1" fill="${palette.primary}" opacity="0.9">
      <animate attributeName="x" values="${tx};${tx + typedEstW};${tx + typedEstW};${tx}" keyTimes="0;0.58;0.92;1" dur="5.8s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.95;0;0.95" dur="0.9s" repeatCount="indefinite"/>
    </rect>`
        : `<text x="${tx}" y="${174 - yShift}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${typedFontSize}"><tspan fill="${palette.primary}" font-weight="700">$ </tspan>${escapeXml(metaLine)}</text>`
      : '';
    const body = `${innerBar}

    <text x="${tx}" y="${72 - yShift}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="13" font-weight="700">$ whoami --verbose</text>
    <text data-display-text="true"${titleClassAttr} x="${tx}" y="${112 - yShift}" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitDisplayFontSize(displayName, scaledFont(hasHeroMedia ? 25 : 28, doc.typography), textAreaW, doc.typography.fontId, 13)}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
    <text x="${tx}" y="${144 - yShift}" fill="${palette.accent}" font-family="${fonts.mono}" font-size="${Math.min(roleSize, 13.5)}" font-weight="600"${spacingAttrs}>&gt; ${escapeXml(tagline)}</text>
    ${typingMetaMarkup}
    <text x="${tx}" y="${198 - yShift}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="12">$</text>
    <rect class="${uid}-cur" x="${tx + 14}" y="${187 - yShift}" width="8" height="14" rx="1.5" fill="${palette.primary}"/>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${displayName} Terminal Hero`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: `${slot.defs}${typeDefs}`,
        extraStyles: blinkStyle,
        body,
      }),
    };
  }

  /* --- Variant: monochrome-landscape --- */
  if (variant === 'monochrome-landscape') {
    const height = 228;
    const slot = makeHeroSlot(height, 0);
    const isDark = surfaceMode === 'dark';
    const skyTop = isDark ? '#CBD5E1' : '#E2E8F0';
    const skyBot = '#F8FAFC';
    const mtnBack = isDark ? '#1E242D' : '#334155';
    const mtnFront = isDark ? '#0B0E14' : '#0F172A';
    const textX = hasHeroMedia ? textAreaLeft : Math.round(width / 2);
    const anchor = hasHeroMedia ? 'start' : 'middle';

    const extraDefs = `
    <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>
    <linearGradient id="${uid}-river" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#CBD5E1" stop-opacity="0.72"/>
    </linearGradient>
    ${slot.defs}`;

    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-sky)"/>
    <text data-display-text="true"${titleClassAttr} x="${textX}" y="68" text-anchor="${anchor}" fill="#1E293B" font-family="${fonts.mono}" font-size="${scaledFont(23, doc.typography)}" font-weight="700"${spacingAttrs}>Welcome to ${escapeXml(firstName)}&apos;s GitHub</text>
    <text x="${textX}" y="96" text-anchor="${anchor}" fill="#475569" font-family="${fonts.mono}" font-size="14" font-weight="600">&lt;/&gt;  ${escapeXml(compactPhraseNoEllipsis(role, maxTagChars))}</text>
    <path d="M0 150 Q ${Math.round(width * 0.18)} 110, ${Math.round(width * 0.37)} 146 T ${Math.round(width * 0.76)} 132 T ${width} 126 L ${width} ${height} L 0 ${height} Z" fill="${mtnBack}"/>
    <path d="M0 170 Q ${Math.round(width * 0.25)} 138, ${Math.round(width * 0.52)} 164 T ${width} 152 L ${width} ${height} L 0 ${height} Z" fill="${mtnFront}"/>
    <path d="M ${Math.round(width * 0.56)} 150 C ${Math.round(width * 0.49)} 166, ${Math.round(width * 0.67)} 174, ${Math.round(width * 0.54)} 192 C ${Math.round(width * 0.45)} 206, ${Math.round(width * 0.61)} 214, ${Math.round(width * 0.49)} ${height} L ${Math.round(width * 0.56)} ${height} C ${Math.round(width * 0.66)} 214, ${Math.round(width * 0.52)} 206, ${Math.round(width * 0.62)} 192 C ${Math.round(width * 0.73)} 174, ${Math.round(width * 0.55)} 164, ${Math.round(width * 0.61)} 150 Z" fill="url(#${uid}-river)"/>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `Welcome to ${firstName}'s GitHub`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `Welcome to ${firstName}'s GitHub`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs,
        body,
      }),
    };
  }

  /* --- Variant: cyber-hud --- */
  if (variant === 'cyber-hud') {
    const height = 224;
    const slot = makeHeroSlot(height, 26);
    const scanCss = doc.animation.enabled
      ? `@keyframes ${uid}-sweep { 0% { transform: translateX(-140px); } 100% { transform: translateX(${width + 140}px); } } .${uid}-beam { animation: ${uid}-sweep 4.5s linear infinite; }`
      : '';
    const extraDefs = `
    <linearGradient id="${uid}-beam-g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${palette.primary}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </linearGradient>
    ${slot.defs}`;

    const textX = isCenter ? Math.round(width / 2) : textAreaLeft;
    const anchor = isCenter ? 'middle' : 'start';

    const body = `
    <rect class="${uid}-beam" x="0" y="0" width="140" height="${height}" fill="url(#${uid}-beam-g)"/>
    <path d="M 24 44 L 180 44 L 194 30 L ${width - 24} 30" fill="none" stroke="${palette.primary}" stroke-opacity="0.35" stroke-width="1"/>
    <text x="32" y="24" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10.5" letter-spacing="1.8">SYS // ONLINE :: @${escapeXml(handle.toUpperCase())}</text>
    <text x="${width - 32}" y="24" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5">${profile.publicRepos} REPOS · ${dedupeSkills(profile.skills).length} STACK</text>
    <text data-display-text="true"${titleClassAttr} x="${textX}" y="106" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
    <text x="${textX}" y="142" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700"${spacingAttrs}>${escapeXml(tagline)}</text>
    ${metaLine ? `<text x="${textX}" y="176" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
    <line x1="28" y1="${height - 22}" x2="${width - 28}" y2="${height - 22}" stroke="${palette.border}" stroke-dasharray="4 6"/>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${displayName} Cyber HUD`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        bgFill: palette.canvasBg,
        extraDefs,
        extraStyles: scanCss,
        body,
      }),
    };
  }

  /* --- Variant: brutalist-poster --- */
  if (variant === 'brutalist-poster') {
    const height = 216;
    const slot = makeHeroSlot(height, 0);
    const tx = hasHeroMedia && mediaPos === 'left' ? textAreaLeft : 34;
    const badgeInk = pickReadableInk(palette.accent);
    const body = `
    <rect x="22" y="22" width="${width - 40}" height="${height - 40}" rx="4" fill="${palette.primary}"/>
    <rect x="16" y="16" width="${width - 40}" height="${height - 40}" rx="4" fill="${palette.cardBg}" stroke="${palette.text}" stroke-width="2.5"/>
    <rect x="${tx}" y="34" width="124" height="24" rx="2" fill="${palette.accent}"/>
    <text x="${tx + 62}" y="50" text-anchor="middle" fill="${badgeInk}" font-family="${fonts.mono}" font-size="11" font-weight="800">PORTFOLIO</text>
    <text data-display-text="true"${titleClassAttr} x="${tx}" y="106" fill="${palette.text}" font-family="${fonts.display}" font-size="${fitDisplayFontSize(displayName, scaledFont(hasHeroMedia ? 29 : 34, doc.typography), textAreaW, doc.typography.fontId, 13.5)}" font-weight="900"${spacingAttrs}>${escapeXml(displayName)}</text>
    <text x="${tx}" y="138" fill="${palette.text}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700"${spacingAttrs}>${escapeXml(tagline)}</text>
    ${metaLine ? `<text x="${tx}" y="164" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${displayName} Neo-Brutalist Header`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        bgFill: palette.canvasBg,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- Variant: pixel-retro --- */
  if (variant === 'pixel-retro') {
    const height = 218;
    const slot = makeHeroSlot(height, 18);
    const level = Math.min(99, Math.max(10, profile.publicRepos + dedupeSkills(profile.skills).length * 2));
    const xpFill = Math.round(Math.min(1, (level % 25) / 25 + 0.25) * 180);
    const cx = hasHeroMedia ? Math.round(textAreaLeft + textAreaW / 2) : Math.round(width / 2);
    const body = `
    <rect x="18" y="18" width="10" height="10" fill="${palette.primary}"/>
    <rect x="32" y="18" width="10" height="10" fill="${palette.accent}"/>
    <rect x="46" y="18" width="10" height="10" fill="${palette.primary}" opacity="0.5"/>
    <text x="${width - 26}" y="28" text-anchor="end" fill="${palette.accent}" font-family="${fonts.mono}" font-size="12" font-weight="800">LVL ${level} DEV</text>
    <text data-display-text="true"${titleClassAttr} x="${cx}" y="96" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitDisplayFontSize(displayName.toUpperCase(), scaledFont(hasHeroMedia ? 26 : 30, doc.typography), textAreaW, doc.typography.fontId, 12.5)}" font-weight="800"${spacingAttrs}>${escapeXml(displayName.toUpperCase())}</text>
    <text x="${cx}" y="130" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="${roleSize}" font-weight="700">${escapeXml(tagline)}</text>
    <rect x="${cx - 90}" y="152" width="180" height="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.5"/>
    <rect x="${cx - 88}" y="154" width="${xpFill}" height="8" fill="${palette.accent}"/>
    <text x="${cx}" y="188" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">PRESS START · ${escapeXml(compactPhraseNoEllipsis(status || metaLine || `@${handle}`, 40))}</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${displayName} Retro Arcade Header`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        bgFill: palette.canvasBg,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- Variant: minimal-editorial --- */
  if (variant === 'minimal-editorial') {
    const height = 196;
    const slot = makeHeroSlot(height, 0);
    const textX = isCenter ? Math.round(width / 2) : textAreaLeft;
    const anchor = isCenter ? 'middle' : 'start';
    const lineStart = isCenter ? Math.round(width / 2) - 42 : textAreaLeft;
    const body = `
    <text x="${textX}" y="52" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11" font-weight="700" letter-spacing="2.2">${escapeXml(compactPhraseNoEllipsis(role, maxTagChars).toUpperCase())}</text>
    <text data-display-text="true"${titleClassAttr} x="${textX}" y="104" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${fitDisplayFontSize(displayName, scaledFont(hasHeroMedia ? 31 : 36, doc.typography), textAreaW, doc.typography.fontId, 13.5)}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
    <line x1="${lineStart}" y1="124" x2="${lineStart + 84}" y2="124" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="${textX}" y="156" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${metaSize}"${spacingAttrs}>${escapeXml(metaLine || `@${handle}`)}</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${displayName} Editorial Header`,
      usedMediaIds: usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        bgFill: palette.canvasBg,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- Variant: bento-split --- */
  if (variant === 'bento-split') {
    const height = 216;
    const pulseCss = doc.animation.enabled
      ? `@keyframes ${uid}-dot { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } } .${uid}-live { animation: ${uid}-dot 2.2s ease-in-out infinite; }`
      : '';

    if (hasHeroMedia && heroRec) {
      const slot = makeHeroSlot(height, 0);
      const tx = mediaPos === 'left' ? textAreaLeft : 34;
      const body = `
      <circle class="${uid}-live" cx="${tx + 5}" cy="44" r="4" fill="${palette.accent}"/>
      <text x="${tx + 17}" y="48" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(`@${handle} · ${compactPhraseNoEllipsis(status || 'Shipping software', 28)}`, Math.max(180, textAreaW - 24), 11.5, 9.2, 0.58)}">@${escapeXml(handle)} · ${escapeXml(compactPhraseNoEllipsis(status || 'Shipping software', 28))}</text>
      <text data-display-text="true"${titleClassAttr} x="${tx}" y="96" fill="${palette.text}" font-family="${fonts.display}" font-size="${fitDisplayFontSize(displayName, scaledFont(30, doc.typography), textAreaW, doc.typography.fontId, 13.5)}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
      <text x="${tx}" y="130" fill="${palette.primary}" font-family="${fonts.body}" font-size="${roleSize}" font-weight="600"${spacingAttrs}>${escapeXml(tagline)}</text>
      ${metaLine ? `<text x="${tx}" y="160" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
      <text x="${tx}" y="190" fill="${palette.primary}" font-family="${fonts.mono}" font-size="12" font-weight="700">${profile.publicRepos} <tspan fill="${palette.muted}" font-weight="500">Repos</tspan>   ·   <tspan fill="${palette.accent}">${dedupeSkills(profile.skills).length}</tspan> <tspan fill="${palette.muted}" font-weight="500">Skills</tspan></text>
      ${slot.markup}`;

      return {
        kind: 'svg',
        altText: `${displayName} Bento Hero`,
        usedMediaIds: usedHeroMediaIds,
        svg: wrapAnimatedSvgCard({
          uid,
          width,
          height,
          targetHeight: ctx.targetHeight,
          ariaLabel: `${displayName} — ${role}`,
          palette,
          typography: doc.typography,
          animation: doc.animation,
          surfaceMode,
          chrome: doc.cardChrome,
          extraDefs: slot.defs,
          extraStyles: pulseCss,
          body,
        }),
      };
    }

    const rightX = Math.round(width * 0.68);
    const rightW = width - rightX - 24;
    const bentoTag = compactPhraseNoEllipsis(tagline, 64);
    const bentoMeta = compactPhraseNoEllipsis(metaLine, 68);
    const bentoStatus = compactPhraseNoEllipsis(status || 'Shipping software', 26);
    const bentoStatusFont = fitInlineFontSize(bentoStatus, Math.max(110, rightW - 32), 12.5, 9.5, 0.55);
    const body = `
    <text x="34" y="48" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11.5">@${escapeXml(handle)}</text>
    <text data-display-text="true"${titleClassAttr} x="34" y="96" fill="${palette.text}" font-family="${fonts.display}" font-size="${fitDisplayFontSize(displayName, scaledFont(32, doc.typography), Math.max(240, rightX - 54), doc.typography.fontId, 13.5)}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
    <text x="34" y="130" fill="${palette.primary}" font-family="${fonts.body}" font-size="${fitInlineFontSize(bentoTag, Math.max(220, rightX - 54), roleSize, 10, 0.55)}" font-weight="600"${spacingAttrs}>${escapeXml(bentoTag)}</text>
    ${bentoMeta ? `<text x="34" y="164" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(bentoMeta, Math.max(220, rightX - 54), Math.min(metaSize, 11), 9.0, 0.56)}">${escapeXml(bentoMeta)}</text>` : ''}
    <rect x="${rightX}" y="24" width="${rightW}" height="${height - 48}" rx="12" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
    <circle class="${uid}-live" cx="${rightX + 20}" cy="48" r="4.5" fill="${palette.accent}"/>
    <text x="${rightX + 32}" y="52" fill="${palette.text}" font-family="${fonts.mono}" font-size="11" font-weight="700">STATUS</text>
    <text x="${rightX + 18}" y="82" fill="${palette.text}" font-family="${fonts.body}" font-size="${bentoStatusFont}" font-weight="600">${escapeXml(bentoStatus)}</text>
    <line x1="${rightX + 18}" y1="104" x2="${rightX + rightW - 18}" y2="104" stroke="${palette.border}"/>
    <text x="${rightX + 18}" y="132" fill="${palette.primary}" font-family="${fonts.mono}" font-size="20" font-weight="800">${profile.publicRepos}</text>
    <text x="${rightX + 18}" y="150" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.5">Public Repos</text>
    <text x="${rightX + Math.round(rightW / 2) + 8}" y="132" fill="${palette.accent}" font-family="${fonts.mono}" font-size="20" font-weight="800">${dedupeSkills(profile.skills).length}</text>
    <text x="${rightX + Math.round(rightW / 2) + 8}" y="150" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.5">Core Skills</text>`;

    return {
      kind: 'svg',
      altText: `${displayName} Bento Hero`,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${displayName} — ${role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraStyles: pulseCss,
        body,
      }),
    };
  }

  /* --- Default Variant: aurora-wave --- */
  const height = 220;
  const slot = makeHeroSlot(height, 0);
  const textX = isCenter ? Math.round(width / 2) : textAreaLeft;
  const anchor = isCenter ? 'middle' : 'start';
  const waveCss = doc.animation.enabled
    ? `@keyframes ${uid}-wv { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-18px); } } .${uid}-wave { animation: ${uid}-wv 7s ease-in-out infinite; }`
    : '';

  const body = `
  <rect x="0" y="0" width="${width}" height="4" fill="url(#${uid}-grad)"/>
  <path class="${uid}-wave" d="M -20 ${height - 34} Q ${Math.round(width * 0.28)} ${height - 62}, ${Math.round(width * 0.55)} ${height - 32} T ${width + 40} ${height - 42} L ${width + 40} ${height + 10} L -20 ${height + 10} Z" fill="url(#${uid}-grad)" opacity="0.18"/>
  <text x="${textX}" y="48" text-anchor="${anchor}" fill="${palette.accent}" font-family="${fonts.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">${escapeXml(status ? `● ${status.toUpperCase()}` : `@${handle.toUpperCase()}`)}</text>
  <text data-display-text="true"${titleClassAttr} x="${textX}" y="102" text-anchor="${anchor}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize}" font-weight="800"${spacingAttrs}>${escapeXml(displayName)}</text>
  <text x="${textX}" y="138" text-anchor="${anchor}" fill="${palette.primary}" font-family="${fonts.body}" font-size="${roleSize}" font-weight="600"${spacingAttrs}>${escapeXml(tagline)}</text>
  ${metaLine ? `<text x="${textX}" y="170" text-anchor="${anchor}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${metaSize}">${escapeXml(metaLine)}</text>` : ''}
  ${slot.markup}`;

  return {
    kind: 'svg',
    altText: `${displayName} Profile Banner`,
    usedMediaIds: usedHeroMediaIds,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: `${displayName} — ${role}`,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraDefs: slot.defs,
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
  const items = collectSocialLinks(profile, palette, doc.emailVisibility ?? 'contact-link');
  const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';

  if (items.length === 0) {
    return {
      kind: 'markdown',
      markdown: '',
      altText: 'Social Links',
    };
  }

  if (widget.variant === 'glow-dock') {
    const dockItems = items.slice(0, 4);
    const padX = 20;
    const gap = 12;
    const isNarrowDock = ctx.width < 560;
    const cols = isNarrowDock ? Math.min(2, dockItems.length) : Math.max(1, dockItems.length);
    const rows = Math.ceil(dockItems.length / cols);
    const pillH = isNarrowDock ? 42 : 44;
    const maxPillW = Math.floor((ctx.width - padX * 2 - gap * (cols - 1)) / cols);
    const pillW = isNarrowDock ? maxPillW : Math.min(182, maxPillW);
    const totalRowW = cols * pillW + (cols - 1) * gap;
    const startX = Math.round((ctx.width - totalRowW) / 2);
    const height = isNarrowDock ? 18 + rows * pillH + (rows - 1) * gap + 18 : 74;
    const startY = Math.round((height - (rows * pillH + (rows - 1) * gap)) / 2);
    const dockColors = [palette.primary, palette.accent, '#FB7185', '#34D399'];
    const fontFam =
      doc.typography.fontId === 'developer-mono'
        ? "'JetBrains Mono', monospace"
        : 'Inter, Segoe UI, sans-serif';
    const pillsSvg = dockItems
      .map((item, idx) => {
        const col = idx % cols;
        const rw = Math.floor(idx / cols);
        const x = startX + col * (pillW + gap);
        const y = startY + rw * (pillH + gap);
        const c = dockColors[idx % dockColors.length];
        const label = compactPhraseNoEllipsis(item.label, Math.max(10, Math.floor((pillW - 32) / 6.8)));
        const estContentW = 14 + label.length * 7.4;
        const dotX = Math.round(x + Math.max(16, (pillW - estContentW) / 2 + 4));
        const textX = dotX + 12;
        const cy = y + Math.round(pillH / 2);
        return `
      <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="${Math.round(pillH / 2)}" fill="${palette.canvasBg}" stroke="${c}" stroke-opacity="0.72" stroke-width="1.4"/>
      <circle cx="${dotX}" cy="${cy}" r="5" fill="${c}" fill-opacity="0.9"/>
      <text x="${textX}" y="${cy + 4.5}" fill="${palette.text}" font-family="${fontFam}" font-size="12.5" font-weight="700">${escapeXml(label)}</text>`;
      })
      .join('');
    return {
      kind: 'svg',
      altText: 'Social Action Dock',
      href: sanitizeHref(dockItems[0]?.href, { allowMailto: true }) || undefined,
      svg: wrapAnimatedSvgCard({
        uid: ctx.uid,
        width: ctx.width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Social Action Dock',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode: ctx.surfaceMode,
        chrome: doc.cardChrome,
        body: pillsSvg,
      }),
    };
  }

  if (widget.variant === 'minimal-links') {
    const links = items
      .map((item) => {
        const safe = sanitizeHref(item.href, { allowMailto: true });
        return safe
          ? `<a href="${escapeXml(safe)}" target="_blank" rel="noopener noreferrer"><strong>${escapeXml(item.label)}</strong></a>`
          : `<strong>${escapeXml(item.label)}</strong>`;
      })
      .join(' &nbsp;·&nbsp; ');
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
      const safe = sanitizeHref(item.href, { allowMailto: true });
      return safe
        ? `  <a href="${escapeXml(safe)}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${escapeXml(item.label)}" /></a>`
        : `  <img src="${url}" alt="${escapeXml(item.label)}" />`;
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

  const hasHeroWidget = doc.rows.some((r) => r.slots.some((s) => s.type === 'hero'));
  const facts: Array<{ k: string; v: string }> = [
    !hasHeroWidget ? { k: 'ROLE', v: role } : null,
    profile.focusArea.trim() ? { k: 'FOCUS', v: profile.focusArea.trim() } : null,
    education ? { k: 'EDUCATION', v: education } : null,
    !hasHeroWidget && profile.location.trim() ? { k: 'LOCATION', v: profile.location.trim() } : null,
    status ? { k: 'STATUS', v: status } : null,
    hasHeroWidget && profile.publicRepos > 0
      ? { k: 'REPOS', v: `${profile.publicRepos} public repositories` }
      : null,
  ].filter((f): f is { k: string; v: string } => Boolean(f));

  const padX = width >= 500 ? 28 : 20;
  const bodyFont = scaledFont(width >= 500 ? 13.5 : 12.5, doc.typography);
  const lineH = lineAdvance(bodyFont, doc.typography);
  const headingSize = scaledFont(16, doc.typography);

  /* --- Variant: sweeping-header-bio (User's h-about.svg sweeping light bar + bio) --- */
  if (variant === 'sweeping-header-bio') {
    const bioLines = wrapTextLines(bioText, width - padX * 2, bodyFont, doc.typography, 5);
    const bodyStartY = 82;
    const chipsY = bodyStartY + bioLines.length * lineH + 14;
    const height = Math.max(176, Math.round(chipsY + 34));
    const bioSvg = bioLines
      .map(
        (line, i) =>
          `<text x="${padX}" y="${bodyStartY + i * lineH}" fill="${palette.text}" font-family="${fonts.body}" font-size="${bodyFont}"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');
    const extraDefs = `
    <linearGradient id="${uid}-swbar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="100%" stop-color="${palette.accent}"/>
    </linearGradient>
    <linearGradient id="${uid}-swbeam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${palette.primary}" stop-opacity="1"/>
      <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/>
    </linearGradient>`;
    const body = `
    <rect x="0" y="0" width="${width}" height="52" fill="${palette.canvasBg}" fill-opacity="0.72"/>
    <rect x="0" y="0" width="6" height="52" fill="url(#${uid}-swbar)"/>
    <rect x="-140" y="49" width="140" height="3" fill="url(#${uid}-swbeam)">
      ${doc.animation.enabled ? `<animate attributeName="x" values="-140;${width}" dur="4.4s" repeatCount="indefinite"/>` : ''}
    </rect>
    <text data-display-text="true" x="${padX}" y="33" fill="${palette.text}" font-family="${fonts.display}" font-size="${headingSize}" font-weight="700">${escapeXml(heading)}</text>
    <text x="${width - padX}" y="32" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">${escapeXml(compactPhraseNoEllipsis(role, 42))}</text>
    ${bioSvg}
    <text x="${padX}" y="${chipsY}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10" font-weight="700">${escapeXml(compactPhraseNoEllipsis(facts.slice(0, 2).map((f) => `${f.k}: ${compactPhraseNoEllipsis(f.v, 22)}`).join('   ·   '), Math.max(36, Math.floor((width - padX * 2) / 5.7))))}</text>`;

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
        body,
      }),
    };
  }

  /* --- Variant: passport-stamp --- */
  if (variant === 'passport-stamp') {
    const bioLines = wrapTextLines(bioText, width - padX * 2 - 92, bodyFont, doc.typography, 4);
    const height = Math.max(176, Math.round(76 + bioLines.length * lineH + 44));
    const bioSvg = bioLines
      .map(
        (line, i) =>
          `<text x="${padX}" y="${78 + i * lineH}" fill="${palette.text}" font-family="${fonts.body}" font-size="${bodyFont}"${spacingAttrs}>${escapeXml(line)}</text>`
      )
      .join('\n    ');
    const sx = width - 64;
    const sy = Math.round(height / 2) + 8;
    const body = `
    <text x="${padX}" y="34" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11" font-weight="800" letter-spacing="1.8">PASSPORT // ${escapeXml(heading.toUpperCase())}</text>
    <line x1="${padX}" y1="46" x2="${width - padX}" y2="46" stroke="${palette.border}" stroke-dasharray="4 3"/>
    ${bioSvg}
    <circle cx="${sx}" cy="${sy}" r="34" fill="none" stroke="${palette.accent}" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="5 3"/>
    <text x="${sx}" y="${sy - 4}" text-anchor="middle" fill="${palette.accent}" font-family="${fonts.mono}" font-size="9" font-weight="800">VERIFIED</text>
    <text x="${sx}" y="${sy + 10}" text-anchor="middle" fill="${palette.accent}" font-family="${fonts.mono}" font-size="9" font-weight="700">2026</text>
    <text x="${padX}" y="${height - 18}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">P&lt;DEV&lt;&lt;${escapeXml(displayName.toUpperCase().replace(/\s+/g, '&lt;').slice(0, 26))}</text>`;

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
    <text x="${padX + 94}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(f.v, Math.max(20, Math.floor((width - padX * 2 - 96) / 6.5))), Math.max(120, width - padX * 2 - 98), 11.5, 9.2, 0.58)}">${escapeXml(compactPhraseNoEllipsis(f.v, Math.max(20, Math.floor((width - padX * 2 - 96) / 6.5))))}</text>`;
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
        chrome: doc.cardChrome,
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

    const footerMax = Math.max(28, Math.floor((width - padX * 2) / 6.3));
    const footerParts = facts.slice(0, 3).map((f) => compactPhraseNoEllipsis(f.v, 22));
    let footerSummary = footerParts.join('  ·  ');
    if (footerSummary.length > footerMax) {
      footerSummary = footerParts.slice(0, 2).join('  ·  ');
    }
    if (footerSummary.length > footerMax) {
      footerSummary = compactPhraseNoEllipsis(footerParts[0] || '', footerMax);
    }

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
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  /* --- Default Variant: editorial-card (2-col on full width, stacked on split slots) --- */
  const isWide = width >= 680;
  const bioColW = isWide ? Math.round(width * 0.56) - padX : width - padX * 2;
  const bioLines = wrapTextLines(bioText, bioColW, bodyFont, doc.typography, isWide ? 7 : 6);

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
    <text x="${rightX + 94}" y="${y}" fill="${palette.text}" font-family="${fonts.body}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(f.v, Math.max(18, Math.floor((rightW - 102) / 6.3))), Math.max(100, rightW - 104), 12, 9.5, 0.54)}">${escapeXml(compactPhraseNoEllipsis(f.v, Math.max(18, Math.floor((rightW - 102) / 6.3))))}</text>`;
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
        chrome: doc.cardChrome,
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
    <text x="${padX + 14}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(`${f.k}: ${compactPhraseNoEllipsis(f.v, Math.max(18, Math.floor((width - padX * 2 - 68) / 6.1)))}`, Math.max(140, width - padX * 2 - 20), 11, 9.0, 0.58)}"><tspan fill="${palette.text}" font-weight="700">${escapeXml(f.k)}:</tspan> ${escapeXml(compactPhraseNoEllipsis(f.v, Math.max(18, Math.floor((width - padX * 2 - 68) / 6.1))))}</text>`;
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
      chrome: doc.cardChrome,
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
    profile.focusArea.trim() || profile.skills.slice(0, 2).join(', ') || 'Full-Stack Engineering';
  const latestProject = profile.projects[0]?.name || 'Open-Source Tools';
  const location = profile.location.trim() || 'Remote Worldwide';
  const heading = widget.title?.trim() || 'Currently Building';

  const padX = width >= 500 ? 26 : 20;
  const statusVariant = widget.variant || 'beacon-card';

  /* --- Variant: fact-pills (User's facts.svg 4 colored-dot rounded pills) --- */
  const hasHeroWidget = doc.rows.some((r) => r.slots.some((s) => s.type === 'hero'));
  const distinctBaseLabel = hasHeroWidget
    ? `${profile.publicRepos} Public Repos`
    : location;
  const distinctBaseKey = hasHeroWidget ? 'REPOS' : 'BASE';
  if (statusVariant === 'fact-pills') {
    const facts4 = [
      { label: distinctBaseLabel, color: '#22D3EE' },
      { label: resolveDropdownValue(profile.educationPreset, profile.educationCustom) || 'Software Engineer', color: '#A78BFA' },
      { label: focus, color: '#F472B6' },
      { label: status, color: '#34D399' },
    ];
    const isWideRow = width >= 680;
    const cols = isWideRow ? 4 : 2;
    const gap = 12;
    const pillW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
    const pillH = 40;
    const height = isWideRow ? 68 : 118;
    const pillsSvg = facts4
      .map((f, idx) => {
        const col = idx % cols;
        const rw = Math.floor(idx / cols);
        const x = padX + col * (pillW + gap);
        const y = 14 + rw * (pillH + 10);
        const pillLabel = compactPhraseNoEllipsis(f.label, Math.max(16, Math.floor((pillW - 34) / 6.0)));
      const pillFont = fitInlineFontSize(pillLabel, Math.max(84, pillW - 36), 11.5, 9.0, 0.54);
      return `
      <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="20" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1.1"/>
      <circle cx="${x + 18}" cy="${y + 20}" r="4.2" fill="${f.color}"/>
      <text x="${x + 30}" y="${y + 24.5}" fill="${palette.text}" font-family="${fonts.body}" font-size="${pillFont}" font-weight="600">${escapeXml(pillLabel)}</text>`;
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
        body: pillsSvg,
      }),
    };
  }

  /* --- Variant: terminal-htop / flight-board / quest-tracker --- */
  if (statusVariant === 'terminal-htop' || statusVariant === 'flight-board' || statusVariant === 'quest-tracker') {
    const height = 196;
    const rowsData = [
      { k: statusVariant === 'flight-board' ? 'GATE' : statusVariant === 'quest-tracker' ? 'QUEST' : 'AVAIL', v: status, pct: 0.92, c: palette.accent },
      { k: statusVariant === 'flight-board' ? 'DEST' : statusVariant === 'quest-tracker' ? 'CLASS' : 'FOCUS', v: focus, pct: 0.84, c: palette.primary },
      { k: statusVariant === 'flight-board' ? 'CARGO' : statusVariant === 'quest-tracker' ? 'LOOT' : 'BUILD', v: latestProject, pct: 0.76, c: palette.accent },
      { k: statusVariant === 'flight-board' ? 'ORIGIN' : statusVariant === 'quest-tracker' ? 'RANK' : distinctBaseKey, v: distinctBaseLabel, pct: 0.68, c: palette.primary },
    ];
    const itemsSvg = rowsData
      .map((r, i) => {
        const y = 62 + i * 31;
        if (statusVariant === 'terminal-htop') {
          const barW = Math.max(52, Math.round((width - padX * 2) * 0.24));
          const barX = width - padX - barW;
          const valMax = Math.max(20, Math.floor((barX - padX - 60) / 6.2));
          return `
        <text x="${padX}" y="${y}" fill="${r.c}" font-family="${fonts.mono}" font-size="11" font-weight="700">${r.k.padEnd(6, ' ')}</text>
        <text x="${padX + 52}" y="${y}" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(r.v, valMax), Math.max(110, barX - padX - 58), 10.5, 8.8, 0.58)}">${escapeXml(compactPhraseNoEllipsis(r.v, valMax))}</text>
        <rect x="${barX}" y="${y - 9}" width="${barW}" height="9" rx="3" fill="${palette.canvasBg}" stroke="${palette.border}"/>
        <rect x="${barX + 1}" y="${y - 8}" width="${Math.round((barW - 2) * r.pct)}" height="7" rx="2" fill="${r.c}"/>`;
        }
        if (statusVariant === 'flight-board') {
          return `
        <rect x="${padX}" y="${y - 14}" width="64" height="20" rx="3" fill="${palette.canvasBg}" stroke="${palette.border}"/>
        <text x="${padX + 32}" y="${y}" text-anchor="middle" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10" font-weight="800">${r.k}</text>
        <text x="${padX + 76}" y="${y}" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(r.v, Math.max(18, Math.floor((width - padX * 2 - 80) / 6.4))), Math.max(120, width - padX * 2 - 82), 11.5, 9.2, 0.58)}" font-weight="600">${escapeXml(compactPhraseNoEllipsis(r.v, Math.max(18, Math.floor((width - padX * 2 - 80) / 6.4))))}</text>`;
        }
        return `
        <polygon points="${padX + 6},${y - 8} ${padX + 12},${y - 4} ${padX + 6},${y} ${padX},${y - 4}" fill="${r.c}"/>
        <text x="${padX + 20}" y="${y}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5" font-weight="700">${r.k}:</text>
        <text x="${padX + 74}" y="${y}" fill="${palette.text}" font-family="${fonts.body}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(r.v, Math.max(18, Math.floor((width - padX * 2 - 78) / 6.3))), Math.max(120, width - padX * 2 - 80), 12, 9.2, 0.55)}" font-weight="600">${escapeXml(compactPhraseNoEllipsis(r.v, Math.max(18, Math.floor((width - padX * 2 - 78) / 6.3))))}</text>`;
      })
      .join('');
    const body = `
    <text data-display-text="true" x="${padX}" y="34" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <line x1="${padX}" y1="44" x2="${width - padX}" y2="44" stroke="${palette.border}"/>
    ${itemsSvg}`;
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

  const pulseCss = doc.animation.enabled
    ? `@keyframes ${uid}-ping { 0% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(2.6); opacity: 0; } } .${uid}-ring { transform-box: fill-box; transform-origin: center; animation: ${uid}-ping 2.2s ease-out infinite; }`
    : '';

  if (width >= 680) {
    const height = 148;
    const colW = Math.floor((width - padX * 2) / 3);
    const cards = [
      { k: 'AVAILABILITY', v: status, color: palette.accent },
      { k: 'CURRENT FOCUS', v: focus, color: palette.primary },
      { k: 'ACTIVE BUILD', v: hasHeroWidget ? latestProject : `${latestProject} · ${location}`, color: palette.text },
    ];

    const cellsSvg = cards
      .map((c, i) => {
        const x = padX + i * colW;
        const cellVal = compactPhraseNoEllipsis(c.v, 28);
    return `
    ${i > 0 ? `<line x1="${x - 10}" y1="62" x2="${x - 10}" y2="124" stroke="${palette.border}"/>` : ''}
    <text x="${x}" y="80" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="1">${c.k}</text>
    <text x="${x}" y="108" fill="${c.color}" font-family="${fonts.body}" font-size="${fitInlineFontSize(cellVal, Math.max(120, colW - 20), scaledFont(13.5, doc.typography), 10, 0.55)}" font-weight="700"${spacingAttrs}>${escapeXml(cellVal)}</text>`;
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
        chrome: doc.cardChrome,
        extraStyles: pulseCss,
        body,
      }),
    };
  }

  // Compact / Half / Narrow card — evenly distributes all 4 tiles across the equalized row height
  const narrowPadX = 24;
  const height = Math.max(248, Math.round(ctx.targetHeight ?? 248));
  const maxChars = Math.max(22, Math.floor((width - narrowPadX * 2 - 32) / 6.8));
  const rows = [
    { k: 'STATUS', v: status, color: palette.accent },
    { k: 'FOCUS', v: focus, color: palette.primary },
    { k: 'BUILDING', v: latestProject, color: palette.text },
    { k: distinctBaseKey, v: distinctBaseLabel, color: palette.muted },
  ];

  const listTop = 62;
  const listBottom = height - 20;
  const slotGap = 9;
  const tileH = Math.max(
    34,
    Math.floor((listBottom - listTop - slotGap * (rows.length - 1)) / rows.length)
  );

  const rowsSvg = rows
    .map((r, idx) => {
      const y = listTop + idx * (tileH + slotGap);
      const labelY = y + Math.round(tileH * 0.37);
      const valueY = y + Math.round(tileH * 0.77);
      return `
  <rect x="${narrowPadX}" y="${y}" width="${width - narrowPadX * 2}" height="${tileH}" rx="8" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
  <text x="${narrowPadX + 16}" y="${labelY}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="9.5" font-weight="700" letter-spacing="0.8">${r.k}</text>
  <text x="${narrowPadX + 16}" y="${valueY}" fill="${r.color}" font-family="${fonts.body}" font-size="${fitInlineFontSize(compactPhraseNoEllipsis(r.v, maxChars), Math.max(120, width - narrowPadX * 2 - 32), scaledFont(12, doc.typography), 9.2, 0.55)}" font-weight="600"${spacingAttrs}>${escapeXml(compactPhraseNoEllipsis(r.v, maxChars))}</text>`;
    })
    .join('');

  const body = `
  <circle class="${uid}-ring" cx="${narrowPadX + 7}" cy="32" r="4.5" fill="${palette.accent}"/>
  <circle cx="${narrowPadX + 7}" cy="32" r="4" fill="${palette.accent}"/>
  <text x="${narrowPadX + 22}" y="37" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
  <line x1="${narrowPadX}" y1="50" x2="${width - narrowPadX}" y2="50" stroke="${palette.border}"/>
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
      chrome: doc.cardChrome,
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

  // Uploaded photo, banner, or animated GIF with crop/pan/zoom, framing, and equal-height support
  if (widget.mediaAssetId && mediaMap[widget.mediaAssetId]) {
    const rec = mediaMap[widget.mediaAssetId];
    const isGif = rec.ref.mimeType === 'image/gif';
    const frameStyle = rec.ref.frameStyle ?? 'rounded';
    const caption = widget.customText?.trim();

    // Full-width unframed animated GIFs emit native <img> so GitHub Camo plays large GIFs smoothly
    if (isGif && width >= 700 && frameStyle === 'none' && (rec.ref.crop?.zoom ?? 1) === 1) {
      const assetPath = buildAssetZipPath(rec.ref);
      const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';
      const lines = [
        `<p align="${alignAttr}">`,
        `  <img src="./${assetPath}" alt="${escapeXml(rec.ref.altText || 'Custom GIF')}" width="100%" />`,
        `</p>`,
      ];
      if (caption) {
        lines.push(`<p align="${alignAttr}"><sub>${escapeXml(caption)}</sub></p>`);
      }
      return {
        kind: 'markdown',
        markdown: lines.join('\n'),
        altText: rec.ref.altText || 'Custom GIF',
        usedMediaIds: [widget.mediaAssetId],
      };
    }

    const pad = width >= 500 ? 18 : 14;
    const innerW = width - pad * 2;
    const aspect = rec.ref.crop?.aspect ?? (width >= 680 ? '16:9' : '1:1');

    let targetInnerH = Math.round(innerW * 0.56);
    if (aspect === '1:1') targetInnerH = Math.min(innerW, 280);
    else if (aspect === '4:5') targetInnerH = Math.min(Math.round(innerW * 1.15), 320);
    else if (aspect === '16:9') targetInnerH = Math.round(innerW * (9 / 16));
    else if (aspect === '21:9') targetInnerH = Math.round(innerW * (9 / 21));
    else if (rec.ref.width && rec.ref.height) {
      targetInnerH = Math.max(
        150,
        Math.min(340, Math.round(innerW * (rec.ref.height / rec.ref.width)))
      );
    }

    const captionSpace = caption && frameStyle !== 'polaroid' ? 24 : 0;
    const naturalHeight = Math.max(180, targetInnerH + pad * 2 + captionSpace);
    const finalHeight =
      ctx.targetHeight && ctx.targetHeight > naturalHeight
        ? Math.round(ctx.targetHeight)
        : naturalHeight;
    const boxH = Math.max(120, finalHeight - pad * 2 - captionSpace);

    const framed = buildFramedSvgMedia({
      clipId: `${uid}-mb`,
      rec,
      x: pad,
      y: pad,
      w: innerW,
      h: boxH,
      palette,
      uid,
      caption,
      fontMono: fonts.mono,
    });

    const captionMarkup =
      caption && frameStyle !== 'polaroid'
        ? `<text x="${Math.round(width / 2)}" y="${finalHeight - 10}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">${escapeXml(compactPhraseNoEllipsis(caption, 64))}</text>`
        : '';

    return {
      kind: 'svg',
      altText: rec.ref.altText || 'Custom Media',
      usedMediaIds: [widget.mediaAssetId],
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height: finalHeight,
        targetHeight: ctx.targetHeight,
        contentFillsHeight: true,
        ariaLabel: rec.ref.altText || 'Custom Media',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: framed.defs,
        body: `${framed.markup}\n${captionMarkup}`,
      }),
    };
  }

  const variant = widget.variant || 'wave-cta';
  const message =
    widget.customText?.trim() ||
    status ||
    "Thanks for visiting — let's build something remarkable together.";

  /* --- Variant: triple-wave-ocean (User's footer.svg 3-layer animated sinusoidal waves) --- */
  if (variant === 'triple-wave-ocean') {
    const height = 136;
    const wavePathA = `M0,66 C${Math.round(width * 0.15)},40 ${Math.round(width * 0.35)},92 ${Math.round(width * 0.5)},66 C${Math.round(width * 0.65)},40 ${Math.round(width * 0.85)},92 ${width},66 C${Math.round(width * 1.15)},40 ${Math.round(width * 1.35)},92 ${width * 1.5},66 C${Math.round(width * 1.65)},40 ${Math.round(width * 1.85)},92 ${width * 2},66 V${height} H0 Z`;
    const wavePathB = `M0,78 C${Math.round(width * 0.15)},56 ${Math.round(width * 0.35)},100 ${Math.round(width * 0.5)},78 C${Math.round(width * 0.65)},56 ${Math.round(width * 0.85)},100 ${width},78 C${Math.round(width * 1.15)},56 ${Math.round(width * 1.35)},100 ${width * 1.5},78 C${Math.round(width * 1.65)},56 ${Math.round(width * 1.85)},100 ${width * 2},78 V${height} H0 Z`;
    const wavePathC = `M0,92 C${Math.round(width * 0.15)},74 ${Math.round(width * 0.35)},110 ${Math.round(width * 0.5)},92 C${Math.round(width * 0.65)},74 ${Math.round(width * 0.85)},110 ${width},92 C${Math.round(width * 1.15)},74 ${Math.round(width * 1.35)},110 ${width * 1.5},92 C${Math.round(width * 1.65)},74 ${Math.round(width * 1.85)},110 ${width * 2},92 V${height} H0 Z`;
    const waveInk = pickReadableInk(palette.primary);
    const body = `
    <path d="${wavePathA}" fill="${palette.accent}" opacity="0.3">
      ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="0 0;-420 0;0 0" dur="10s" repeatCount="indefinite"/>` : ''}
    </path>
    <path d="${wavePathB}" fill="${palette.primary}" opacity="0.48">
      ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="-280 0;0 0;-280 0" dur="13s" repeatCount="indefinite"/>` : ''}
    </path>
    <path d="${wavePathC}" fill="${palette.primary}" opacity="0.9">
      ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="0 0;-340 0;0 0" dur="16s" repeatCount="indefinite"/>` : ''}
    </path>
    <text x="${Math.round(width / 2)}" y="118" text-anchor="middle" fill="${waveInk}" font-family="${fonts.display}" font-size="${fitInlineFontSize(trimToCleanSentence(message, Math.max(28, Math.floor(width / 9.2))), width - 48, scaledFont(13.5, doc.typography), 10.5, 0.56)}" font-weight="700"${spacingAttrs}>${escapeXml(trimToCleanSentence(message, Math.max(28, Math.floor(width / 9.2))))}</text>`;

    return {
      kind: 'svg',
      altText: 'Animated Wave Footer',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Animated Wave Footer',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  /* --- Variant: marquee-ticker (Scrolling high-contrast ribbon ticker) --- */
  if (variant === 'marquee-ticker') {
    const height = 74;
    const cx = Math.round(width / 2);
    const itemsLine = (profile.skills.slice(0, 6).join('  ✦  ') || 'TypeScript  ✦  React  ✦  Node.js') + `  ✦  ${compactPhraseNoEllipsis(message, 40)}`;
    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="${palette.primary}"/>
    <text x="${cx}" y="42" text-anchor="middle" fill="${pickReadableInk(palette.primary)}" font-family="${fonts.mono}" font-size="13.5" font-weight="800" letter-spacing="1.0">${escapeXml(itemsLine)}${doc.animation.enabled ? `<animate attributeName="x" values="${cx - 48};${cx + 48};${cx - 48}" dur="12s" repeatCount="indefinite"/>` : ''}</text>`;
    return {
      kind: 'svg',
      altText: 'Skills & Message Ticker',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Skills & Message Ticker',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  /* --- Variant: cyber-footer --- */
  if (variant === 'cyber-footer') {
    const height = 152;
    const cx = Math.round(width / 2);
    const maxFooterChars = Math.max(20, Math.floor((width - 64) / 6.8));
    const body = `
    <path d="M 32 76 L ${cx - 64} 76 M ${cx + 64} 76 L ${width - 32} 76 M 96 46 L ${cx - 48} 76 L 96 106 M ${width - 96} 46 L ${cx + 48} 76 L ${width - 96} 106" stroke="${palette.primary}" stroke-opacity="0.4" stroke-width="1.5" fill="none"/>
    <circle cx="${cx}" cy="74" r="34" fill="none" stroke="${palette.primary}" stroke-width="2" stroke-dasharray="6 4"/>
    <text x="${cx}" y="82" text-anchor="middle" fill="${palette.text}" font-family="${fonts.mono}" font-size="20" font-weight="800">&lt;/&gt;</text>
    <text x="${cx}" y="134" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.mono}" font-size="11">@${escapeXml(handle)} · ${escapeXml(trimToCleanSentence(message, maxFooterChars))}</text>`;

    return {
      kind: 'svg',
      altText: 'Footer Visual Banner',
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Footer Visual Banner',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        bgFill: palette.canvasBg,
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
        targetHeight: ctx.targetHeight,
        ariaLabel: 'Quote Banner',
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        body,
      }),
    };
  }

  /* --- Default Variant: wave-cta / framed-media --- */
  const height = 104;
  const waveInk = pickReadableInk(palette.primary);
  const waveCss = doc.animation.enabled
    ? `@keyframes ${uid}-cta-w { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-16px); } } .${uid}-cta-wv { animation: ${uid}-cta-w 6s ease-in-out infinite; }`
    : '';
  const body = `
  <path class="${uid}-cta-wv" d="M -20 52 Q ${Math.round(width * 0.28)} 22, ${Math.round(width * 0.56)} 54 T ${width + 40} 46 L ${width + 40} ${height + 10} L -20 ${height + 10} Z" fill="url(#${uid}-grad)" opacity="0.86"/>
  <text x="${Math.round(width / 2)}" y="68" text-anchor="middle" fill="${waveInk}" font-family="${fonts.display}" font-size="${fitInlineFontSize(trimToCleanSentence(message, Math.max(28, Math.floor(width / 9.8))), width - 48, scaledFont(13.5, doc.typography), 10.5, 0.56)}" font-weight="700"${spacingAttrs}>${escapeXml(trimToCleanSentence(message, Math.max(28, Math.floor(width / 9.8))))}</text>`;

  return {
    kind: 'svg',
    altText: 'Footer Banner',
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight: ctx.targetHeight,
      ariaLabel: 'Footer Banner',
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      extraStyles: waveCss,
      body,
    }),
  };
}