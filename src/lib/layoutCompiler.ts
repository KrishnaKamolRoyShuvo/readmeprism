import type { ProfileData, SurfaceMode } from './types';
import {
  ROW_HTML_PERCENTAGES,
  ROW_SLOT_SIZES,
  type LayoutDocument,
  type LayoutRow,
  type SlotSizeKey,
  type WidgetNode,
} from './layoutTypes';
import {
  buildAssetZipPath,
  dataUrlToUint8Array,
  type StoredMediaRecord,
} from './mediaStore';
import {
  getSlotWidth,
  makeSvgUid,
  renderWidget,
  resolveSurfacePalette,
  type WidgetRenderOutput,
} from './widgets';
import type { GeneratedBundle } from './layoutTypes';
import { sanitizeHref } from './sanitize';

export interface CompiledSlotPreview {
  widget: WidgetNode;
  slotSize: SlotSizeKey;
  widthPercent: number;
  kind: 'svg' | 'markdown';
  altText: string;
  assetPath?: string;
  darkAssetPath?: string;
  lightAssetPath?: string;
  svg?: string;
  markdown?: string;
  footerMarkdown?: string;
  href?: string;
  usedMediaIds: string[];
}

export interface CompiledRowPreview {
  row: LayoutRow;
  slots: CompiledSlotPreview[];
}

export interface CompiledLayoutBundle extends GeneratedBundle {
  /** Uploaded binary media (PNG/JPG/WEBP/GIF/SVG) mapped to relative ZIP paths */
  binaryAssets: Record<string, Uint8Array>;
  /** Structured rows for 1:1 Studio live preview & Drag-and-Drop canvas */
  renderedRows: CompiledRowPreview[];
  /** Pre-export GitHub compatibility diagnostics */
  warnings: string[];
  stats: {
    rowCount: number;
    widgetCount: number;
    svgCount: number;
    mediaCount: number;
    totalBytes: number;
    largestSvgBytes: number;
  };
}

const SILENT_ATTRIBUTION =
  'Crafted with ReadmePrism (https://' + 'krishnakamolroyshuvo.github.io/readmeprism/)';

function escapeAttr(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeAssetSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'widget';
}

function buildImgTag(
  src: string,
  alt: string,
  href?: string,
  indent = ''
): string {
  const img = `<img src="./${src}" alt="${escapeAttr(alt)}" width="100%" />`;
  const safeHref = href ? sanitizeHref(href, { allowMailto: true }) : '';
  if (safeHref) {
    return `${indent}<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">${img}</a>`;
  }
  return `${indent}${img}`;
}

function buildPictureBlock(
  darkPath: string,
  lightPath: string,
  fallbackPath: string,
  alt: string,
  href?: string,
  indent = ''
): string {
  const inner = [
    `${indent}<picture>`,
    `${indent}  <source media="(prefers-color-scheme: dark)" srcset="./${darkPath}" />`,
    `${indent}  <source media="(prefers-color-scheme: light)" srcset="./${lightPath}" />`,
    `${indent}  <img src="./${fallbackPath}" alt="${escapeAttr(alt)}" width="100%" />`,
    `${indent}</picture>`,
  ].join('\n');

  const safeHref = href ? sanitizeHref(href, { allowMailto: true }) : '';
  if (safeHref) {
    return `${indent}<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">\n${inner}\n${indent}</a>`;
  }
  return inner;
}

function mergeDualThemeShieldsMarkdown(
  darkMd: string,
  lightMd: string,
  preferred: SurfaceMode
): string {
  if (darkMd === lightMd || !darkMd.includes('img.shields.io')) {
    return preferred === 'dark' ? darkMd : lightMd;
  }
  const imgRe = /<img\s+src="(https:\/\/img\.shields\.io\/[^"]+)"\s+alt="([^"]*)"\s*\/?>/g;
  const darkMatches = [...darkMd.matchAll(imgRe)];
  const lightMatches = [...lightMd.matchAll(imgRe)];
  if (darkMatches.length === 0 || darkMatches.length !== lightMatches.length) {
    return preferred === 'dark' ? darkMd : lightMd;
  }
  let idx = 0;
  const baseMd = preferred === 'dark' ? darkMd : lightMd;
  return baseMd.replace(imgRe, () => {
    const d = darkMatches[idx];
    const l = lightMatches[idx];
    idx += 1;
    const fallbackSrc = preferred === 'dark' ? d[1] : l[1];
    return `<picture><source media="(prefers-color-scheme: dark)" srcset="${d[1]}" /><source media="(prefers-color-scheme: light)" srcset="${l[1]}" /><img src="${fallbackSrc}" alt="${d[2]}" /></picture>`;
  });
}

/**
 * Returns every IndexedDB media ID referenced anywhere inside a LayoutDocument.
 */
export function collectDocumentMediaIds(doc: LayoutDocument): string[] {
  const ids = new Set<string>();
  if (doc.heroMediaId) ids.add(doc.heroMediaId);
  if (doc.avatarMediaId) ids.add(doc.avatarMediaId);
  for (const row of doc.rows) {
    for (const widget of row.slots) {
      if (widget.mediaAssetId) ids.add(widget.mediaAssetId);
    }
  }
  return [...ids];
}



function extractSvgHeight(svg?: string): number {
  if (!svg) return 0;
  const match = svg.match(/\bheight="(\d+(?:\.\d+)?)"/);
  return match ? Math.round(Number.parseFloat(match[1])) : 0;
}

function composeSplitRowSvg(
  leftSvg: string,
  rightSvg: string,
  leftW: number,
  rightW: number,
  rowHeight: number,
  ariaLabel: string,
  gap = 12
): string {
  const totalW = leftW + gap + rightW;
  const outW = 850;
  const outH = Math.round(rowHeight * (outW / totalW));
  const cleanLeft = leftSvg.replace(/^\s*<\?xml[^?]*\?>\s*/i, '').trim();
  const cleanRight = rightSvg.replace(/^\s*<\?xml[^?]*\?>\s*/i, '').trim();
  const placedLeft = cleanLeft.replace('<svg ', '<svg x="0" y="0" ');
  const placedRight = cleanRight.replace('<svg ', `<svg x="${leftW + gap}" y="0" `);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${totalW} ${rowHeight}" role="img" aria-label="${escapeAttr(ariaLabel)}">
  ${placedLeft}
  ${placedRight}
</svg>`;
}

function renderSlotForSurface(
  profile: ProfileData,
  doc: LayoutDocument,
  widget: WidgetNode,
  slotSize: SlotSizeKey,
  targetSurface: SurfaceMode,
  mediaMap: Record<string, StoredMediaRecord>,
  indexSeed: string,
  targetHeight?: number
): WidgetRenderOutput {
  const palette = resolveSurfacePalette(doc.palette, doc.surfaceMode, targetSurface);
  return renderWidget({
    profile,
    doc,
    widget,
    slotSize,
    width: getSlotWidth(slotSize),
    targetHeight,
    surfaceMode: targetSurface,
    palette,
    mediaMap,
    uid: makeSvgUid(widget.type, `${widget.id}-${indexSeed}`, targetSurface),
  });
}

/**
 * Compiles any LayoutDocument + ProfileData + local IndexedDB media map
 * into a complete, GitHub-safe README bundle ready for live preview or ZIP export.
 */
export function compileLayoutDocument(
  profile: ProfileData,
  doc: LayoutDocument,
  mediaMap: Record<string, StoredMediaRecord> = {}
): CompiledLayoutBundle {
  const assets: Record<string, string> = {};
  const binaryAssets: Record<string, Uint8Array> = {};
  const renderedRows: CompiledRowPreview[] = [];
  const warnings: string[] = [];
  const markdownBlocks: string[] = [`<!-- ${SILENT_ATTRIBUTION} -->`];
  const referencedMediaIds = new Set<string>();

  let totalWidgets = 0;

  doc.rows.forEach((row, rowIdx) => {
    const rawActiveSlots = row.slots.slice(0, row.layout === 'full' ? 1 : 2);
    if (rawActiveSlots.length === 0) return;

    const initialLayout = rawActiveSlots.length === 1 ? 'full' : row.layout;
    const initialSlotSizes = ROW_SLOT_SIZES[initialLayout];
    const compiledSlots: CompiledSlotPreview[] = [];
    const cellHtmlFragments: string[] = [];

    // Pass 1: measure natural heights (and detect omitted empty-state widgets)
    const rawMeasuredOutputs = rawActiveSlots.map((widget, slotIdx) =>
      renderSlotForSurface(
        profile,
        doc,
        widget,
        initialSlotSizes[slotIdx] ?? 'full',
        doc.surfaceMode,
        mediaMap,
        `r${rowIdx + 1}c${slotIdx + 1}`
      )
    );

    const visibleEntries = rawActiveSlots
      .map((widget, idx) => ({ widget, initialOut: rawMeasuredOutputs[idx] }))
      .filter((entry) => !entry.initialOut.omitted);

    if (visibleEntries.length === 0) return;

    // If a split row drops one omitted widget, promote the survivor to full width (850px)
    const promotedToFull = rawActiveSlots.length === 2 && visibleEntries.length === 1;
    const activeSlots = visibleEntries.map((entry) => entry.widget);
    const effectiveLayout = activeSlots.length === 1 ? 'full' : row.layout;
    const slotSizes = ROW_SLOT_SIZES[effectiveLayout];
    const widthPercents = ROW_HTML_PERCENTAGES[effectiveLayout];
    const rawPrimaryOutputs = promotedToFull
      ? [
          renderSlotForSurface(
            profile,
            doc,
            activeSlots[0],
            'full',
            doc.surfaceMode,
            mediaMap,
            `r${rowIdx + 1}c1`
          ),
        ]
      : visibleEntries.map((entry) => entry.initialOut);

    // Equalize heights whenever a split row contains two SVG widgets
    let equalizedRowHeight: number | undefined;
    if (
      activeSlots.length === 2 &&
      rawPrimaryOutputs[0]?.kind === 'svg' &&
      rawPrimaryOutputs[1]?.kind === 'svg'
    ) {
      const h0 = extractSvgHeight(rawPrimaryOutputs[0].svg);
      const h1 = extractSvgHeight(rawPrimaryOutputs[1].svg);
      if (h0 > 0 && h1 > 0 && Math.abs(h0 - h1) > 2) {
        equalizedRowHeight = Math.max(h0, h1);
      }
    }

    // Pass 2: re-render any shorter side-by-side SVG to match equalizedRowHeight
    activeSlots.forEach((widget, slotIdx) => {
      totalWidgets += 1;
      const slotSize = slotSizes[slotIdx] ?? 'full';
      const widthPercent = widthPercents[slotIdx] ?? 100;
      const seed = `r${rowIdx + 1}c${slotIdx + 1}`;

      const initialOut = rawPrimaryOutputs[slotIdx];
      const needsHeightPass =
        equalizedRowHeight !== undefined &&
        initialOut.kind === 'svg' &&
        extractSvgHeight(initialOut.svg) < equalizedRowHeight;

      const primaryOut = needsHeightPass
        ? renderSlotForSurface(
            profile,
            doc,
            widget,
            slotSize,
            doc.surfaceMode,
            mediaMap,
            seed,
            equalizedRowHeight
          )
        : initialOut;

      const usedMediaIds = primaryOut.usedMediaIds ?? [];
      for (const id of usedMediaIds) referencedMediaIds.add(id);

      if (widget.mediaAssetId && !mediaMap[widget.mediaAssetId]) {
        warnings.push(
          `Uploaded media for "${widget.title || widget.type}" was not found in local storage — re-upload it before exporting.`
        );
      }

      if (primaryOut.kind === 'markdown') {
        let md = (primaryOut.markdown || '').trim();
        if (
          doc.exportDualTheme &&
          (doc.badgeColorMode === 'monochrome-dark' || doc.badgeColorMode === 'monochrome-light') &&
          md.includes('img.shields.io')
        ) {
          const altSurface: SurfaceMode = doc.surfaceMode === 'dark' ? 'light' : 'dark';
          const altOut = renderSlotForSurface(
            profile,
            doc,
            widget,
            slotSize,
            altSurface,
            mediaMap,
            seed,
            equalizedRowHeight
          );
          const darkMd = doc.surfaceMode === 'dark' ? md : (altOut.markdown || '').trim();
          const lightMd = doc.surfaceMode === 'light' ? md : (altOut.markdown || '').trim();
          md = mergeDualThemeShieldsMarkdown(darkMd, lightMd, doc.surfaceMode);
        }
        compiledSlots.push({
          widget,
          slotSize,
          widthPercent,
          kind: 'markdown',
          altText: primaryOut.altText,
          markdown: md,
          href: primaryOut.href,
          usedMediaIds,
        });
        if (md) {
          cellHtmlFragments.push(md);
        }
        return;
      }

      // Self-hosted animated SVG widget
      const slug = sanitizeAssetSlug(`${rowIdx + 1}-${slotIdx + 1}-${widget.type}`);

      if (doc.exportDualTheme) {
        const darkOut =
          doc.surfaceMode === 'dark'
            ? primaryOut
            : renderSlotForSurface(
                profile,
                doc,
                widget,
                slotSize,
                'dark',
                mediaMap,
                seed,
                equalizedRowHeight
              );
        const lightOut =
          doc.surfaceMode === 'light'
            ? primaryOut
            : renderSlotForSurface(
                profile,
                doc,
                widget,
                slotSize,
                'light',
                mediaMap,
                seed,
                equalizedRowHeight
              );

        const darkPath = `assets/${slug}-dark.svg`;
        const lightPath = `assets/${slug}-light.svg`;
        if (darkOut.svg) assets[darkPath] = darkOut.svg;
        if (lightOut.svg) assets[lightPath] = lightOut.svg;

        const fallbackPath = doc.surfaceMode === 'dark' ? darkPath : lightPath;
        compiledSlots.push({
          widget,
          slotSize,
          widthPercent,
          kind: 'svg',
          altText: primaryOut.altText,
          assetPath: fallbackPath,
          darkAssetPath: darkPath,
          lightAssetPath: lightPath,
          svg: primaryOut.svg,
          footerMarkdown: primaryOut.footerMarkdown,
          href: primaryOut.href,
          usedMediaIds,
        });

        cellHtmlFragments.push(
          buildPictureBlock(
            darkPath,
            lightPath,
            fallbackPath,
            primaryOut.altText,
            primaryOut.href,
            effectiveLayout === 'full' ? '  ' : '      '
          )
        );
      } else {
        const assetPath = `assets/${slug}.svg`;
        if (primaryOut.svg) {
          assets[assetPath] = primaryOut.svg;
        }
        compiledSlots.push({
          widget,
          slotSize,
          widthPercent,
          kind: 'svg',
          altText: primaryOut.altText,
          assetPath,
          svg: primaryOut.svg,
          footerMarkdown: primaryOut.footerMarkdown,
          href: primaryOut.href,
          usedMediaIds,
        });

        cellHtmlFragments.push(
          buildImgTag(
            assetPath,
            primaryOut.altText,
            primaryOut.href,
            effectiveLayout === 'full' ? '  ' : '      '
          )
        );
      }
    });

    if (compiledSlots.length === 0) return;
    renderedRows.push({ row, slots: compiledSlots });

    if (effectiveLayout === 'full') {
      const slot = compiledSlots[0];
      const fragment = cellHtmlFragments[0];
      if (!fragment) return;

      if (slot.kind === 'markdown') {
        markdownBlocks.push(fragment);
      } else {
        const alignAttr = (slot.widget.align ?? doc.alignment) === 'center' ? 'center' : 'left';
        markdownBlocks.push(`<p align="${alignAttr}">\n${fragment}\n</p>`);
        if (slot.footerMarkdown) {
          markdownBlocks.push(slot.footerMarkdown);
        }
      }
    } else {
      const canComposeSplit =
        compiledSlots.length === 2 &&
        compiledSlots[0].kind === 'svg' &&
        compiledSlots[1].kind === 'svg' &&
        !compiledSlots[0].href &&
        !compiledSlots[1].href &&
        !compiledSlots[0].footerMarkdown &&
        !compiledSlots[1].footerMarkdown;

      if (canComposeSplit) {
        const leftSlot = compiledSlots[0];
        const rightSlot = compiledSlots[1];
        const leftW = getSlotWidth(leftSlot.slotSize);
        const rightW = getSlotWidth(rightSlot.slotSize);
        const rowH = Math.max(
          extractSvgHeight(leftSlot.svg),
          extractSvgHeight(rightSlot.svg),
          120
        );
        const splitAlt = `${leftSlot.altText} · ${rightSlot.altText}`;
        const splitDarkPath = `assets/row-${rowIdx + 1}-split.svg`;

        if (doc.exportDualTheme) {
          const leftDark = (leftSlot.darkAssetPath && assets[leftSlot.darkAssetPath]) || leftSlot.svg || '';
          const rightDark = (rightSlot.darkAssetPath && assets[rightSlot.darkAssetPath]) || rightSlot.svg || '';
          const leftLight = (leftSlot.lightAssetPath && assets[leftSlot.lightAssetPath]) || leftSlot.svg || '';
          const rightLight = (rightSlot.lightAssetPath && assets[rightSlot.lightAssetPath]) || rightSlot.svg || '';
          const splitLightPath = `assets/row-${rowIdx + 1}-split-light.svg`;

          assets[splitDarkPath] = composeSplitRowSvg(leftDark, rightDark, leftW, rightW, rowH, splitAlt);
          assets[splitLightPath] = composeSplitRowSvg(leftLight, rightLight, leftW, rightW, rowH, splitAlt);

          if (leftSlot.darkAssetPath) delete assets[leftSlot.darkAssetPath];
          if (leftSlot.lightAssetPath) delete assets[leftSlot.lightAssetPath];
          if (rightSlot.darkAssetPath) delete assets[rightSlot.darkAssetPath];
          if (rightSlot.lightAssetPath) delete assets[rightSlot.lightAssetPath];

          const fallbackSplit = doc.surfaceMode === 'dark' ? splitDarkPath : splitLightPath;
          markdownBlocks.push(
            `<p align="center">\n${buildPictureBlock(splitDarkPath, splitLightPath, fallbackSplit, splitAlt, undefined, '  ')}\n</p>`
          );
        } else {
          assets[splitDarkPath] = composeSplitRowSvg(
            leftSlot.svg || '',
            rightSlot.svg || '',
            leftW,
            rightW,
            rowH,
            splitAlt
          );
          if (leftSlot.assetPath) delete assets[leftSlot.assetPath];
          if (rightSlot.assetPath) delete assets[rightSlot.assetPath];

          markdownBlocks.push(
            `<p align="center">\n${buildImgTag(splitDarkPath, splitAlt, undefined, '  ')}\n</p>`
          );
        }
      } else {
        const tds = compiledSlots.map((slot, idx) => {
          const pct = slot.widthPercent;
          const fragment = cellHtmlFragments[idx] || '';
          if (!fragment) {
            return `    <td width="${pct}%" valign="top"></td>`;
          }
          if (slot.kind === 'markdown') {
            return `    <td width="${pct}%" valign="top">\n\n${fragment}\n\n    </td>`;
          }
          const footerPart = slot.footerMarkdown ? `\n\n${slot.footerMarkdown}\n` : '';
          return `    <td width="${pct}%" valign="top" align="center">\n${fragment}${footerPart}\n    </td>`;
        });

        markdownBlocks.push(`<table>\n  <tr>\n${tds.join('\n')}\n  </tr>\n</table>`);
      }
    }
  });

  // Bundle all referenced user media from IndexedDB into binaryAssets
  for (const mediaId of referencedMediaIds) {
    const rec = mediaMap[mediaId];
    if (!rec) continue;
    const zipPath = buildAssetZipPath(rec.ref);
    const bytes = dataUrlToUint8Array(rec.dataUrl);
    if (bytes.byteLength > 0) {
      binaryAssets[zipPath] = bytes;
    }
    if (rec.ref.mimeType === 'image/gif' && rec.ref.sizeBytes > 4.5 * 1024 * 1024) {
      warnings.push(
        `GIF "${rec.ref.filename}" is ${(rec.ref.sizeBytes / (1024 * 1024)).toFixed(1)} MB — close to GitHub Camo's 5 MB display limit.`
      );
    }
  }

  const urlChecks: Array<[string, string]> = [
    ['Portfolio', profile.portfolio],
    ['LinkedIn', profile.linkedin],
    ['X / Twitter', profile.twitter],
  ];
  for (const [label, rawUrl] of urlChecks) {
    const trimmed = rawUrl.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      warnings.push(
        `${label} URL ("${trimmed}") should start with https:// so GitHub links work properly.`
      );
    }
  }

  const encoder = new TextEncoder();
  let totalBytes = 0;
  let largestSvgBytes = 0;
  for (const [assetPath, svgText] of Object.entries(assets)) {
    const bytes = encoder.encode(svgText).length;
    totalBytes += bytes;
    if (bytes > largestSvgBytes) largestSvgBytes = bytes;
    if (bytes > 4.5 * 1024 * 1024) {
      warnings.push(
        `SVG "${assetPath}" is ${(bytes / (1024 * 1024)).toFixed(2)} MB — exceeds safe margin for GitHub Camo's 5 MB proxy limit.`
      );
    } else if (bytes > 1.5 * 1024 * 1024) {
      warnings.push(
        `SVG "${assetPath}" is ${(bytes / (1024 * 1024)).toFixed(2)} MB — consider optimizing embedded media for faster GitHub loading.`
      );
    }
  }
  for (const bin of Object.values(binaryAssets)) {
    totalBytes += bin.byteLength;
  }

  const readmeMarkdown =
    markdownBlocks
      .filter((b) => b.trim().length > 0)
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n';

  return {
    readmeMarkdown,
    assets,
    binaryAssets,
    renderedRows,
    warnings,
    stats: {
      rowCount: renderedRows.length,
      widgetCount: totalWidgets,
      svgCount: Object.keys(assets).length,
      mediaCount: Object.keys(binaryAssets).length,
      totalBytes,
      largestSvgBytes,
    },
  };
}