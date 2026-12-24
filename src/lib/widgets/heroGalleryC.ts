import { pickReadableInk } from '../colorContrast';
import type { HeroSharedContext } from './heroGalleryA';
import {
  compactPhraseNoEllipsis,
  escapeXml,
  fitDisplayFontSize,
  fitInlineFontSize,
  scaledFont,
  wrapAnimatedSvgCard,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

export function renderHeroGalleryC(
  ctx: WidgetRenderContext,
  s: HeroSharedContext
): WidgetRenderOutput | null {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const variant = widget.variant || '';

  /* --- 13. cinema-title (Widescreen Hollywood gold-beveled title sequence) --- */
  if (variant === 'cinema-title') {
    const height = 228;
    const cx = Math.round(width / 2);
    const slot = s.makeHeroSlot(height, 0);
    const extraDefs = `
    <linearGradient id="${uid}-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="45%" stop-color="#D4AF37"/>
      <stop offset="75%" stop-color="#FFFBEB"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="${uid}-flare" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FDE68A" stop-opacity="0"/>
      <stop offset="50%" stop-color="#FEF3C7" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
    </linearGradient>
    ${slot.defs}`;

    const body = `
    <rect x="0" y="0" width="${width}" height="18" fill="#000000" fill-opacity="0.55"/>
    <rect x="0" y="${height - 18}" width="${width}" height="18" fill="#000000" fill-opacity="0.55"/>
    <text x="${cx}" y="52" text-anchor="middle" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="3.2">A GITHUB ORIGINAL PRODUCTION · @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${cx}" y="114" text-anchor="middle" fill="url(#${uid}-gold)" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName.toUpperCase(), scaledFont(36, doc.typography), s.textAreaW, doc.typography.fontId, 13.5)}" font-weight="900"${s.spacingAttrs}>${escapeXml(s.displayName.toUpperCase())}</text>
    <rect x="${cx - 180}" y="128" width="360" height="2" fill="url(#${uid}-flare)"/>
    <text x="${cx}" y="156" text-anchor="middle" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="${fitInlineFontSize(s.tagline.toUpperCase(), width - 84, 12, 9.5, 0.65)}" font-weight="600" letter-spacing="1.4">${escapeXml(compactPhraseNoEllipsis(s.tagline, 52).toUpperCase())}</text>
    <text x="${cx}" y="186" text-anchor="middle" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10" letter-spacing="1.8">STARRING ${profile.publicRepos} REPOS · ${profile.totalStars} STARS</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Cinema Title Sequence`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Cinema Title`,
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

  /* --- 14. streaming-billboard (Netflix-style hero billboard with pill buttons) --- */
  if (variant === 'streaming-billboard') {
    const height = 236;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 36;
    const btnInk = pickReadableInk(palette.text);
    const extraDefs = `
    <radialGradient id="${uid}-spot" cx="76%" cy="35%" r="55%">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${palette.canvasBg}" stop-opacity="0"/>
    </radialGradient>
    ${slot.defs}`;

    const body = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-spot)"/>
    <rect x="${tx}" y="30" width="18" height="20" rx="3" fill="${palette.primary}"/>
    <text x="${tx + 9}" y="44" text-anchor="middle" fill="${pickReadableInk(palette.primary)}" font-family="${s.fonts.display}" font-size="12" font-weight="900">N</text>
    <text x="${tx + 28}" y="44" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11" font-weight="800" letter-spacing="2">SERIES · SEASON 2026</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="900"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="136" fill="${palette.muted}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    <rect x="${tx}" y="162" width="118" height="34" rx="6" fill="${palette.text}"/>
    <text x="${tx + 59}" y="183" text-anchor="middle" fill="${btnInk}" font-family="${s.fonts.body}" font-size="12.5" font-weight="800">▶ Featured</text>
    <rect x="${tx + 128}" y="162" width="128" height="34" rx="6" fill="${palette.cardBg}" stroke="${palette.border}"/>
    <text x="${tx + 192}" y="183" text-anchor="middle" fill="${palette.text}" font-family="${s.fonts.body}" font-size="12.5" font-weight="700">ⓘ ${profile.publicRepos} Repos</text>
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Streaming Billboard Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Now Streaming`,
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

  /* --- 15. holo-collector (Trading card header with 2x2 foil stat tiles) --- */
  if (variant === 'holo-collector') {
    const height = 232;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const tilesX = width - 236;
    const foilStats = [
      { k: 'REPOS', v: String(profile.publicRepos) },
      { k: 'STARS', v: String(profile.totalStars) },
      { k: 'STACK', v: String(profile.skills.length) },
      { k: 'GRADE', v: 'S+' },
    ].map((item, i) => {
      const col = i % 2;
      const rw = Math.floor(i / 2);
      const bx = tilesX + col * 104;
      const by = 44 + rw * 78;
      return `
      <rect x="${bx}" y="${by}" width="96" height="68" rx="10" fill="${palette.canvasBg}" stroke="${palette.primary}" stroke-opacity="0.55" stroke-width="1.4"/>
      <text x="${bx + 48}" y="${by + 36}" text-anchor="middle" fill="${palette.primary}" font-family="${s.fonts.display}" font-size="22" font-weight="900">${item.v}</text>
      <text x="${bx + 48}" y="${by + 56}" text-anchor="middle" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="700">${item.k}</text>`;
    }).join('');

    const body = `
    <rect x="${tx}" y="28" width="118" height="22" rx="11" fill="url(#${uid}-rainbow)"/>
    <text x="${tx + 59}" y="43" text-anchor="middle" fill="#090D16" font-family="${s.fonts.mono}" font-size="10.5" font-weight="900">PRO FOIL #001</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(29, doc.typography), Math.max(220, s.textAreaW - 80), doc.typography.fontId, 12.5)}" font-weight="900"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="136" fill="${palette.accent}" font-family="${s.fonts.body}" font-size="${fitInlineFontSize(s.tagline, Math.max(180, s.textAreaW - 24), s.roleSize, 10, 0.56)}" font-weight="700">${escapeXml(compactPhraseNoEllipsis(s.tagline, 40))}</text>
    <text x="${tx}" y="170" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">★★★★★ LEGENDARY BUILDER</text>
    ${!s.hasHeroMedia ? foilStats : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Collector Holo Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Collector Foil`,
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

  /* --- 16. blueprint-schematic (CAD architectural title block + isometric wireframe) --- */
  if (variant === 'blueprint-schematic') {
    const height = 228;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const cx = width - 110;
    const cy = 110;
    const wireCube = `
      <polygon points="${cx},${cy - 44} ${cx + 42},${cy - 20} ${cx + 42},${cy + 24} ${cx},${cy + 48} ${cx - 42},${cy + 24} ${cx - 42},${cy - 20}" fill="none" stroke="${palette.primary}" stroke-width="1.6"/>
      <polyline points="${cx - 42},${cy - 20} ${cx},${cy + 4} ${cx + 42},${cy - 20}" fill="none" stroke="${palette.accent}" stroke-width="1.4"/>
      <line x1="${cx}" y1="${cy + 4}" x2="${cx}" y2="${cy + 48}" stroke="${palette.accent}" stroke-width="1.4"/>
      <circle cx="${cx}" cy="${cy + 4}" r="3.5" fill="${palette.primary}"/>`;

    const body = `
    <line x1="28" y1="34" x2="${width - 28}" y2="34" stroke="${palette.primary}" stroke-opacity="0.4" stroke-dasharray="4 3"/>
    <text x="${tx}" y="26" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="10" font-weight="700">DWG NO: RP-2026 // SCALE 1:1 // @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="94" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="128" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="${s.roleSize}" font-weight="700">${escapeXml(s.tagline)}</text>
    <rect x="${tx}" y="152" width="${Math.min(440, s.textAreaW)}" height="42" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
    <text x="${tx + 12}" y="177" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="10.5">SPEC: ${escapeXml(compactPhraseNoEllipsis(s.metaLine || `${profile.publicRepos} MODULES`, 46))}</text>
    ${!s.hasHeroMedia ? wireCube : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Blueprint Schematic Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Blueprint Schematic`,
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

  /* --- 17. ascii-wordmark (CLI wordmark banner with terminal color swatches) --- */
  if (variant === 'ascii-wordmark') {
    const height = 220;
    const slot = s.makeHeroSlot(height, 0);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 34;
    const swatches = ['#EF4444', '#F59E0B', '#22C55E', '#06B6D4', '#3B82F6', '#A855F7']
      .map((c, i) => `<rect x="${tx + i * 22}" y="174" width="18" height="10" rx="2" fill="${c}"/>`)
      .join('');
    const body = `
    <text x="${tx}" y="44" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="11.5" font-weight="700">${escapeXml(s.handle)}@github:~$ ./wordmark.sh --banner</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="102" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="${fitDisplayFontSize(s.displayName.toUpperCase(), scaledFont(31, doc.typography), Math.max(220, s.textAreaW - 80), doc.typography.fontId, 12.5)}" font-weight="900" letter-spacing="2.4">${escapeXml(s.displayName.toUpperCase())}</text>
    <text x="${tx}" y="136" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="${s.roleSize}" font-weight="700">// ${escapeXml(s.tagline)}</text>
    <text x="${tx}" y="160" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">${escapeXml(compactPhraseNoEllipsis(s.metaLine || 'Ready to ship', 48))}</text>
    ${swatches}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} ASCII Wordmark Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — ASCII Wordmark`,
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

  /* --- 18. vinyl-gatefold (Spinning vinyl LP emerging from sleeve) --- */
  if (variant === 'vinyl-gatefold') {
    const height = 232;
    const slot = s.makeHeroSlot(height, 0);
    const discX = width - 116;
    const discY = Math.round(height / 2);
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 38;
    const disc = `
      <g>
        ${doc.animation.enabled ? `<animateTransform attributeName="transform" type="rotate" from="0 ${discX} ${discY}" to="360 ${discX} ${discY}" dur="9s" repeatCount="indefinite"/>` : ''}
        <circle cx="${discX}" cy="${discY}" r="76" fill="#0B0C0E" stroke="${palette.border}" stroke-width="2"/>
        <circle cx="${discX}" cy="${discY}" r="60" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1"/>
        <circle cx="${discX}" cy="${discY}" r="44" fill="none" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>
        <circle cx="${discX}" cy="${discY}" r="26" fill="${palette.primary}"/>
        <line x1="${discX - 18}" y1="${discY}" x2="${discX - 8}" y2="${discY}" stroke="${pickReadableInk(palette.primary)}" stroke-width="2"/>
        <circle cx="${discX}" cy="${discY}" r="5" fill="#0B0C0E"/>
      </g>`;

    const musicNotes = doc.animation.enabled
      ? [
          { glyph: '♪', ox: discX - 66, oy: discY - 12, dx: -32, dy: -66, dur: '3.8s', begin: '0s', col: palette.accent, size: 17 },
          { glyph: '♫', ox: discX - 42, oy: discY - 48, dx: -14, dy: -56, dur: '4.4s', begin: '0.8s', col: palette.primary, size: 15 },
          { glyph: '♩', ox: discX + 46, oy: discY - 44, dx: 24, dy: -60, dur: '4.1s', begin: '1.6s', col: palette.accent, size: 16 },
          { glyph: '♪', ox: discX + 68, oy: discY - 6, dx: 30, dy: -68, dur: '4.9s', begin: '2.3s', col: palette.primary, size: 14 },
          { glyph: '♫', ox: discX - 18, oy: discY - 62, dx: 12, dy: -46, dur: '5.2s', begin: '3.1s', col: palette.text, size: 13 },
        ]
          .map(
            (n) => `
      <g opacity="0">
        <text x="${n.ox}" y="${n.oy}" text-anchor="middle" fill="${n.col}" font-family="${s.fonts.body}" font-size="${n.size}" font-weight="700">${n.glyph}</text>
        <animateTransform attributeName="transform" type="translate" values="0 0; ${n.dx} ${n.dy}" dur="${n.dur}" begin="${n.begin}" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0.95;0.55;0" keyTimes="0;0.2;0.68;1" dur="${n.dur}" begin="${n.begin}" repeatCount="indefinite"/>
      </g>`
          )
          .join('')
      : '';

    const body = `
    ${!s.hasHeroMedia ? `${disc}${musicNotes}` : ''}
    <text x="${tx}" y="46" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="1.8">LP-01 // 33⅓ RPM // @${escapeXml(s.handle.toUpperCase())}</text>
    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="104" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${s.titleSize}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text x="${tx}" y="138" fill="${palette.primary}" font-family="${s.fonts.body}" font-size="${s.roleSize}" font-weight="600">${escapeXml(s.tagline)}</text>
    ${s.metaLine ? `<text x="${tx}" y="172" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="${s.metaSize}">${escapeXml(s.metaLine)}</text>` : ''}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} Vinyl Gatefold Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — Vinyl Gatefold`,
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

  /* --- 19. ai-prompt-console (Claude / ChatGPT-inspired split chat + Artifact preview) --- */
  if (variant === 'ai-prompt-console') {
    const height = 240;
    const slot = s.makeHeroSlot(height, 0);
    const hasSidePanel = !s.hasHeroMedia && width >= 660;
    const artX = Math.round(width * 0.68);
    const artW = width - artX - 24;
    const leftW = hasSidePanel ? artX - 48 : s.textAreaW;
    const tx = s.hasHeroMedia && s.mediaPos === 'left' ? s.textAreaLeft : 28;
    const promptLine = `Summarize ${s.firstName}'s engineering profile`;
    const roleShort = compactPhraseNoEllipsis(s.tagline, Math.max(28, Math.floor((leftW - 24) / 6.6)));
    const metaShort = compactPhraseNoEllipsis(s.metaLine || `@${s.handle}`, Math.max(30, Math.floor((leftW - 24) / 6.2)));
    const skillsLine = profile.skills.slice(0, 4).join(' · ') || 'Full-Stack · TypeScript';
    const contribCount = profile.contributions?.totalContributions ?? profile.publicRepos * 14;

    const streamCss = doc.animation.enabled
      ? `@keyframes ${uid}-ai-line { 0%,8% { opacity: 0; transform: translateY(4px); } 18%,86% { opacity: 1; transform: translateY(0); } 96%,100% { opacity: 0.15; transform: translateY(0); } }
         .${uid}-ai-l1 { animation: ${uid}-ai-line 7.2s ease-out infinite; }
         .${uid}-ai-l2 { animation: ${uid}-ai-line 7.2s ease-out infinite 0.6s; }
         .${uid}-ai-l3 { animation: ${uid}-ai-line 7.2s ease-out infinite 1.2s; }
         @keyframes ${uid}-ai-cur { 0%,48% { opacity: 1; } 50%,100% { opacity: 0; } }
         .${uid}-ai-cur { animation: ${uid}-ai-cur 1s steps(1,end) infinite; }`
      : '';

    const artifactCard = hasSidePanel
      ? `
      <rect x="${artX}" y="22" width="${artW}" height="${height - 44}" rx="12" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1.2"/>
      <rect x="${artX + 12}" y="34" width="10" height="10" rx="5" fill="${palette.primary}"/>
      <text x="${artX + 28}" y="43" fill="${palette.text}" font-family="${s.fonts.mono}" font-size="10" font-weight="700">ARTIFACT · LIVE</text>
      <line x1="${artX + 12}" y1="54" x2="${artX + artW - 12}" y2="54" stroke="${palette.border}"/>
      <text x="${artX + 14}" y="76" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="700">REPOSITORIES</text>
      <text x="${artX + 14}" y="98" fill="${palette.text}" font-family="${s.fonts.display}" font-size="22" font-weight="800">${profile.publicRepos}</text>
      <text x="${artX + Math.round(artW * 0.52)}" y="76" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="700">CONTRIBUTIONS</text>
      <text x="${artX + Math.round(artW * 0.52)}" y="98" fill="${palette.accent}" font-family="${s.fonts.display}" font-size="22" font-weight="800">${contribCount}</text>
      <text x="${artX + 14}" y="128" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="700">TOKEN STREAM</text>
      ${[0.86, 0.64, 0.92, 0.52]
        .map((pct, i) => {
          const by = 140 + i * 16;
          const bw = Math.round((artW - 28) * pct);
          const col = i % 2 === 0 ? palette.primary : palette.accent;
          return `<rect x="${artX + 14}" y="${by}" width="${artW - 28}" height="7" rx="3.5" fill="${palette.cardBg}"/>
      <rect x="${artX + 14}" y="${by}" width="${bw}" height="7" rx="3.5" fill="${col}" fill-opacity="0.85">${doc.animation.enabled ? `<animate attributeName="width" values="${Math.round(bw * 0.65)};${bw};${Math.round(bw * 0.78)};${bw}" dur="${(2.6 + i * 0.45).toFixed(2)}s" repeatCount="indefinite"/>` : ''}</rect>`;
        })
        .join('')}`
      : '';

    const badgeLabel = `PRISM-4.5 · @${compactPhraseNoEllipsis(s.handle.toUpperCase(), 16)}`;
    const badgeW = Math.max(166, Math.round(badgeLabel.length * 6.5 + 34));
    const promptW = Math.min(leftW - 6, Math.max(220, promptLine.length * 6.9 + 30));
    const body = `
    <rect x="${tx}" y="20" width="${badgeW}" height="22" rx="11" fill="${palette.primary}" fill-opacity="0.16" stroke="${palette.primary}" stroke-opacity="0.45"/>
    <circle cx="${tx + 12}" cy="31" r="3.5" fill="${palette.primary}">
      ${doc.animation.enabled ? `<animate attributeName="opacity" values="0.4;1;0.4" dur="1.8s" repeatCount="indefinite"/>` : ''}
    </circle>
    <text x="${tx + 22}" y="34.5" fill="${palette.primary}" font-family="${s.fonts.mono}" font-size="9.5" font-weight="800">${escapeXml(badgeLabel)}</text>

    <rect x="${tx}" y="54" width="${promptW}" height="30" rx="10" fill="${palette.canvasBg}" stroke="${palette.border}"/>
    <text x="${tx + 14}" y="73" fill="${palette.muted}" font-family="${s.fonts.body}" font-size="12" font-weight="600">&#8220;${escapeXml(promptLine)}&#8221;</text>

    <text data-display-text="true"${s.titleClassAttr} x="${tx}" y="122" fill="${palette.text}" font-family="${s.fonts.display}" font-size="${fitDisplayFontSize(s.displayName, scaledFont(hasSidePanel ? 29 : 27, doc.typography), leftW, doc.typography.fontId, 13)}" font-weight="800"${s.spacingAttrs}>${escapeXml(s.displayName)}</text>
    <text class="${uid}-ai-l1" x="${tx}" y="152" fill="${palette.primary}" font-family="${s.fonts.body}" font-size="13.5" font-weight="700">${escapeXml(roleShort)}</text>
    <text class="${uid}-ai-l2" x="${tx}" y="178" fill="${palette.muted}" font-family="${s.fonts.mono}" font-size="11">${escapeXml(metaShort)}</text>
    <text class="${uid}-ai-l3" x="${tx}" y="204" fill="${palette.accent}" font-family="${s.fonts.mono}" font-size="11" font-weight="700">✦ ${escapeXml(compactPhraseNoEllipsis(skillsLine, Math.max(24, Math.floor(leftW / 6.4))))}</text>
    <rect class="${uid}-ai-cur" x="${tx + 2}" y="213" width="7" height="12" rx="1.5" fill="${palette.primary}"/>
    ${artifactCard}
    ${slot.markup}`;

    return {
      kind: 'svg',
      altText: `${s.displayName} AI Prompt Console Hero`,
      usedMediaIds: s.usedHeroMediaIds,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        targetHeight: ctx.targetHeight,
        ariaLabel: `${s.displayName} — AI Prompt Console`,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        chrome: doc.cardChrome,
        extraDefs: slot.defs,
        extraStyles: streamCss,
        body,
      }),
    };
  }

  return null;
}
