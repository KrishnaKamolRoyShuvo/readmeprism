import { pickReadableInk } from '../colorContrast';
import type { HeroSharedContext } from './heroGalleryA';
import {
  compactPhraseNoEllipsis,
  escapeXml,
  fitDisplayFontSize,
  fitInlineFontSize,
  formatTechTileLabel,
  scaledFont,
  wrapAnimatedSvgCard,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

export function renderHeroGalleryB(
  ctx: WidgetRenderContext,
  s: HeroSharedContext
): WidgetRenderOutput | null {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const variant = widget.variant || '';

  /* --- 7. retro-crt-tv (Mid-century CRT monitor with rotary dials & phosphor screen) --- */
  if (variant === 'retro-crt-tv') {
    const height = 232;
    const slot = s.makeHeroSlot(height, 0);
    const panelX = width - 118;
    const screenW = panelX - 46;
    const screenH = height - 60;
    const scanDef = `<pattern id="${uid}-tvscan" width="4" height="4" patternUnits="userSpaceOnUse">
      ${doc.animation.enabled ? `<animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 16" dur="4s" repeatCount="indefinite"/>` : ''}
      <line x1="0" y1="0" x2="4" y2="0" stroke="${palette.primary}" stroke-opacity="0.18" stroke-width="1"/>
    </pattern>
    <clipPath id="${uid}-crt-screen"><rect x="30" y="30" width="${screenW}" height="${screenH}" rx="14"/></clipPath>
    <linearGradient id="${uid}-crt-band" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${palette.primary}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </linearGradient>${slot.defs}`;

    const crtTextW = Math.max(220, screenW - 36);
    const crtRoleText = compactPhraseNoEllipsis(s.tagline, 58);
    const crtRoleSize = Math.min(12.5, Math.max(10.2, Number((crtTextW / Math.max(1, crtRoleText.length * 0.62)).toFixed(1))));
    const crtMetaText = compactPhraseNoEllipsis(s.metaLine || `@${s.handle}`, 64);
    const crtMetaSize = Math.min(10.5, Math.max(9.2, Number((crtTextW / Math.max(1, crtMetaText.length * 0.6)).toFixed(1))));
    const body = `
    <rect x="16" y="16" width="${width - 32}" height="${height - 32}" rx="18" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="2.5"/>
    <rect x="30" y="30" width="${screenW}" height="${screenH}" rx="14" fill="#050B07" stroke="${palette.primary}" stroke-opacity="0.55" stroke-width="2"/>
    <g clip-path="url(#${uid}-crt-screen)">
      <rect x="30" y="30" width="${screenW}" height="${screenH}" fill="url(#${uid}-tvscan)"/>
      ${doc.animation.enabled ? `<rect x="30" y="0" width="${screenW}" height="34" fill="url(#${uid}-crt-band)"><animate attributeName="y" values="-10;${height + 10}" dur="5.2s" repeatCount="indefinite"/></rect>` : ''}
    </g>
    <text x="48" y="60" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="800">CH-01 // WHOAMI · LIVE</text>
    <text data-display-text="true"${s.titleClassAttr} x="48" y="112" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(28, doc.typography), Math.max(220, width - 190), doc.typography.fontId, 12.5)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="48" y="146" fill="#DCFCE7" font-family="${s.fonts.mono}" font-size="${crtRoleSize}" font-weight="600">&gt; ${escapeXml(crtRoleText)}</text>
    <text x="48" y="176" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${crtMetaSize}">${escapeXml(crtMetaText)}</text>
    ${!s.hasHeroMedia ? `
      <circle cx="${panelX + 46}" cy="74" r="18" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="2"/>
      <line x1="${panelX + 46}" y1="74" x2="${panelX + 58}" y2="62" stroke="${palette.primary}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="${panelX + 46}" cy="126" r="14" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="2"/>
      <line x1="${panelX + 46}" y1="126" x2="${panelX + 36}" y2="118" stroke="${palette.accent}" stroke-width="2" stroke-linecap="round"/>
      <rect x="${panelX + 20}" y="158" width="52" height="28" rx="4" fill="${palette.cardBg}" stroke="${palette.border}"/>
      <circle cx="${panelX + 34}" cy="172" r="3.5" fill="#22C55E"/>
      <text x="${panelX + 44}" y="176" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="9.5">ON</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Retro CRT TV Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Retro TV`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: scanDef,
        body,
      }),
    };
  }

  /* --- 8. comic-cover (Vintage halftone comic book masthead & starburst) --- */
  if (variant === 'comic-cover') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const ink = pickReadableInk(palette.primary);
    const starX = width - 92;
    const starY = 88;
    const extraDefs = `<pattern id="${uid}-dots" width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.6" fill="${palette.primary}" fill-opacity="0.18"/>
    </pattern>${slot.defs}`;

    const body = `
    <rect x="8" y="8" width="${width - 16}" height="${height - 16}" fill="url(#${uid}-dots)" stroke="${palette.text}" stroke-width="3"/>
    <rect x="20" y="20" width="76" height="58" fill="${palette.primary}" stroke="${palette.text}" stroke-width="2"/>
    <text x="58" y="42" text-anchor="middle" fill="${ink}" font-family="${s.fonts.mono}" font-size="10" font-weight="900">ISSUE</text>
    <text x="58" y="66" text-anchor="middle" fill="${ink}" font-family="${s.fonts.display}" font-size="22" font-weight="900">#${Math.max(1, profile.publicRepos)}</text>
    <text data-display-text="true"${s.titleClassAttr} x="114" y="68" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName.toUpperCase(), scaledFont(32, doc.typography), Math.max(220, width - 160), doc.typography.fontId, 12.5)}" font-weight="900"${s.spacingAttrs}>${escapeXml(s.displayName.toUpperCase())}</text>
    <rect x="114" y="88" width="${Math.min(430, width - 250)}" height="38" rx="14" fill="${palette.canvasBg}" stroke="${palette.text}" stroke-width="2"/>
    <text x="130" y="112" fill="${palette.text}" font-family="${s.fonts.body}" font-size="${fitInlineFontSize(s.tagline, Math.max(200, width - 170), 13.5, 10, 0.56)}" font-weight="700">"${escapeXml(compactPhraseNoEllipsis(s.tagline, 46))}"</text>
    <text x="26" y="182" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="12" font-weight="800">ORIGIN: ${escapeXml(compactPhraseNoEllipsis(s.metaLine || `@${s.handle}`, 48))}</text>
    ${!s.hasHeroMedia ? `
      <polygon points="${starX},${starY - 40} ${starX + 14},${starY - 14} ${starX + 42},${starY - 16} ${starX + 20},${starY + 6} ${starX + 34},${starY + 34} ${starX + 4},${starY + 18} ${starX - 24},${starY + 36} ${starX - 16},${starY + 8} ${starX - 40},${starY - 10} ${starX - 12},${starY - 16}" fill="${palette.accent}" stroke="${palette.text}" stroke-width="2"/>
      <text x="${starX}" y="${starY + 4}" text-anchor="middle" fill="${pickReadableInk(palette.accent)}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="900">${profile.totalStars} ★</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Comic Cover Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Comic Issue`,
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

  /* --- 9. transit-metro (Subway interchange lines with animated SMIL train dots) --- */
  if (variant === 'transit-metro') {
    const height = 228;
    const slot = s.makeHeroSlot(height, 0);
    const hubX = s.hasHeroMedia ? Math.round(width * 0.54) : Math.round(width * 0.72);
    const hubY = Math.round(height / 2);
    const topLangs = (profile.languageBreakdown?.length ? profile.languageBreakdown : profile.languageStats) || [];
    const lines = [
      { y1: 48, y2: hubY, color: palette.primary, label: topLangs[0]?.name || profile.skills[0] || 'TS' },
      { y1: 96, y2: hubY, color: palette.accent, label: topLangs[1]?.name || profile.skills[1] || 'React' },
      { y1: 146, y2: hubY, color: '#F59E0B', label: topLangs[2]?.name || profile.skills[2] || 'Node' },
      { y1: 194, y2: hubY, color: '#EC4899', label: topLangs[3]?.name || profile.skills[3] || 'Cloud' },
    ];
    const tracks = lines.map((ln, idx) => {
      const xStart = Math.round(width * 0.45);
      const d = `M ${xStart} ${ln.y1} L ${hubX - 42} ${ln.y1} L ${hubX} ${ln.y2} L ${width - 28} ${ln.y1}`;
      const lbl = formatTechTileLabel(ln.label, 12);
      const pillW = Math.max(40, Math.round(lbl.length * 6.4) + 14);
      const pillX = Math.max(xStart, Math.min(hubX - 44 - pillW, Math.round((xStart + (hubX - 42) - pillW) / 2)));
      const pillY = ln.y1 - 22;
      return `
      <path d="${d}" fill="none" stroke="${ln.color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.78"/>
      <circle cx="${width - 36}" cy="${ln.y1}" r="5" fill="${palette.canvasBg}" stroke="${ln.color}" stroke-width="2.5"/>
      <rect x="${pillX}" y="${pillY}" width="${pillW}" height="16" rx="8" fill="${palette.canvasBg}" stroke="${ln.color}" stroke-opacity="0.7" stroke-width="1"/>
      <text x="${pillX + Math.round(pillW / 2)}" y="${pillY + 11.5}" text-anchor="middle" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="9" font-weight="700">${escapeXml(lbl)}</text>
      ${doc.animation.enabled ? `<circle r="4" fill="#FFFFFF"><animateMotion path="${d}" dur="${4 + idx * 0.9}s" repeatCount="indefinite"/></circle>` : ''}`;
    }).join('');

    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 32;
    const octocatPath =
      'M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.07.79 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z';
    const body = `
    ${tracks}
    <circle cx="${hubX}" cy="${hubY}" r="20" fill="${palette.canvasBg}" stroke="${palette.text}" stroke-width="3.2"/>
    <g transform="translate(${hubX - 10}, ${hubY - 10}) scale(0.833)">
      <path d="${octocatPath}" fill="${palette.text}"/>
    </g>
    <text x="${tx}" y="52" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11" font-weight="800">CENTRAL INTERCHANGE · @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="106" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(28, doc.typography), Math.max(220, s.textAreaW - 80), doc.typography.fontId, 12.5)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="140" fill="${palette.accent}" font-family="${s.fonts.body}" font-size="${fitInlineFontSize(s.tagline, Math.max(180, s.textAreaW - 24), s.roleSize, 10, 0.56)}" font-weight="600">${escapeXml(compactPhraseNoEllipsis(s.tagline, 36))}</text>
    <text x="${tx}" y="172" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">${profile.publicRepos} STATIONS · ${profile.skills.length} LINES</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Commit Metro Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Transit Metro`,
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

  /* --- 10. rpg-character (RPG Character Sheet Hero with HP/XP/MP bars) --- */
  if (variant === 'rpg-character') {
    const height = 232;
    const slot = s.makeHeroSlot(height, 0);
    const lvl = Math.min(99, Math.max(12, profile.publicRepos + profile.skills.length * 2));
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 32;
    const barX = width - 260;
    const statBars = [
      { lbl: 'HP', pct: 0.92, col: '#22C55E', val: `${profile.publicRepos * 10}` },
      { lbl: 'XP', pct: 0.78, col: palette.primary, val: `LVL ${lvl}` },
      { lbl: 'MP', pct: 0.85, col: palette.accent, val: `${profile.skills.length} SKILLS` },
    ].map((b, i) => {
      const y = 66 + i * 44;
      return `
      <text x="${barX}" y="${y}" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="700">${b.lbl}</text>
      <text x="${width - 32}" y="${y}" text-anchor="end" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="700">${b.val}</text>
      <rect x="${barX}" y="${y + 8}" width="228" height="10" rx="5" fill="${palette.canvasBg}" stroke="${palette.border}"/>
      <rect x="${barX + 1}" y="${y + 9}" width="${Math.round(226 * b.pct)}" height="8" rx="4" fill="${b.col}"/>`;
    }).join('');

    const body = `
    <rect x="${tx}" y="28" width="96" height="22" rx="4" fill="${palette.primary}"/>
    <text x="${tx + 48}" y="43" text-anchor="middle" fill="${pickReadableInk(palette.primary)}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="800">CLASS // LVL ${lvl}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="98" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(28, doc.typography), Math.max(220, s.textAreaW - 60), doc.typography.fontId, 12.5)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="132" fill="${palette.accent}" font-family="${s.fonts.body}" font-size="${fitInlineFontSize(s.tagline, Math.max(180, s.textAreaW - 24), s.roleSize, 10, 0.56)}" font-weight="700">${escapeXml(compactPhraseNoEllipsis(s.tagline, 38))}</text>
    <text x="${tx}" y="166" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">EQUIPPED: ${escapeXml(profile.skills.slice(0, 4).join(' · ') || 'Full-Stack')}</text>
    ${!s.hasHeroMedia ? statBars : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} RPG Character Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — RPG Character`,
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

  /* --- 11. aquarium-tank (Underwater tank with swimming repo fish & bubbles) --- */
  if (variant === 'aquarium-tank') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const reefLangs = (profile.languageBreakdown?.length ? profile.languageBreakdown : profile.languageStats) || [];
    const topStackPool = [
      ...reefLangs.map((l) => l.name),
      ...profile.skills,
    ].filter((v, i, arr) => Boolean(v?.trim()) && arr.indexOf(v) === i);
    const fishes = [
      { y: 58, col: '#38BDF8', dur: '11s', name: topStackPool[0] || 'TypeScript', fxFrac: 0.62 },
      { y: 102, col: '#FBBF24', dur: '13.5s', name: topStackPool[1] || 'Python', fxFrac: 0.78 },
      { y: 146, col: '#34D399', dur: '9.5s', name: topStackPool[2] || 'React', fxFrac: 0.68 },
      { y: 186, col: '#A78BFA', dur: '12s', name: topStackPool[3] || 'Node.js', fxFrac: 0.84 },
    ].map((f) => {
      const fx = Math.round(width * f.fxFrac);
      return `
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="-22 0;22 0;-22 0" dur="${f.dur}" repeatCount="indefinite"/>` : ''}
        <ellipse cx="${fx}" cy="${f.y}" rx="18" ry="9" fill="${f.col}" fill-opacity="0.9"/>
        <polygon points="${fx - 16},${f.y} ${fx - 27},${f.y - 7} ${fx - 27},${f.y + 7}" fill="${f.col}" fill-opacity="0.74"/>
        <circle cx="${fx + 9}" cy="${f.y - 2}" r="1.9" fill="#0B1220"/>
        <text x="${fx}" y="${f.y - 12}" text-anchor="middle" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="700">${escapeXml(formatTechTileLabel(f.name, 14))}</text>
      </g>`;
    }).join('');

    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const body = `
    <polygon points="180,0 320,0 240,${height} 100,${height}" fill="${palette.primary}" opacity="0.06"/>
    <polygon points="480,0 640,0 560,${height} 400,${height}" fill="${palette.accent}" opacity="0.06"/>
    <path d="M 0 ${height - 22} Q ${Math.round(width * 0.3)} ${height - 32} ${Math.round(width * 0.6)} ${height - 20} T ${width} ${height - 24} L ${width} ${height} L 0 ${height} Z" fill="${palette.primary}" fill-opacity="0.16"/>
    ${!s.hasHeroMedia ? fishes : ''}
    <text x="${tx}" y="52" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11" font-weight="700">AQUARIUM // @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="106" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="140" fill="${palette.accent}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    <text x="${tx}" y="174" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10.5">fish = top stack · seaweed = commits · bubbles = 30d pulse</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Aquarium Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Aquarium`,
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

  /* --- 12. code-habitat (Cozy developer companion mascot inside glowing halo) --- */
  if (variant === 'code-habitat') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const mx = width - 118;
    const my = 114;
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const mascot = `
      <circle cx="${mx}" cy="${my}" r="56" fill="none" stroke="url(#${uid}-grad)" stroke-width="2.5" stroke-opacity="0.7"/>
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="translate" values="0 -4;0 4;0 -4" dur="3.4s" repeatCount="indefinite"/>` : ''}
        <rect x="${mx - 28}" y="${my - 24}" width="56" height="48" rx="22" fill="${palette.primary}"/>
        <circle cx="${mx - 14}" cy="${my - 30}" r="6" fill="${palette.accent}"/>
        <circle cx="${mx + 14}" cy="${my - 30}" r="6" fill="${palette.accent}"/>
        <circle cx="${mx - 10}" cy="${my - 4}" r="4" fill="#0B1220"/>
        <circle cx="${mx + 10}" cy="${my - 4}" r="4" fill="#0B1220"/>
        <path d="M ${mx - 6} ${my + 8} Q ${mx} ${my + 14} ${mx + 6} ${my + 8}" fill="none" stroke="#0B1220" stroke-width="2.2" stroke-linecap="round"/>
      </g>`;

    const body = `
    <text x="${tx}" y="48" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="11" font-weight="800">CODE PET · @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="138" fill="${palette.primary}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    <text x="${tx}" y="172" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">${profile.contributions?.totalContributions ?? profile.publicRepos * 15} contributions · VIVID COMPANION</text>
    ${!s.hasHeroMedia ? mascot : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Code Pet Habitat Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Code Habitat`,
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
