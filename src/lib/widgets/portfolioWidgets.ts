import { ensureContrastColor } from '../colorContrast';
import { escapeMarkdownLinkUrl, sanitizeHref } from '../sanitize';
import type {
  CertificationItem,
  OpenSourceContributionItem,
  PublicationItem,
} from '../types';
import { classifyLinkTarget } from './showcaseWidgets';
import {
  buildTextSpacingAttrs,
  compactPhraseNoEllipsis,
  escapeXml,
  fitInlineFontSize,
  getFontStack,
  lineAdvance,
  scaledFont,
  wrapAnimatedSvgCard,
  wrapTextLines,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';

function buildHeaderMarkup(
  ctx: WidgetRenderContext,
  defaultTitle: string,
  subtitle: string
): { markup: string; contentStartY: number } {
  const { widget, width, palette, doc, uid } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const showHeading = widget.showHeading !== false;
  if (!showHeading) {
    return { markup: '', contentStartY: 22 };
  }

  const padX = width >= 500 ? 24 : 18;
  const heading = compactPhraseNoEllipsis(widget.title || defaultTitle, width >= 500 ? 44 : 28);
  const titleSize = scaledFont(width >= 500 ? 15.5 : 13.8, doc.typography);
  const subSize = scaledFont(10.5, doc.typography);
  const spacing = buildTextSpacingAttrs(doc.typography);

  const subMarkup = subtitle
    ? `<text x="${width - padX}" y="30" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="${subSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(subtitle)}</text>`
    : '';

  const markup = `
    <rect x="${padX}" y="19" width="4" height="16" rx="2" fill="url(#${uid}-accent)" />
    <text x="${padX + 12}" y="32" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize.toFixed(1)}" font-weight="700"${spacing}>${escapeXml(heading)}</text>
    ${subMarkup}
    <line x1="${padX}" y1="45" x2="${width - padX}" y2="45" stroke="${palette.border}" stroke-opacity="0.7" stroke-width="1" />
  `;
  return { markup, contentStartY: 58 };
}

function buildFooterLinksRow(
  items: Array<{ label: string; url: string; colorHex: string; logo?: string }>,
  align: 'left' | 'center'
): string | undefined {
  const valid = items.filter((item) => Boolean(item.url));
  if (valid.length === 0) return undefined;
  const alignAttr = align === 'center' ? 'center' : 'left';
  const tags = valid.map((item) => {
    const safeUrl = sanitizeHref(item.url, { allowMailto: true });
    if (!safeUrl) return '';
    const cleanLabel = compactPhraseNoEllipsis(item.label, 24)
      .replace(/-/g, '--')
      .replace(/_/g, '__');
    const hex = item.colorHex.replace(/^#/, '') || '6366F1';
    const logoPart = item.logo ? `&logo=${encodeURIComponent(item.logo)}&logoColor=white` : '';
    const badgeSrc = `https://img.shields.io/badge/${encodeURIComponent(cleanLabel)}-${hex}?style=flat-square${logoPart}`;
    const safeHref = escapeMarkdownLinkUrl(safeUrl);
    return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer"><img src="${badgeSrc}" alt="${escapeXml(item.label)}" /></a>`;
  }).filter(Boolean);
  if (tags.length === 0) return undefined;
  return `<p align="${alignAttr}">\n  ${tags.join(' ')}\n</p>`;
}

function buildEmptyHintCard(
  ctx: WidgetRenderContext,
  defaultTitle: string,
  badge: string,
  heading: string,
  hint: string
): WidgetRenderOutput {
  const { width, palette, doc, uid, surfaceMode, targetHeight } = ctx;
  const fonts = getFontStack(doc.typography.fontId);
  const padX = width >= 500 ? 24 : 18;
  const hdr = buildHeaderMarkup(ctx, defaultTitle, badge);
  const bodySize = scaledFont(12.2, doc.typography);
  const subSize = scaledFont(10.8, doc.typography);
  const hintLines = wrapTextLines(hint, Math.max(120, width - padX * 2 - 28), subSize, doc.typography, 2);
  const naturalH = hdr.contentStartY + 52 + hintLines.length * lineAdvance(subSize, doc.typography);
  const height = Math.max(128, naturalH);

  const body = `
    ${hdr.markup}
    <rect x="${padX}" y="${hdr.contentStartY}" width="${width - padX * 2}" height="${Math.max(54, height - hdr.contentStartY - 16)}" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-dasharray="4 4" stroke-width="1" />
    <text x="${padX + 14}" y="${hdr.contentStartY + 24}" fill="${palette.text}" font-family="${fonts.display}" font-size="${bodySize.toFixed(1)}" font-weight="600">${escapeXml(heading)}</text>
    ${hintLines
      .map(
        (line, idx) =>
          `<text x="${padX + 14}" y="${hdr.contentStartY + 42 + idx * lineAdvance(subSize, doc.typography)}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${subSize.toFixed(1)}">${escapeXml(line)}</text>`
      )
      .join('\n')}
  `;

  return {
    kind: 'svg',
    altText: ctx.widget.title || defaultTitle,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight,
      ariaLabel: ctx.widget.title || defaultTitle,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      chromeTitle: ctx.widget.title || defaultTitle,
      body,
    }),
  };
}

/* ============================================================================
   1. PUBLICATIONS & AWARDS WIDGET (T35)
   ============================================================================ */

export function renderPublicationsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid, targetHeight } = ctx;
  const maxItems = Math.max(1, Math.min(6, widget.maxItems ?? 4));
  const items: PublicationItem[] = (profile.publications ?? []).slice(0, maxItems);
  const title = widget.title || 'Publications & Awards';

  if (items.length === 0) {
    return buildEmptyHintCard(
      ctx,
      title,
      '0 ITEMS',
      'No publications or awards yet',
      'Add papers, DOI links, or honors in the Studio Data tab or import from your CV.'
    );
  }

  const fonts = getFontStack(doc.typography.fontId);
  const padX = width >= 500 ? 24 : 18;
  const cardW = width - padX * 2;
  const variant = widget.variant || 'academic-cards';
  const subLabel = `${items.length} ${items.length === 1 ? 'ENTRY' : 'ENTRIES'}`;
  const hdr = buildHeaderMarkup(ctx, title, subLabel);
  const spacing = buildTextSpacingAttrs(doc.typography);

  const paperTone = ensureContrastColor(palette.primary, palette.cardBg, 3.2);
  const awardTone = ensureContrastColor(palette.accent, palette.cardBg, 3.2);

  let y = hdr.contentStartY;
  const parts: string[] = [hdr.markup];

  if (variant === 'compact-list') {
    const titleSize = scaledFont(12.2, doc.typography);
    const metaSize = scaledFont(10.2, doc.typography);
    const maxTitleChars = Math.max(24, Math.floor((cardW - 86) / 6.7));
    items.forEach((item, idx) => {
      const isAward = item.kind === 'award';
      const tone = isAward ? awardTone : paperTone;
      const pill = isAward ? 'AWARD' : 'PAPER';
      const lineTitle = compactPhraseNoEllipsis(item.title, maxTitleChars);
      const venueLine = [item.venue, item.year].filter(Boolean).join(' · ');

      if (idx > 0) {
        parts.push(
          `<line x1="${padX}" y1="${y - 6}" x2="${width - padX}" y2="${y - 6}" stroke="${palette.border}" stroke-opacity="0.45" stroke-width="1" />`
        );
      }

      parts.push(`
        <rect x="${padX}" y="${y}" width="52" height="19" rx="5" fill="${tone}" fill-opacity="0.16" stroke="${tone}" stroke-opacity="0.55" stroke-width="1" />
        <text x="${padX + 26}" y="${y + 13}" text-anchor="middle" fill="${tone}" font-family="${fonts.mono}" font-size="9.0" font-weight="700" letter-spacing="0.4">${pill}</text>
        <text x="${padX + 62}" y="${y + 13}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(lineTitle)}</text>
        <text x="${padX + 62}" y="${y + 30}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${metaSize.toFixed(1)}"${spacing}>${escapeXml(compactPhraseNoEllipsis(venueLine, maxTitleChars + 6))}</text>
      `);
      y += 46;
    });
  } else {
    // 'academic-cards' (default)
    const titleSize = scaledFont(width >= 500 ? 12.8 : 11.8, doc.typography);
    const metaSize = scaledFont(10.3, doc.typography);
    const maxChars = Math.max(24, Math.floor((cardW - 30) / (titleSize * 0.54)));

    items.forEach((item) => {
      const isAward = item.kind === 'award';
      const tone = isAward ? awardTone : paperTone;
      const badgeLabel = isAward ? 'AWARD' : 'PAPER';
      const wrapped = wrapTextLines(item.title, Math.max(140, cardW - 28), titleSize, doc.typography, 2);
      const boxH = 44 + (wrapped.length - 1) * lineAdvance(titleSize, doc.typography) + 12;
      const safeVenue = compactPhraseNoEllipsis(item.venue || (isAward ? 'Honor' : 'Publication'), maxChars + 6);

      parts.push(`
        <rect x="${padX}" y="${y}" width="${cardW}" height="${boxH}" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1" />
        <rect x="${padX}" y="${y + 10}" width="3" height="${boxH - 20}" rx="1.5" fill="${tone}" />
        <rect x="${padX + 12}" y="${y + 10}" width="50" height="17" rx="4" fill="${tone}" fill-opacity="0.16" />
        <text x="${padX + 37}" y="${y + 21.5}" text-anchor="middle" fill="${tone}" font-family="${fonts.mono}" font-size="8.6" font-weight="700" letter-spacing="0.4">${badgeLabel}</text>
        ${item.year ? `<text x="${width - padX - 12}" y="${y + 22}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.0" font-weight="700">${escapeXml(item.year)}</text>` : ''}
        ${wrapped
          .map(
            (ln, li) =>
              `<text x="${padX + 12}" y="${y + 42 + li * lineAdvance(titleSize, doc.typography)}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(ln)}</text>`
          )
          .join('\n')}
        <text x="${padX + 12}" y="${y + boxH - 10}" fill="${palette.muted}" font-family="${fonts.body}" font-size="${metaSize.toFixed(1)}"${spacing}>${escapeXml(safeVenue)}</text>
      `);
      y += boxH + 10;
    });
  }

  const height = Math.max(132, y + 10);
  const footerLinks = items
    .filter((i) => Boolean(i.url))
    .map((i) => {
      const target = classifyLinkTarget(i.url || '');
      return {
        label: `${i.kind === 'award' ? 'Award' : target.badgeText}: ${compactPhraseNoEllipsis(i.title, 18)}`,
        url: i.url || '',
        colorHex: i.kind === 'award' ? palette.accent : palette.primary,
        logo: i.kind === 'award' ? undefined : target.logo,
      };
    });

  return {
    kind: 'svg',
    altText: title,
    footerMarkdown: buildFooterLinksRow(footerLinks, widget.align ?? doc.alignment),
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight,
      ariaLabel: title,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      chromeTitle: title,
      body: parts.join('\n'),
    }),
  };
}

/* ============================================================================
   2. OPEN-SOURCE CONTRIBUTIONS WIDGET (T36 — AUTO-HIDDEN WHEN EMPTY)
   ============================================================================ */

export function renderOpenSourceWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid, targetHeight } = ctx;
  const maxItems = Math.max(1, Math.min(6, widget.maxItems ?? 4));
  const rawItems: OpenSourceContributionItem[] = profile.openSourceContributions ?? [];
  const title = widget.title || 'Open-Source Contributions';

  if (rawItems.length === 0) {
    return {
      kind: 'markdown',
      markdown: '',
      altText: title,
      omitted: true,
    };
  }

  const items = rawItems.slice(0, maxItems);
  const fonts = getFontStack(doc.typography.fontId);
  const padX = width >= 500 ? 24 : 18;
  const cardW = width - padX * 2;
  const variant = widget.variant || 'pr-ledger';
  const mergedCount = rawItems.filter((i) => i.kind === 'pr' && i.state === 'merged').length;
  const subtitle =
    mergedCount > 0
      ? `${mergedCount} MERGED`
      : `${rawItems.length} ${rawItems.length === 1 ? 'ITEM' : 'ITEMS'}`;
  const hdr = buildHeaderMarkup(ctx, title, subtitle);
  const spacing = buildTextSpacingAttrs(doc.typography);

  const mergedTone = ensureContrastColor('#10B981', palette.cardBg, 3.0);
  const openTone = ensureContrastColor(palette.primary, palette.cardBg, 3.0);
  const closedTone = ensureContrastColor(palette.muted, palette.cardBg, 2.5);

  let y = hdr.contentStartY;
  const parts: string[] = [hdr.markup];

  if (variant === 'repo-summary') {
    const repoMap = new Map<string, { repo: string; merged: number; open: number; issues: number; url: string }>();
    for (const item of rawItems) {
      const key = item.repo.trim() || 'open-source';
      const entry = repoMap.get(key) ?? {
        repo: key,
        merged: 0,
        open: 0,
        issues: 0,
        url: item.url || `https://github.com/${key}`,
      };
      if (item.kind === 'issue') entry.issues += 1;
      else if (item.state === 'merged') entry.merged += 1;
      else entry.open += 1;
      repoMap.set(key, entry);
    }
    const groups = [...repoMap.values()].slice(0, maxItems);
    const maxTotal = Math.max(1, ...groups.map((g) => g.merged + g.open + g.issues));

    groups.forEach((g) => {
      const total = g.merged + g.open + g.issues;
      const barMaxW = Math.max(60, cardW - 24);
      const fillW = Math.max(18, Math.round((total / maxTotal) * barMaxW));
      const repoLabel = compactPhraseNoEllipsis(g.repo, width >= 500 ? 38 : 24);
      const counts = [
        g.merged > 0 ? `${g.merged} merged PR` : '',
        g.open > 0 ? `${g.open} open PR` : '',
        g.issues > 0 ? `${g.issues} issue` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      parts.push(`
        <rect x="${padX}" y="${y}" width="${cardW}" height="48" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1" />
        <text x="${padX + 12}" y="${y + 20}" fill="${palette.text}" font-family="${fonts.mono}" font-size="${fitInlineFontSize(repoLabel, cardW - 140, 11.8, 9.5).toFixed(1)}" font-weight="700"${spacing}>${escapeXml(repoLabel)}</text>
        <text x="${width - padX - 12}" y="${y + 20}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.0">${escapeXml(counts)}</text>
        <rect x="${padX + 12}" y="${y + 31}" width="${barMaxW}" height="6" rx="3" fill="${palette.border}" fill-opacity="0.45" />
        <rect x="${padX + 12}" y="${y + 31}" width="${fillW}" height="6" rx="3" fill="${mergedTone}" />
      `);
      y += 58;
    });
  } else {
    // 'pr-ledger' (default)
    const titleSize = scaledFont(width >= 500 ? 12.2 : 11.4, doc.typography);
    const maxTitleChars = Math.max(22, Math.floor((cardW - 32) / (titleSize * 0.56)));
    items.forEach((item) => {
      const stateTone =
        item.state === 'merged' ? mergedTone : item.state === 'open' ? openTone : closedTone;
      const stateLabel =
        item.kind === 'issue'
          ? item.state === 'closed'
            ? 'ISSUE'
            : 'OPEN ISSUE'
          : item.state.toUpperCase();
      const repoLabel = compactPhraseNoEllipsis(item.repo, width >= 500 ? 32 : 20);
      const prTitle = compactPhraseNoEllipsis(item.title, maxTitleChars);
      const pillW = Math.max(54, stateLabel.length * 6.4 + 14);

      parts.push(`
        <rect x="${padX}" y="${y}" width="${cardW}" height="56" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1" />
        <rect x="${padX + 12}" y="${y + 10}" width="${pillW}" height="17" rx="4" fill="${stateTone}" fill-opacity="0.16" stroke="${stateTone}" stroke-opacity="0.55" stroke-width="0.9" />
        <text x="${padX + 12 + pillW / 2}" y="${y + 21.5}" text-anchor="middle" fill="${stateTone}" font-family="${fonts.mono}" font-size="8.4" font-weight="700" letter-spacing="0.4">${stateLabel}</text>
        <text x="${padX + 20 + pillW}" y="${y + 21.5}" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.2" font-weight="600">${escapeXml(repoLabel)}</text>
        ${item.date && width >= 425 ? `<text x="${width - padX - 12}" y="${y + 21.5}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="9.5">${escapeXml(item.date)}</text>` : ''}
        <text x="${padX + 12}" y="${y + 42}" fill="${palette.text}" font-family="${fonts.body}" font-size="${titleSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(prTitle)}</text>
      `);
      y += 66;
    });
  }

  const height = Math.max(128, y + 6);
  const footerLinks = items
    .filter((item) => Boolean(item.url))
    .map((item) => ({
      label: compactPhraseNoEllipsis(item.repo, 22),
      url: item.url || '',
      colorHex: item.state === 'merged' ? '059669' : palette.primary,
      logo: 'github',
    }));

  return {
    kind: 'svg',
    altText: title,
    footerMarkdown: buildFooterLinksRow(footerLinks, widget.align ?? doc.alignment),
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight,
      ariaLabel: title,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      chromeTitle: title,
      body: parts.join('\n'),
    }),
  };
}

/* ============================================================================
   3. CERTIFICATIONS WIDGET (T38)
   ============================================================================ */

export function renderCertificationsWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid, targetHeight } = ctx;
  const maxItems = Math.max(1, Math.min(6, widget.maxItems ?? 4));
  const items: CertificationItem[] = (profile.certifications ?? []).slice(0, maxItems);
  const title = widget.title || 'Certifications';

  if (items.length === 0) {
    return buildEmptyHintCard(
      ctx,
      title,
      '0 CERTS',
      'No certifications added yet',
      'Add licenses or verified credentials in the Studio Data tab or import from your CV.'
    );
  }

  const fonts = getFontStack(doc.typography.fontId);
  const padX = width >= 500 ? 24 : 18;
  const cardW = width - padX * 2;
  const variant = widget.variant || 'credential-grid';
  const hdr = buildHeaderMarkup(ctx, title, `${items.length} VERIFIED`);
  const spacing = buildTextSpacingAttrs(doc.typography);
  const accentTone = ensureContrastColor(palette.accent, palette.cardBg, 3.2);

  let y = hdr.contentStartY;
  const parts: string[] = [hdr.markup];

  if (variant === 'minimal-list') {
    const titleSize = scaledFont(12.0, doc.typography);
    items.forEach((cert, idx) => {
      if (idx > 0) {
        parts.push(
          `<line x1="${padX}" y1="${y - 6}" x2="${width - padX}" y2="${y - 6}" stroke="${palette.border}" stroke-opacity="0.45" stroke-width="1" />`
        );
      }
      const maxChars = Math.max(20, Math.floor((cardW - 60) / 6.6));
      parts.push(`
        <circle cx="${padX + 6}" cy="${y + 10}" r="4" fill="${accentTone}" />
        <text x="${padX + 18}" y="${y + 14}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(compactPhraseNoEllipsis(cert.name, maxChars))}</text>
        ${cert.year ? `<text x="${width - padX}" y="${y + 14}" text-anchor="end" fill="${palette.muted}" font-family="${fonts.mono}" font-size="10.0" font-weight="700">${escapeXml(cert.year)}</text>` : ''}
        <text x="${padX + 18}" y="${y + 30}" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.2"${spacing}>${escapeXml(compactPhraseNoEllipsis(cert.issuer, maxChars))}</text>
      `);
      y += 46;
    });
  } else {
    // 'credential-grid' (2 columns on full width, 1 column on split slots)
    const cols = width >= 680 && items.length >= 2 ? 2 : 1;
    const gap = 12;
    const cellW = cols === 2 ? Math.floor((cardW - gap) / 2) : cardW;
    const cellH = 68;
    const titleSize = scaledFont(12.0, doc.typography);
    const maxNameChars = Math.max(18, Math.floor((cellW - 28) / (titleSize * 0.56)));

    items.forEach((cert, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cellW + gap);
      const cy = hdr.contentStartY + row * (cellH + 10);
      const nameWrapped = wrapTextLines(cert.name, Math.max(130, cellW - 28), titleSize, doc.typography, 2);
      const issuerLine = [cert.issuer, cert.year].filter(Boolean).join(' · ');

      parts.push(`
        <rect x="${x}" y="${cy}" width="${cellW}" height="${cellH}" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1" />
        <rect x="${x}" y="${cy + 12}" width="3" height="${cellH - 24}" rx="1.5" fill="${accentTone}" />
        ${nameWrapped
          .map(
            (ln, li) =>
              `<text x="${x + 14}" y="${cy + 24 + li * 15}" fill="${palette.text}" font-family="${fonts.display}" font-size="${titleSize.toFixed(1)}" font-weight="600"${spacing}>${escapeXml(ln)}</text>`
          )
          .join('\n')}
        <text x="${x + 14}" y="${cy + cellH - 12}" fill="${palette.muted}" font-family="${fonts.body}" font-size="10.0"${spacing}>${escapeXml(compactPhraseNoEllipsis(issuerLine, maxNameChars + 4))}</text>
      `);
    });
    const rows = Math.ceil(items.length / cols);
    y = hdr.contentStartY + rows * (cellH + 10);
  }

  const height = Math.max(128, y + 6);
  const footerLinks = items
    .filter((c) => Boolean(c.url))
    .map((c) => ({
      label: `Verify: ${compactPhraseNoEllipsis(c.name, 18)}`,
      url: c.url || '',
      colorHex: palette.accent,
    }));

  return {
    kind: 'svg',
    altText: title,
    footerMarkdown: buildFooterLinksRow(footerLinks, widget.align ?? doc.alignment),
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight,
      ariaLabel: title,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      chromeTitle: title,
      body: parts.join('\n'),
    }),
  };
}

/* ============================================================================
   4. SERVICES & HIRE ME WIDGET (T38)
   ============================================================================ */

export function renderServicesWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const { profile, doc, widget, width, palette, surfaceMode, uid, targetHeight } = ctx;
  const title = widget.title || 'Services & Hire Me';
  const fonts = getFontStack(doc.typography.fontId);
  const padX = width >= 500 ? 24 : 18;
  const cardW = width - padX * 2;
  const spacing = buildTextSpacingAttrs(doc.typography);

  const allowMailto = doc.emailVisibility !== 'hide';
  const fallbackCtaUrl =
    profile.portfolio ||
    profile.linkedin ||
    (allowMailto && profile.email ? `mailto:${profile.email}` : '');

  const svc = profile.services;
  const headline = (svc?.headline || 'Available for Engineering & Consulting').trim();
  const availability = (
    svc?.availability ||
    (profile.statusPreset === 'Other' ? profile.statusCustom : profile.statusPreset) ||
    'Open to Opportunities'
  ).trim();
  const offerings = (
    svc?.offerings && svc.offerings.length > 0
      ? svc.offerings
      : (profile.skills ?? []).slice(0, 3).map((s) => `${s} Development`)
  )
    .map((o) => o.trim())
    .filter(Boolean)
    .slice(0, 6);
  const ctaLabel = (svc?.ctaLabel || 'Get in Touch').trim();
  const rawCtaUrl = (svc?.ctaUrl || fallbackCtaUrl || '').trim();
  const ctaUrl =
    !allowMailto && rawCtaUrl.toLowerCase().startsWith('mailto:')
      ? profile.portfolio || profile.linkedin || ''
      : sanitizeHref(rawCtaUrl, { allowMailto });

  const availTone = ensureContrastColor('#10B981', palette.cardBg, 3.0);
  const pillTone = ensureContrastColor(palette.primary, palette.cardBg, 3.0);
  const pulseAnim = doc.animation.enabled
    ? `<animate attributeName="opacity" values="1;0.35;1" dur="2.2s" repeatCount="indefinite" />`
    : '';

  const hdr = buildHeaderMarkup(ctx, title, '');
  const variant = widget.variant || 'hire-me-card';

  let y = hdr.contentStartY;
  const parts: string[] = [hdr.markup];

  // Availability beacon pill
  const cleanAvail = compactPhraseNoEllipsis(availability, width >= 500 ? 40 : 26);
  const availPillW = Math.min(cardW, Math.max(110, Math.round(cleanAvail.length * 6.4 + 34)));
  parts.push(`
    <rect x="${padX}" y="${y}" width="${availPillW}" height="22" rx="11" fill="${availTone}" fill-opacity="0.14" stroke="${availTone}" stroke-opacity="0.5" stroke-width="1" />
    <circle cx="${padX + 12}" cy="${y + 11}" r="3.6" fill="${availTone}">${pulseAnim}</circle>
    <text x="${padX + 22}" y="${y + 14.5}" fill="${availTone}" font-family="${fonts.mono}" font-size="9.6" font-weight="700">${escapeXml(cleanAvail)}</text>
  `);
  y += 32;

  const headSize = scaledFont(variant === 'freelance-strip' ? 14.2 : 16.0, doc.typography);
  const headLines = wrapTextLines(headline, Math.max(140, cardW), headSize, doc.typography, 2);
  headLines.forEach((ln, li) => {
    parts.push(
      `<text x="${padX}" y="${y + 16 + li * lineAdvance(headSize, doc.typography)}" fill="${palette.text}" font-family="${fonts.display}" font-size="${headSize.toFixed(1)}" font-weight="800"${spacing}>${escapeXml(ln)}</text>`
    );
  });
  y += headLines.length * lineAdvance(headSize, doc.typography) + 12;

  // Wrapped offering pills
  if (offerings.length > 0) {
    let px = padX;
    let py = y;
    const maxPx = width - padX;
    const pillH = 24;
    for (const rawOffer of offerings) {
      const offer = compactPhraseNoEllipsis(rawOffer, 26);
      const pw = Math.min(cardW, Math.max(66, Math.round(offer.length * 6.5 + 22)));
      if (px + pw > maxPx && px > padX) {
        px = padX;
        py += pillH + 8;
      }
      parts.push(`
        <rect x="${px}" y="${py}" width="${pw}" height="${pillH}" rx="7" fill="${pillTone}" fill-opacity="0.12" stroke="${pillTone}" stroke-opacity="0.4" stroke-width="1" />
        <text x="${px + pw / 2}" y="${py + 15.5}" text-anchor="middle" fill="${palette.text}" font-family="${fonts.body}" font-size="10.4" font-weight="600">${escapeXml(offer)}</text>
      `);
      px += pw + 8;
    }
    y = py + pillH + 12;
  }

  const height = Math.max(variant === 'freelance-strip' ? 124 : 142, y + 6);
  const footerMarkdown = ctaUrl
    ? buildFooterLinksRow(
        [{ label: ctaLabel, url: ctaUrl, colorHex: palette.primary }],
        widget.align ?? doc.alignment
      )
    : undefined;

  return {
    kind: 'svg',
    altText: title,
    footerMarkdown,
    svg: wrapAnimatedSvgCard({
      uid,
      width,
      height,
      targetHeight,
      ariaLabel: title,
      palette,
      typography: doc.typography,
      animation: doc.animation,
      surfaceMode,
      chrome: doc.cardChrome,
      chromeTitle: title,
      body: parts.join('\n'),
    }),
  };
}
