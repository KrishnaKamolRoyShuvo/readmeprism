import {
  buildSkillBadgeUrl,
  categorizeSkillsForBlueprint,
} from '../blueprintEngine';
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

function escapeMdCell(input: string): string {
  return String(input || '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

/* ============================================================================
   1. TECH STACK WIDGET (ICON TILES / MATRIX CARD / THEMED SHIELDS / PILLS)
   ============================================================================ */

export function renderSkillsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const heading = widget.title?.trim() || 'Tech Stack';
  const maxItems = Math.max(4, Math.min(24, widget.maxItems ?? 18));
  const cleanSkills = profile.skills.map((s) => s.trim()).filter(Boolean).slice(0, maxItems);
  const groups = categorizeSkillsForBlueprint(cleanSkills, palette.primary);
  const variant = widget.variant || 'icon-tiles';

  if (groups.length === 0) {
    const height = 128;
    const body = `
    <text x="24" y="36" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <text x="${Math.round(width / 2)}" y="84" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12">Import GitHub or upload your CV to populate your real tech stack.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Markdown Shields Variants --- */
  if (variant === 'shields-row' || variant === 'shields-centered') {
    const alignAttr =
      variant === 'shields-centered' || (widget.align ?? doc.alignment) === 'center'
        ? 'center'
        : 'left';
    const allBadges = groups
      .flatMap((g) => g.skills)
      .map(
        (spec) =>
          `<img src="${buildSkillBadgeUrl(spec, 'for-the-badge', doc.badgeColorMode, palette)}" alt="${escapeXml(spec.label)}" />`
      )
      .join(' ');
    const headingMd =
      widget.showHeading !== false
        ? alignAttr === 'center'
          ? `<h3 align="center">${escapeXml(heading)}</h3>\n\n`
          : `### ${escapeXml(heading)}\n\n`
        : '';
    return {
      kind: 'markdown',
      markdown: `${headingMd}<p align="${alignAttr}">${allBadges}</p>`,
      altText: heading,
    };
  }

  if (variant === 'shields-categorized') {
    const alignAttr = (widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';
    const blocks = groups.map((group) => {
      const imgs = group.skills
        .map(
          (spec) =>
            `<img src="${buildSkillBadgeUrl(spec, 'flat-square', doc.badgeColorMode, palette)}" alt="${escapeXml(spec.label)}" />`
        )
        .join(' ');
      return `**${escapeXml(group.category)}**\n<p align="${alignAttr}">${imgs}</p>`;
    });
    const headingMd =
      widget.showHeading !== false ? `### ${escapeXml(heading)}\n\n` : '';
    return {
      kind: 'markdown',
      markdown: `${headingMd}${blocks.join('\n\n')}`,
      altText: heading,
    };
  }

  /* --- Variant: matrix-card (categorized pills inside responsive animated SVG) --- */
  if (variant === 'matrix-card' || variant === 'minimal-pills') {
    const padX = width >= 480 ? 26 : 18;
    const isCategorized = variant === 'matrix-card';
    const pillH = 26;
    const pillGapX = 8;
    const pillGapY = 8;
    let y = 58;
    const parts: string[] = [
      `<rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>`,
      `<text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(heading)}</text>`,
      `<text x="${width - padX}" y="35" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">${cleanSkills.length} TOOLS</text>`,
    ];

    const renderGroups = isCategorized
      ? groups
      : [{ category: '', skills: groups.flatMap((g) => g.skills) }];

    for (const group of renderGroups) {
      if (isCategorized && group.category) {
        parts.push(
          `<text x="${padX}" y="${y + 10}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5" font-weight="700" letter-spacing="0.8">${escapeXml(group.category.toUpperCase())}</text>`
        );
        y += 20;
      }

      let x = padX;
      for (const spec of group.skills) {
        const label = truncateText(spec.label, 18);
        const pillW = Math.max(66, Math.round(label.length * 7.6 + 26));
        if (x + pillW > width - padX && x > padX) {
          x = padX;
          y += pillH + pillGapY;
        }
        const dotColor =
          doc.badgeColorMode === 'monochrome-dark' || doc.badgeColorMode === 'monochrome-light'
            ? palette.text
            : doc.badgeColorMode === 'accent-uniform'
              ? palette.primary
              : `#${spec.color}`;

        parts.push(
          `<rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="6" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>`,
          `<circle cx="${x + 11}" cy="${y + 13}" r="3.2" fill="${dotColor}"/>`,
          `<text x="${x + 20}" y="${y + 17}" fill="${palette.text}" font-family="${fonts.body}" font-size="${scaledFont(11.5, doc.typography)}" font-weight="600">${escapeXml(label)}</text>`
        );
        x += pillW + pillGapX;
      }
      y += pillH + (isCategorized ? 18 : 14);
    }

    const height = Math.max(132, y + 6);
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body: parts.join('\n  '),
      }),
    };
  }

  /* --- Default Variant: icon-tiles (responsive centered app-icon tile grid) --- */
  const allSkills = groups.flatMap((g) => g.skills);
  const padX = width >= 480 ? 24 : 16;
  const tileW = width >= 480 ? 78 : 70;
  const tileH = width >= 480 ? 74 : 66;
  const gap = width >= 480 ? 12 : 9;
  const maxColsByWidth = Math.max(3, Math.floor((width - padX * 2 + gap) / (tileW + gap)));
  const cols = Math.min(maxColsByWidth, Math.max(3, Math.min(8, allSkills.length)));
  const rows = Math.ceil(allSkills.length / cols);
  const gridTop = 58;
  const height = gridTop + rows * tileH + (rows - 1) * gap + 22;

  const isMono =
    doc.badgeColorMode === 'monochrome-dark' || doc.badgeColorMode === 'monochrome-light';

  const tileCss = doc.animation.enabled
    ? `@keyframes ${uid}-tpop { 0%,100% { opacity: 0.92; } 50% { opacity: 1; } } .${uid}-tile { animation: ${uid}-tpop 4s ease-in-out infinite; }`
    : '';

  const tiles: string[] = [
    `<rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>`,
    `<text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(heading)}</text>`,
    `<text x="${width - padX}" y="35" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">${allSkills.length} TECHNOLOGIES</text>`,
  ];

  for (let row = 0; row < rows; row += 1) {
    const rowItems = allSkills.slice(row * cols, (row + 1) * cols);
    const rowW = rowItems.length * tileW + (rowItems.length - 1) * gap;
    const startX = Math.round((width - rowW) / 2);
    const y = gridTop + row * (tileH + gap);

    rowItems.forEach((skill, idx) => {
      const x = startX + idx * (tileW + gap);
      const chipBg = isMono
        ? surfaceMode === 'dark'
          ? '#262C36'
          : '#1F2328'
        : doc.badgeColorMode === 'accent-uniform'
          ? palette.primary
          : `#${skill.color}`;
      const chipW = width >= 480 ? 38 : 34;
      const chipH = width >= 480 ? 32 : 28;
      const chipX = x + Math.round((tileW - chipW) / 2);

      tiles.push(
        `<g class="${uid}-tile">`,
        `  <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1.1"/>`,
        `  <rect x="${chipX}" y="${y + 10}" width="${chipW}" height="${chipH}" rx="8" fill="${chipBg}" opacity="0.94"/>`,
        `  <text x="${x + Math.round(tileW / 2)}" y="${y + 10 + Math.round(chipH * 0.68)}" text-anchor="middle" fill="#FFFFFF" font-family="${fonts.mono}" font-size="${width >= 480 ? 12.5 : 11.5}" font-weight="800">${escapeXml(skill.shortCode)}</text>`,
        `  <text x="${x + Math.round(tileW / 2)}" y="${y + tileH - 10}" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="${width >= 480 ? 10 : 9.5}" font-weight="600">${escapeXml(truncateText(skill.label, width >= 480 ? 11 : 9))}</text>`,
        `</g>`
      );
    });
  }

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      ariaLabel: heading,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      extraStyles: tileCss,
      body: tiles.join('\n  '),
    }),
  };
}

/* ============================================================================
   2. FEATURED PROJECTS WIDGET (CARDS GRID / SPOTLIGHT TABLE / COMPACT LIST)
   ============================================================================ */

export function renderProjectsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const heading = widget.title?.trim() || 'Featured Projects';
  const maxItems = Math.max(1, Math.min(4, widget.maxItems ?? 4));
  const projects = profile.projects
    .filter((p) => p.name.trim() || p.description.trim())
    .slice(0, maxItems);
  const variant = widget.variant || 'cards-grid';

  if (projects.length === 0) {
    const height = 128;
    const body = `
    <text x="24" y="36" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <text x="${Math.round(width / 2)}" y="84" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12">Import GitHub repositories or add projects to showcase your work.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Variant: spotlight-table (Markdown table + clickable repo/demo Shields) --- */
  if (variant === 'spotlight-table') {
    const shieldsBase = 'https://' + 'img.shields.io/badge/';
    const labelBg = stripHash(palette.badgeLabelBg, '161B22');
    const primaryHex = stripHash(palette.primary, '6366F1');
    const accentHex = stripHash(palette.accent, '10B981');

    const rowsMd = projects.map((p) => {
      const titleCell = p.url.trim()
        ? `[**${escapeMdCell(p.name)}**](${p.url.trim()})`
        : `**${escapeMdCell(p.name)}**`;
      const descCell = escapeMdCell(truncateText(p.description || 'Software project', 96));
      const stackCell = `\`${escapeMdCell(p.stack || 'Open Source')}\``;
      const links: string[] = [];
      if (p.url.trim()) {
        links.push(
          `<a href="${p.url.trim()}" target="_blank" rel="noopener noreferrer"><img src="${shieldsBase}CODE-REPO-${primaryHex}?style=flat-square&logo=github&logoColor=white&labelColor=${labelBg}" alt="Code" /></a>`
        );
      }
      if (p.demoUrl.trim()) {
        links.push(
          `<a href="${p.demoUrl.trim()}" target="_blank" rel="noopener noreferrer"><img src="${shieldsBase}LIVE-DEMO-${accentHex}?style=flat-square&logo=vercel&logoColor=white&labelColor=${labelBg}" alt="Demo" /></a>`
        );
      }
      const actionCell = links.length > 0 ? links.join(' ') : '—';
      return `| ${titleCell} | ${descCell} | ${stackCell} | ${actionCell} |`;
    });

    const titleLine = widget.showHeading !== false ? `### ${escapeXml(heading)}\n\n` : '';
    const table = `${titleLine}| Project | Summary | Stack | Links |\n| :--- | :--- | :--- | :--- |\n${rowsMd.join('\n')}`;

    return {
      kind: 'markdown',
      markdown: table,
      altText: heading,
    };
  }

  /* --- Variant: compact-list (sleek single-column animated SVG list) --- */
  if (variant === 'compact-list') {
    const padX = width >= 480 ? 26 : 18;
    const rowH = 66;
    const startY = 58;
    const height = startY + projects.length * rowH + 16;

    const listSvg = projects
      .map((proj, idx) => {
        const y = startY + idx * rowH;
        const maxDescChars = Math.max(28, Math.floor((width - padX * 2 - 20) / 6.7));
        const badgeText = proj.stars ? `★ ${proj.stars}` : proj.category || 'REPO';
        return `
    ${idx > 0 ? `<line x1="${padX}" y1="${y - 6}" x2="${width - padX}" y2="${y - 6}" stroke="${palette.border}" stroke-opacity="0.7"/>` : ''}
    <circle cx="${padX + 6}" cy="${y + 14}" r="3.5" fill="${idx % 2 === 0 ? palette.primary : palette.accent}"/>
    <text x="${padX + 18}" y="${y + 18}" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(truncateText(proj.name, 34))}</text>
    <text x="${width - padX}" y="${y + 18}" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="11" font-weight="700">${escapeXml(badgeText)}</text>
    <text x="${padX + 18}" y="${y + 38}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${scaledFont(11.5, doc.typography)}">${escapeXml(truncateText(proj.description || 'Software project built on GitHub.', maxDescChars))}</text>
    <text x="${padX + 18}" y="${y + 54}" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5">${escapeXml(truncateText(proj.stack || 'Open Source', maxDescChars))}</text>`;
      })
      .join('');

    const body = `
    <rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>
    <text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    ${listSvg}`;

    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  /* --- Default Variant: cards-grid (2-col on >=680px, 1-col on narrower slots) --- */
  const padX = width >= 480 ? 24 : 16;
  const cols = width >= 680 && projects.length > 1 ? 2 : 1;
  const gap = 14;
  const cardW = Math.floor((width - padX * 2 - (cols - 1) * gap) / cols);
  const cardH = 136;
  const rows = Math.ceil(projects.length / cols);
  const startY = 56;
  const height = startY + rows * cardH + (rows - 1) * gap + 22;

  const descFont = scaledFont(11.8, doc.typography);
  const descLineH = lineAdvance(descFont, doc.typography);

  const cardsSvg = projects
    .map((proj, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gap);
      const y = startY + row * (cardH + gap);
      const accentBarColor = idx % 2 === 0 ? palette.primary : palette.accent;
      const descLines = wrapTextLines(
        proj.description || 'Software project built and maintained on GitHub.',
        cardW - 36,
        descFont,
        doc.typography,
        2
      );
      const rightTag = proj.stars
        ? `★ ${proj.stars}`
        : proj.demoUrl.trim()
          ? 'LIVE ↗'
          : 'GITHUB →';

      const descMarkup = descLines
        .map(
          (line, li) =>
            `<text x="${x + 18}" y="${y + 62 + li * descLineH}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${descFont}"${spacingAttrs}>${escapeXml(line)}</text>`
        )
        .join('\n    ');

      return `
    <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="10" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1.1"/>
    <rect x="${x}" y="${y}" width="${cardW}" height="3.5" rx="2" fill="${accentBarColor}"/>
    <text x="${x + 18}" y="${y + 34}" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(14.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(truncateText(proj.name, Math.max(16, Math.floor((cardW - 105) / 8.2))))}</text>
    <text x="${x + cardW - 18}" y="${y + 33}" text-anchor="end" fill="${accentBarColor}" font-family="${fonts.mono}" font-size="10.5" font-weight="700">${escapeXml(rightTag)}</text>
    ${descMarkup}
    <line x1="${x + 18}" y1="${y + cardH - 34}" x2="${x + cardW - 18}" y2="${y + cardH - 34}" stroke="${palette.border}" stroke-opacity="0.6"/>
    <text x="${x + 18}" y="${y + cardH - 14}" fill="${palette.accent}" font-family="${fonts.mono}" font-size="10.5">${escapeXml(truncateText(proj.stack || 'Open Source', Math.max(18, Math.floor((cardW - 36) / 6.6))))}</text>`;
    })
    .join('');

  const body = `
  <rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>
  <text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(heading)}</text>
  <text x="${width - padX}" y="35" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.5">${projects.length} FEATURED</text>
  ${cardsSvg}`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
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
   3. CAREER & EDUCATION TIMELINE WIDGET (TIMELINE CARD / GIT COMMIT LOG)
   ============================================================================ */

export function renderJourneyWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const spacingAttrs = buildTextSpacingAttrs(doc.typography);
  const heading = widget.title?.trim() || 'Experience & Journey';
  const maxItems = Math.max(1, Math.min(5, widget.maxItems ?? 4));
  const items = profile.journey
    .filter((j) => j.title.trim() || j.organization.trim())
    .slice(0, maxItems);
  const variant = widget.variant || 'timeline-card';

  if (items.length === 0) {
    const height = 128;
    const body = `
    <text x="24" y="36" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15, doc.typography)}" font-weight="700">${escapeXml(heading)}</text>
    <text x="${Math.round(width / 2)}" y="84" text-anchor="middle" fill="${palette.muted}" font-family="${fonts.body}" font-size="12">Upload your CV or add milestones to render your career timeline.</text>`;
    return {
      kind: 'svg',
      altText: heading,
      svg: wrapAnimatedSvgCard({
        uid,
        width,
        height,
        ariaLabel: heading,
        palette,
        typography: doc.typography,
        animation: doc.animation,
        surfaceMode,
        body,
      }),
    };
  }

  const padX = width >= 480 ? 26 : 18;
  const isGitLog = variant === 'git-log';
  const detailFont = scaledFont(11.5, doc.typography);
  const detailLineH = lineAdvance(detailFont, doc.typography);

  const nodeX = padX + 10;
  const contentX = isGitLog ? padX + 30 : padX + 32;
  const contentW = width - contentX - padX;

  interface LaidOutMilestone {
    y: number;
    titleLine: string;
    period: string;
    detailLines: string[];
    hash: string;
  }

  const laidOut: LaidOutMilestone[] = [];
  let cursorY = 66;

  items.forEach((item, idx) => {
    const titleLine = [item.title.trim(), item.organization.trim()]
      .filter(Boolean)
      .join(isGitLog ? ' @ ' : ' · ');
    const detailLines = item.detail.trim()
      ? wrapTextLines(item.detail.trim(), contentW, detailFont, doc.typography, 2)
      : [];
    const hash = `${(idx + 3).toString(16)}a${((idx + 7) * 19).toString(16).slice(-2)}f${idx + 1}`;
    laidOut.push({
      y: cursorY,
      titleLine,
      period: item.period.trim() || 'Present',
      detailLines,
      hash,
    });
    cursorY += 30 + detailLines.length * detailLineH + 14;
  });

  const height = Math.max(150, Math.round(cursorY + 12));
  const firstNodeY = laidOut[0].y - 4;
  const lastNodeY = laidOut[laidOut.length - 1].y - 4;

  const pulseCss = doc.animation.enabled
    ? `@keyframes ${uid}-nd { 0%,100% { r: 4.5; } 50% { r: 6; } } .${uid}-head-node { animation: ${uid}-nd 2.4s ease-in-out infinite; }`
    : '';

  const rowsSvg = laidOut
    .map((m, idx) => {
      const showRightPeriod = width >= 460;
      const titleMaxChars = showRightPeriod
        ? Math.max(20, Math.floor((contentW - 115) / 7.5))
        : Math.max(18, Math.floor(contentW / 7.5));

      const detailsMarkup = m.detailLines
        .map(
          (line, li) =>
            `<text x="${contentX}" y="${m.y + (showRightPeriod ? 20 : 34) + li * detailLineH}" fill="${palette.muted}" font-family="${isGitLog ? fonts.mono : fonts.body}" font-size="${detailFont}"${spacingAttrs}>${escapeXml(line)}</text>`
        )
        .join('\n    ');

      const hashPrefix = isGitLog
        ? `<tspan fill="${palette.accent}" font-family="${fonts.mono}">${m.hash} </tspan>`
        : '';

      return `
    <circle class="${idx === 0 ? `${uid}-head-node` : ''}" cx="${nodeX}" cy="${m.y - 4}" r="${idx === 0 ? 5 : 4}" fill="${idx === 0 ? palette.primary : palette.cardBg}" stroke="${idx === 0 ? palette.accent : palette.primary}" stroke-width="2"/>
    <text x="${contentX}" y="${m.y}" fill="${palette.text}" font-family="${isGitLog ? fonts.mono : fonts.display}" font-size="${scaledFont(13, doc.typography)}" font-weight="700"${spacingAttrs}>${hashPrefix}${escapeXml(truncateText(m.titleLine, titleMaxChars))}</text>
    ${
      showRightPeriod
        ? `<text x="${width - padX}" y="${m.y}" text-anchor="end" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10.5" font-weight="600">${escapeXml(truncateText(m.period, 22))}</text>`
        : `<text x="${contentX}" y="${m.y + 15}" fill="${palette.primary}" font-family="${fonts.mono}" font-size="10.5" font-weight="600">${escapeXml(truncateText(m.period, 26))}</text>`
    }
    ${detailsMarkup}`;
    })
    .join('');

  const headerMarkup = isGitLog
    ? `<text x="${padX}" y="35" fill="${palette.primary}" font-family="${fonts.mono}" font-size="12" font-weight="700">$ git log --graph --career</text>`
    : `<rect x="${padX}" y="20" width="4" height="18" rx="2" fill="${palette.primary}"/>
  <text x="${padX + 14}" y="35" fill="${palette.text}" font-family="${fonts.display}" font-size="${scaledFont(15.5, doc.typography)}" font-weight="700"${spacingAttrs}>${escapeXml(heading)}</text>`;

  const body = `
  ${headerMarkup}
  <line x1="${padX}" y1="48" x2="${width - padX}" y2="48" stroke="${palette.border}"/>
  ${laidOut.length > 1 ? `<line x1="${nodeX}" y1="${firstNodeY}" x2="${nodeX}" y2="${lastNodeY}" stroke="${palette.border}" stroke-width="2" stroke-dasharray="${isGitLog ? '4 4' : 'none'}"/>` : ''}
  ${rowsSvg}`;

  return {
    kind: 'svg',
    altText: heading,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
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