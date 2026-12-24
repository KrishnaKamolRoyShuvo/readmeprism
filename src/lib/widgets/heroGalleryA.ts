import { pickReadableInk } from '../colorContrast';
import {
  compactPhraseNoEllipsis,
  escapeXml,
  fitDisplayFontSize,
  fitInlineFontSize,
  formatTechTileLabel,
  scaledFont,
  wrapAnimatedSvgCard,
  type FontStack,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

export interface HeroSharedContext {
  displayName: string;
  firstName: string;
  role: string;
  tagline: string;
  metaLine: string;
  status: string;
  handle: string;
  hasHeroMedia: boolean;
  usedHeroMediaIds?: string[];
  mediaPos: 'left' | 'right';
  textAreaLeft: number;
  textAreaW: number;
  isCenter: boolean;
  titleClassAttr: string;
  titleSize: number;
  roleSize: number;
  metaSize: number;
  maxTitleChars: number;
  maxTagChars: number;
  fonts: FontStack;
  spacingAttrs: string;
  makeHeroSlot: (cardHeight: number, topOffset?: number) => { defs: string; markup: string };
}

export function renderHeroGalleryA(
  ctx: WidgetRenderContext,
  s: HeroSharedContext
): WidgetRenderOutput | null {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const variant = widget.variant || '';

  /* --- 1. creator-midnight (User's own signature GitHub profile hero) --- */
  if (variant === 'creator-midnight') {
    const height = 246;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 36;
    const pulseCss = doc.animation.enabled
      ? `@keyframes ${uid}-cmpulse { 0% { transform: scale(1); opacity: 0.85; } 100% { transform: scale(2.3); opacity: 0; } } .${uid}-cm-ring { transform-box: fill-box; transform-origin: center; animation: ${uid}-cmpulse 2.2s ease-out infinite; }`
      : '';
    const extraDefs = `
    <linearGradient id="${uid}-cm-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palette.canvasBg}"/>
      <stop offset="55%" stop-color="${palette.cardBg}"/>
      <stop offset="100%" stop-color="${palette.canvasBg}"/>
    </linearGradient>
    <pattern id="${uid}-cm-dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${palette.muted}" fill-opacity="0.16"/>
    </pattern>
    <radialGradient id="${uid}-cm-glow" cx="78%" cy="46%" r="42%">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.22"/>
      <stop offset="60%" stop-color="${palette.accent}" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="${palette.canvasBg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-cm-bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="65%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </linearGradient>
    ${slot.defs}`;

    const badgeText = compactPhraseNoEllipsis((s.status || 'OPEN TO FULL-TIME ROLES').toUpperCase(), 30);
    const badgeW = Math.max(150, badgeText.length * 7.2 + 34);
    const cmdText = compactPhraseNoEllipsis(
      `whoami  //  @${s.handle}  ·  ${profile.publicRepos} repos  ·  ${profile.skills.length} tools`,
      s.maxTagChars
    );
    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-cm-bg)"/>
    <rect x="0" y="0" width="${Math.round(width * 0.65)}" height="${height}" fill="url(#${uid}-cm-dots)"/>
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-cm-glow)"/>
    <line x1="20" y1="1.5" x2="${width - 20}" y2="1.5" stroke="url(#${uid}-cm-bar)" stroke-opacity="0.65" stroke-width="1.5"/>
    <rect x="${tx}" y="28" width="${badgeW}" height="24" rx="12" fill="${palette.accent}" fill-opacity="0.14" stroke="${palette.accent}" stroke-opacity="0.45" stroke-width="1"/>
    <circle class="${uid}-cm-ring" cx="${tx + 15}" cy="40" r="4" fill="${palette.accent}"/>
    <circle cx="${tx + 15}" cy="40" r="3.5" fill="${palette.accent}"/>
    <text x="${tx + 26}" y="44" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="0.9">${escapeXml(badgeText)}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(s.hasHeroMedia ? 29 : 35, doc.typography), s.textAreaW, doc.typography.fontId, 13.5)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <rect x="${tx}" y="116" width="210" height="3" rx="1.5" fill="url(#${uid}-cm-bar)"/>
    <text x="${tx}" y="144" fill="${palette.text}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600"${s.spacingAttrs}>${escapeXml(s.tagline)}</text>
    ${s.metaLine ? `<text x="${tx}" y="172" fill="${palette.muted}" font-family="${s.fonts.body}" font-size="${s.metaSize}">${escapeXml(s.metaLine)}</text>` : ''}
    <rect x="${tx}" y="192" width="${Math.min(s.textAreaW, 430)}" height="28" rx="8" fill="${palette.canvasBg}" fill-opacity="0.78" stroke="${palette.border}" stroke-width="1"/>
    <text x="${tx + 12}" y="210" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="700">$ <tspan fill="${palette.muted}" font-weight="500">${escapeXml(cmdText)}</tspan></text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} — Software Engineer`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — ${s.role}`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs,
        extraStyles: pulseCss,
        body,
      }),
    };
  }

  /* --- 2. solar-orbit (Concentric orbiting language planets) --- */
  if (variant === 'solar-orbit') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const sunX = s.hasHeroMedia ? Math.round(width * 0.56) : Math.round(width * 0.78);
    const sunY = Math.round(height / 2);
    const langs = profile.skills.slice(0, 4);
    const colors = [palette.primary, palette.accent, '#F59E0B', '#EC4899'];
    const orbits = [38, 58, 78, 96].map((r, i) => {
      const dur = `${8 + i * 4}s`;
      const lbl = formatTechTileLabel(langs[i] || ['TS', 'React', 'Node', 'Go'][i], 6);
      const px = sunX + r;
      return `
      <circle cx="${sunX}" cy="${sunY}" r="${r}" fill="none" stroke="${palette.border}" stroke-dasharray="3 4" stroke-width="1"/>
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="rotate" from="${i * 75} ${sunX} ${sunY}" to="${360 + i * 75} ${sunX} ${sunY}" dur="${dur}" repeatCount="indefinite"/>` : ''}
        <circle cx="${px}" cy="${sunY}" r="7" fill="${colors[i % colors.length]}"/>
        <circle cx="${px}" cy="${sunY}" r="11" fill="${colors[i % colors.length]}" fill-opacity="0.22"/>
        <text x="${px}" y="${sunY - 11}" text-anchor="middle" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="8.5" font-weight="700">${escapeXml(lbl)}</text>
      </g>`;
    }).join('');

    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const body = `
    <circle cx="${sunX}" cy="${sunY}" r="22" fill="${palette.primary}" fill-opacity="0.18"/>
    <circle cx="${sunX}" cy="${sunY}" r="13" fill="url(#${uid}-grad)"/>
    ${orbits}
    <text x="${tx}" y="50" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="11" font-weight="700" letter-spacing="1.6">ORBITAL SYSTEM // @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="138" fill="${palette.primary}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    ${s.metaLine ? `<text x="${tx}" y="170" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${s.metaSize}">${escapeXml(s.metaLine)}</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Solar System Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Solar System`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- 3. isometric-city (3D extruded prism skyline) --- */
  if (variant === 'isometric-city') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const baseRight = s.hasHeroMedia && s.mediaPos === 'right' ? width - 220 : width - 38;
    const towers = [
      { dx: -175, h: 54, c: palette.primary },
      { dx: -140, h: 86, c: palette.accent },
      { dx: -105, h: 68, c: palette.primary },
      { dx: -70, h: 112, c: palette.accent },
      { dx: -35, h: 78, c: palette.primary },
      { dx: 0, h: 96, c: palette.accent },
    ].map((t, idx) => {
      const cx = baseRight + t.dx;
      const by = height - 24 - (idx % 2) * 14;
      const ty = by - t.h;
      return `
      <polygon points="${cx},${ty - 9} ${cx + 16},${ty} ${cx},${ty + 9} ${cx - 16},${ty}" fill="${t.c}"/>
      <polygon points="${cx - 16},${ty} ${cx},${ty + 9} ${cx},${by + 9} ${cx - 16},${by}" fill="${t.c}" fill-opacity="0.48"/>
      <polygon points="${cx},${ty + 9} ${cx + 16},${ty} ${cx + 16},${by} ${cx},${by + 9}" fill="${t.c}" fill-opacity="0.26"/>`;
    }).join('');

    const body = `
    ${towers}
    <text x="${tx}" y="50" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11" font-weight="700" letter-spacing="1.4">CONTRIBUTION SKYLINE · ${profile.publicRepos} STRUCTURES</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="138" fill="${palette.accent}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    ${s.metaLine ? `<text x="${tx}" y="172" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${s.metaSize}">${escapeXml(s.metaLine)}</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Isometric City Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Isometric City`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- 4. cassette-deck (Spinning retro mixtape spools) --- */
  if (variant === 'cassette-deck') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const spoolL = Math.round(width * 0.67);
    const spoolR = Math.round(width * 0.85);
    const spoolY = 122;
    const makeSpool = (cx: number) => `
      <circle cx="${cx}" cy="${spoolY}" r="22" fill="${palette.canvasBg}" stroke="${palette.primary}" stroke-width="2"/>
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${spoolY}" to="360 ${cx} ${spoolY}" dur="4.5s" repeatCount="indefinite"/>` : ''}
        <line x1="${cx - 12}" y1="${spoolY}" x2="${cx + 12}" y2="${spoolY}" stroke="${palette.accent}" stroke-width="2.5"/>
        <line x1="${cx}" y1="${spoolY - 12}" x2="${cx}" y2="${spoolY + 12}" stroke="${palette.accent}" stroke-width="2.5"/>
        <circle cx="${cx}" cy="${spoolY}" r="5" fill="${palette.text}"/>
      </g>`;

    const casTag = compactPhraseNoEllipsis(s.tagline, 38);
    const casMeta = compactPhraseNoEllipsis(s.metaLine, 44);
    const body = `
    <rect x="24" y="22" width="${width - 48}" height="${height - 44}" rx="12" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1.5"/>
    <rect x="34" y="34" width="${width - 68}" height="28" rx="4" fill="${palette.primary}"/>
    <text x="48" y="53" fill="${pickReadableInk(palette.primary)}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="800" letter-spacing="1.4">SIDE A · 90 MIN · @${escapeXml(s.handle.toUpperCase())}</text>
    <text x="${width - 48}" y="53" text-anchor="end" fill="${pickReadableInk(palette.primary)}" font-family="${s.fonts.mono}" font-size="11" font-weight="700">CHROMIUM DIOXIDE</text>
    <text data-display-text="true"${s.titleClassAttr} x="40" y="108" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(28, doc.typography), Math.max(220, s.textAreaW - 80), doc.typography.fontId, 12.5)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="40" y="138" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="${fitInlineFontSize(casTag, Math.max(220, s.textAreaW - 48), s.roleSize, 10, 0.58)}" font-weight="700">${escapeXml(casTag)}</text>
    ${casMeta ? `<text x="40" y="168" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${fitInlineFontSize(casMeta, Math.max(220, s.textAreaW - 48), 11, 9.2, 0.56)}">${escapeXml(casMeta)}</text>` : ''}
    ${!s.hasHeroMedia ? `<rect x="${spoolL - 36}" y="${spoolY - 30}" width="${spoolR - spoolL + 72}" height="60" rx="8" fill="${palette.cardBg}" stroke="${palette.border}"/>${makeSpool(spoolL)}${makeSpool(spoolR)}` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Mixtape Cassette Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Cassette Deck`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- 5. newspaper-masthead (Broadsheet front-page masthead) --- */
  if (variant === 'newspaper-masthead') {
    const height = 224;
    const cx = Math.round(width / 2);
    const slot = s.makeHeroSlot(height, 0);
    const mastheadTitle = `The ${s.firstName} Chronicle`;
    const mastheadSize = fitDisplayFontSize(mastheadTitle, scaledFont(34, doc.typography), width - 96, doc.typography.fontId, 16);
    const mastheadTag = compactPhraseNoEllipsis(s.tagline, 62);
    const body = `
    <line x1="28" y1="26" x2="${width - 28}" y2="26" stroke="${palette.text}" stroke-width="2"/>
    <text x="32" y="42" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10" font-weight="700">VOL. 2026 · NO. ${profile.publicRepos}</text>
    <text x="${cx}" y="42" text-anchor="middle" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="10" font-weight="700">GITHUB EDITION · FREE</text>
    <text x="${width - 32}" y="42" text-anchor="end" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10" font-weight="700">@${escapeXml(s.handle.toUpperCase())}</text>
    <line x1="28" y1="50" x2="${width - 28}" y2="50" stroke="${palette.border}" stroke-width="1"/>
    <text data-display-text="true"${s.titleClassAttr} x="${cx}" y="106" text-anchor="middle" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${mastheadSize}" font-weight="900"${s.spacingAttrs}>${escapeXml(mastheadTitle)}</text>
    <text x="${cx}" y="138" text-anchor="middle" fill="${palette.muted}" font-family="${s.fonts.body}" font-size="${fitInlineFontSize(mastheadTag, width - 88, 14, 10.5, 0.54)}" font-style="italic">"${escapeXml(mastheadTag)}"</text>
    <line x1="28" y1="158" x2="${width - 28}" y2="158" stroke="${palette.text}" stroke-width="1.5"/>
    <line x1="28" y1="162" x2="${width - 28}" y2="162" stroke="${palette.border}" stroke-width="1"/>
    <text x="36" y="190" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="700">REPOS: ${profile.publicRepos}</text>
    <text x="${cx}" y="190" text-anchor="middle" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="700">STARS: ${profile.totalStars}</text>
    <text x="${width - 36}" y="190" text-anchor="end" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="700">STACK: ${profile.skills.length} TOOLS</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `The ${s.firstName} Chronicle — Broadsheet Masthead`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Front Page`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  /* --- 6. stock-terminal (Financial ticker hero + scrolling marquee) --- */
  if (variant === 'stock-terminal') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 32;
    const bars = [26, 42, 34, 58, 48, 72, 64, 88, 76, 98].map((h, i) => {
      const bx = width - 250 + i * 20;
      const up = i % 3 !== 1;
      const col = up ? '#22C55E' : '#EF4444';
      return `<line x1="${bx + 5}" y1="${156 - h - 10}" x2="${bx + 5}" y2="${156}" stroke="${col}" stroke-width="1.5"/>
      <rect x="${bx}" y="${156 - h}" width="10" height="${Math.max(12, Math.round(h * 0.6))}" rx="1.5" fill="${col}"/>`;
    }).join('');
    const tickerStr = (profile.projects.slice(0, 4).map((p) => `${p.name.toUpperCase()} ▲ ${p.stars || 1}★`)).join('   ·   ') || `${s.handle.toUpperCase()} ▲ +100% SHIPPED`;

    const tickerHeader = `$${s.handle.toUpperCase()} · NASDAQ:DEV`;
    const pillW = 112;
    const tickerHeaderFont = fitInlineFontSize(tickerHeader, Math.max(160, width - pillW - 68), 12, 9.2, 0.62);
    const pillX = Math.min(width - pillW - 24, Math.max(tx + 175, Math.round(tx + tickerHeader.length * tickerHeaderFont * 0.64 + 18)));
    const titleMaxW = !s.hasHeroMedia ? Math.max(240, width - 292) : s.textAreaW;

    const body = `
    <text x="${tx}" y="42" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="${tickerHeaderFont}" font-weight="800">${escapeXml(tickerHeader)}</text>
    <rect x="${pillX}" y="27" width="${pillW}" height="20" rx="4" fill="#22C55E" fill-opacity="0.18"/>
    <text x="${pillX + pillW / 2}" y="41" text-anchor="middle" fill="#22C55E" font-family="${s.fonts.mono}" font-size="10.5" font-weight="800">+${profile.publicRepos} REPOS ▲</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="100" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, s.titleSize, titleMaxW, doc.typography.fontId, 13)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="132" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    ${!s.hasHeroMedia ? bars : ''}
    <rect x="0" y="${height - 34}" width="${width}" height="34" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>
    <text x="24" y="${height - 13}" fill="#22C55E" font-family="${s.fonts.mono}" font-size="11" font-weight="700">${escapeXml(compactPhraseNoEllipsis(tickerStr, 96))}${doc.animation.enabled ? `<animate attributeName="x" values="24;-140;24" dur="14s" repeatCount="indefinite"/>` : ''}</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Stock Ticker Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Stock Terminal`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        body,
      }),
    };
  }

  return null;
}
