import { useId, useState, type ReactNode } from 'react';
import type {
  CompiledLayoutBundle,
  CompiledRowPreview,
  CompiledSlotPreview,
} from '../lib/layoutCompiler';
import {
  WIDGET_CATALOG,
  type LayoutDocument,
  type RowLayoutKind,
  type WidgetNode,
} from '../lib/layoutTypes';
import { buildAssetZipPath, type StoredMediaRecord } from '../lib/mediaStore';
import { sanitizeHref } from '../lib/sanitize';

export interface CamoSafetyStatus {
  level: 'safe' | 'advisory' | 'risk';
  label: string;
  sizeLabel: string;
}

export function getCamoSafetyStatus(
  largestSvgBytes: number,
  totalBytes: number
): CamoSafetyStatus {
  const formatSize = (b: number): string =>
    b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
  const sizeLabel = formatSize(totalBytes);
  if (largestSvgBytes > 4.5 * 1024 * 1024) {
    return { level: 'risk', label: `Camo Risk · ${sizeLabel}`, sizeLabel };
  }
  if (largestSvgBytes > 1.5 * 1024 * 1024) {
    return { level: 'advisory', label: `Heavy SVG · ${sizeLabel}`, sizeLabel };
  }
  return { level: 'safe', label: `Camo Safe · ${sizeLabel}`, sizeLabel };
}

export interface LayoutCanvasPreviewProps {
  bundle: CompiledLayoutBundle;
  doc: LayoutDocument;
  mediaMap?: Record<string, StoredMediaRecord>;
  /** Compact mode for gallery cards and carousel thumbnails */
  compact?: boolean;
  /** Optional GitHub-style chrome header bar (e.g. username/README.md) */
  chromeLabel?: string;
  /** Render SVGs via <img src="data:image/svg+xml;charset=utf-8,..."> inside an 896px GitHub frame */
  sandboxImgPreview?: boolean;
  /** Preview frame width simulating GitHub desktop or mobile (390px) */
  previewViewport?: 'desktop' | 'mobile';
  /** Enable interactive row/widget toolbars for /customize Studio */
  editable?: boolean;
  selectedWidgetId?: string | null;
  onSelectWidget?: (widget: WidgetNode, rowId: string) => void;
  onSwapRow?: (rowId: string) => void;
  onCycleRatio?: (rowId: string) => void;
  onUnpairRow?: (rowId: string) => void;
  onMoveRow?: (rowId: string, direction: 'up' | 'down') => void;
  onDropRow?: (
    sourceRowId: string,
    targetRowId: string,
    mode: 'above' | 'below' | 'pair'
  ) => void;
  onRemoveWidget?: (widgetId: string) => void;
}

function prepareInlineSvg(svg: string, scope: string): string {
  let out = svg;
  const clipMatch = out.match(/id="([a-zA-Z0-9_-]+)-clip"/);
  if (clipMatch && clipMatch[1]) {
    const uid = clipMatch[1];
    out = out.split(`${uid}-`).join(`${scope}-${uid}-`);
  }
  return out.replace(
    /<svg\b([^>]*)>/i,
    '<svg$1 style="width:100%;height:auto;display:block;">'
  );
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function buildMediaPathLookup(
  mediaMap: Record<string, StoredMediaRecord>
): Record<string, string> {
  const lookup: Record<string, string> = {};
  for (const rec of Object.values(mediaMap)) {
    const zipPath = buildAssetZipPath(rec.ref);
    lookup[zipPath] = rec.dataUrl;
    lookup[`./${zipPath}`] = rec.dataUrl;
  }
  return lookup;
}

function resolvePreviewSrc(src: string, mediaLookup: Record<string, string>): string {
  const clean = src.trim();
  if (mediaLookup[clean]) return mediaLookup[clean];
  const noDot = clean.replace(/^\.\//, '');
  if (mediaLookup[noDot]) return mediaLookup[noDot];
  return clean;
}

function getRowGridClass(layout: RowLayoutKind, slotCount: number, forceSingleCol = false): string {
  if (forceSingleCol || slotCount <= 1 || layout === 'full') return 'grid-cols-1';
  if (layout === '60-40') return 'grid-cols-1 sm:grid-cols-[3fr_2fr]';
  if (layout === '40-60') return 'grid-cols-1 sm:grid-cols-[2fr_3fr]';
  return 'grid-cols-1 sm:grid-cols-2';
}

function getRatioLabel(layout: RowLayoutKind): string {
  if (layout === '60-40') return '60 / 40';
  if (layout === '40-60') return '40 / 60';
  if (layout === '50-50') return '50 / 50';
  return 'Full';
}

function renderInlineTokens(
  raw: string,
  mediaLookup: Record<string, string>,
  palette: LayoutDocument['palette'],
  compact: boolean
): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /<a\s+href="([^"]+)"[^>]*>\s*<img\s+src="([^"]+)"\s+alt="([^"]*)"[^/>]*\/?>\s*<\/a>|<img\s+src="([^"]+)"\s+alt="([^"]*)"[^/>]*\/?>|<a\s+href="([^"]+)"[^>]*>\s*(?:<strong>)?([\s\S]*?)(?:<\/strong>)?\s*<\/a>|\[\*\*([^*]+)\*\*\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = decodeHtmlEntities(raw.slice(lastIndex, match.index));
      if (textChunk.trim() || textChunk.includes('·')) {
        nodes.push(
          <span key={`t-${keyIdx++}`} style={{ color: palette.muted }}>
            {textChunk}
          </span>
        );
      }
    }

    if (match[1] && match[2]) {
      const href = sanitizeHref(decodeHtmlEntities(match[1]), {
        allowMailto: true,
        allowHash: true,
      });
      const src = resolvePreviewSrc(decodeHtmlEntities(match[2]), mediaLookup);
      const alt = decodeHtmlEntities(match[3] || '');
      const isShield = src.includes('img.shields.io');
      const imgEl = (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={
            isShield
              ? compact
                ? 'h-[18px] w-auto'
                : 'h-[24px] w-auto'
              : 'w-full h-auto rounded-lg'
          }
        />
      );
      nodes.push(
        href ? (
          <a
            key={`ai-${keyIdx++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block transition-opacity hover:opacity-85"
            onClick={(e) => compact && e.preventDefault()}
          >
            {imgEl}
          </a>
        ) : (
          <span key={`ai-${keyIdx++}`} className="inline-block">
            {imgEl}
          </span>
        )
      );
    } else if (match[4]) {
      const src = resolvePreviewSrc(decodeHtmlEntities(match[4]), mediaLookup);
      const alt = decodeHtmlEntities(match[5] || '');
      const isShield = src.includes('img.shields.io');
      nodes.push(
        <img
          key={`img-${keyIdx++}`}
          src={src}
          alt={alt}
          loading="lazy"
          className={
            isShield
              ? compact
                ? 'h-[18px] w-auto inline-block'
                : 'h-[24px] w-auto inline-block'
              : 'w-full h-auto rounded-lg block'
          }
        />
      );
    } else if (match[6]) {
      const href = sanitizeHref(decodeHtmlEntities(match[6]), {
        allowMailto: true,
        allowHash: true,
      });
      const label = decodeHtmlEntities(match[7] || '');
      nodes.push(
        href ? (
          <a
            key={`al-${keyIdx++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold hover:underline"
            style={{ color: palette.primary }}
            onClick={(e) => compact && e.preventDefault()}
          >
            {label}
          </a>
        ) : (
          <span key={`al-${keyIdx++}`} className="font-semibold">
            {label}
          </span>
        )
      );
    } else if (match[8] && match[9]) {
      const safeMdHref = sanitizeHref(decodeHtmlEntities(match[9]), {
        allowMailto: true,
        allowHash: true,
      });
      nodes.push(
        safeMdHref ? (
          <a
            key={`ml-${keyIdx++}`}
            href={safeMdHref}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold hover:underline"
            style={{ color: palette.primary }}
            onClick={(e) => compact && e.preventDefault()}
          >
            {match[8]}
          </a>
        ) : (
          <strong key={`ml-${keyIdx++}`}>{match[8]}</strong>
        )
      );
    } else if (match[10]) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} style={{ color: palette.text }}>
          {match[10]}
        </strong>
      );
    } else if (match[11]) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded font-mono text-[10.5px]"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.border}`,
            color: palette.accent,
          }}
        >
          {match[11]}
        </code>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const tail = decodeHtmlEntities(raw.slice(lastIndex));
    if (tail.trim()) {
      nodes.push(
        <span key={`tail-${keyIdx++}`} style={{ color: palette.text }}>
          {tail}
        </span>
      );
    }
  }

  return nodes;
}

function MarkdownSlotView({
  markdown,
  mediaLookup,
  palette,
  compact,
}: {
  markdown: string;
  mediaLookup: Record<string, string>;
  palette: LayoutDocument['palette'];
  compact: boolean;
}) {
  const blocks = markdown
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim());
        if (
          lines.length >= 2 &&
          lines[0].startsWith('|') &&
          /^\|[\s:|-]+\|$/.test(lines[1])
        ) {
          const splitCells = (line: string) =>
            line
              .replace(/^\|/, '')
              .replace(/\|$/, '')
              .split(/(?<!\\)\|/)
              .map((c) => c.replace(/\\\|/g, '|').trim());

          const headers = splitCells(lines[0]);
          const bodyRows = lines.slice(2).filter((l) => l.startsWith('|')).map(splitCells);

          return (
            <div
              key={`tbl-${bIdx}`}
              className="rounded-xl overflow-x-auto"
              style={{
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.cardBg,
              }}
            >
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr
                    style={{
                      backgroundColor: palette.canvasBg,
                      borderBottom: `1px solid ${palette.border}`,
                    }}
                  >
                    {headers.map((h, hi) => (
                      <th
                        key={`th-${hi}`}
                        className="py-2 px-3 font-semibold text-[11px] uppercase tracking-wider"
                        style={{ color: palette.muted }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bodyRows.map((cells, ri) => (
                    <tr
                      key={`tr-${ri}`}
                      style={{
                        borderTop: ri > 0 ? `1px solid ${palette.border}` : 'none',
                      }}
                    >
                      {cells.map((cell, ci) => (
                        <td
                          key={`td-${ci}`}
                          className="py-2 px-3 align-middle"
                          style={{ color: palette.text }}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            {renderInlineTokens(cell, mediaLookup, palette, compact)}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const h3HtmlMatch = block.match(/^<h[23]\s+align="([^"]+)"[^>]*>([\s\S]*?)<\/h[23]>$/i);
        if (h3HtmlMatch) {
          const alignClass = h3HtmlMatch[1] === 'center' ? 'text-center' : 'text-left';
          return (
            <h3
              key={`h3h-${bIdx}`}
              className={`font-bold ${compact ? 'text-xs' : 'text-sm'} ${alignClass}`}
              style={{ color: palette.text }}
            >
              {decodeHtmlEntities(h3HtmlMatch[2])}
            </h3>
          );
        }

        if (/^#{2,4}\s+/.test(block)) {
          const titleText = block.replace(/^#{2,4}\s+/, '').trim();
          return (
            <h3
              key={`h3m-${bIdx}`}
              className={`font-bold ${compact ? 'text-xs' : 'text-sm'}`}
              style={{ color: palette.text }}
            >
              {decodeHtmlEntities(titleText)}
            </h3>
          );
        }

        const catMatch = block.match(/^\*\*([^*]+)\*\*\n<p\s+align="([^"]+)"[^>]*>([\s\S]*?)<\/p>$/i);
        if (catMatch) {
          const justify = catMatch[2] === 'center' ? 'justify-center' : 'justify-start';
          return (
            <div key={`cat-${bIdx}`} className="space-y-1.5">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: palette.muted }}
              >
                {decodeHtmlEntities(catMatch[1])}
              </div>
              <div className={`flex flex-wrap items-center gap-1.5 ${justify}`}>
                {renderInlineTokens(catMatch[3], mediaLookup, palette, compact)}
              </div>
            </div>
          );
        }

        const pMatch = block.match(/^<p\s+align="([^"]+)"[^>]*>([\s\S]*?)<\/p>$/i);
        if (pMatch) {
          const align = pMatch[1];
          const inner = pMatch[2].trim();
          const leadSub = inner.match(/^<sub>([\s\S]*?)<\/sub>\s*(?:<br\s*\/?>)?\s*([\s\S]*)$/i);
          if (leadSub && leadSub[2].trim()) {
            const justify = align === 'center' ? 'justify-center' : 'justify-start';
            return (
              <div
                key={`pr-sub-${bIdx}`}
                className={`space-y-1.5 ${align === 'center' ? 'text-center' : 'text-left'}`}
              >
                <div
                  className="text-[11px] font-medium"
                  style={{ color: palette.muted }}
                >
                  {decodeHtmlEntities(leadSub[1])}
                </div>
                <div
                  className={`flex flex-wrap items-center gap-1.5 ${justify} ${
                    compact ? 'text-[10.5px]' : 'text-xs'
                  }`}
                >
                  {renderInlineTokens(leadSub[2].trim(), mediaLookup, palette, compact)}
                </div>
              </div>
            );
          }

          const subMatch = inner.match(/^<sub>([\s\S]*?)<\/sub>$/i);
          if (subMatch) {
            return (
              <p
                key={`sub-${bIdx}`}
                className={`text-[11px] ${align === 'center' ? 'text-center' : 'text-left'}`}
                style={{ color: palette.muted }}
              >
                {decodeHtmlEntities(subMatch[1])}
              </p>
            );
          }

          const hasFullImg =
            inner.includes('width="100%"') && !inner.includes('img.shields.io');
          if (hasFullImg) {
            return (
              <div
                key={`fimg-${bIdx}`}
                className={align === 'center' ? 'flex justify-center' : ''}
              >
                {renderInlineTokens(inner, mediaLookup, palette, compact)}
              </div>
            );
          }

          const justify = align === 'center' ? 'justify-center' : 'justify-start';
          return (
            <div
              key={`pr-${bIdx}`}
              className={`flex flex-wrap items-center gap-1.5 ${justify} ${
                compact ? 'text-[10.5px]' : 'text-xs'
              }`}
            >
              {renderInlineTokens(inner, mediaLookup, palette, compact)}
            </div>
          );
        }

        return (
          <div
            key={`txt-${bIdx}`}
            className="text-xs leading-relaxed flex flex-wrap items-center gap-1.5"
            style={{ color: palette.text }}
          >
            {renderInlineTokens(block, mediaLookup, palette, compact)}
          </div>
        );
      })}
    </div>
  );
}

export default function LayoutCanvasPreview({
  bundle,
  doc,
  mediaMap = {},
  compact = false,
  chromeLabel,
  sandboxImgPreview = false,
  previewViewport = 'desktop',
  editable = false,
  selectedWidgetId = null,
  onSelectWidget,
  onSwapRow,
  onCycleRatio,
  onUnpairRow,
  onMoveRow,
  onDropRow,
  onRemoveWidget,
}: LayoutCanvasPreviewProps) {
  const { palette, surfaceMode, typography } = doc;
  const rawScopeId = useId();
  const scopePrefix = `s${rawScopeId.replace(/[^a-zA-Z0-9_-]/g, '') || 'rp'}`;
  const [draggedRowId, setDraggedRowId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    rowId: string;
    mode: 'above' | 'below' | 'pair';
  } | null>(null);
  const mediaLookup = buildMediaPathLookup(mediaMap);
  const gapPx = compact
    ? Math.max(6, Math.round((typography.sectionGap || 16) * 0.55))
    : Math.max(8, Math.min(36, typography.sectionGap || 16));

  const renderSlotContent = (slot: CompiledSlotPreview, slotKey: string) => {
    if (slot.kind === 'svg' && slot.svg) {
      const svgEl = sandboxImgPreview ? (
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(slot.svg)}`}
          alt={slot.altText}
          className="w-full h-auto block select-none"
        />
      ) : (
        <div
          role="img"
          aria-label={slot.altText}
          className="w-full block select-none overflow-hidden"
          dangerouslySetInnerHTML={{
            __html: prepareInlineSvg(slot.svg, `${scopePrefix}-${slotKey}`),
          }}
        />
      );
      const safeSlotHref = slot.href
        ? sanitizeHref(slot.href, { allowMailto: true, allowHash: true })
        : '';
      const svgNode =
        safeSlotHref && !editable && !compact ? (
          <a
            href={safeSlotHref}
            target="_blank"
            rel="noopener noreferrer"
            className="block transition-opacity hover:opacity-95"
          >
            {svgEl}
          </a>
        ) : (
          svgEl
        );

      if (slot.footerMarkdown) {
        return (
          <div className="space-y-2.5">
            {svgNode}
            <MarkdownSlotView
              markdown={slot.footerMarkdown}
              mediaLookup={mediaLookup}
              palette={palette}
              compact={compact}
            />
          </div>
        );
      }

      return svgNode;
    }

    if (slot.kind === 'markdown' && slot.markdown) {
      return (
        <MarkdownSlotView
          markdown={slot.markdown}
          mediaLookup={mediaLookup}
          palette={palette}
          compact={compact}
        />
      );
    }

    return null;
  };

  return (
    <div
      data-cursor-surface={surfaceMode}
      data-preview-viewport={previewViewport}
      className={`w-full overflow-hidden rounded-2xl transition-all ${
        previewViewport === 'mobile'
          ? 'max-w-[390px] mx-auto shadow-2xl ring-1 ring-black/15 dark:ring-white/15'
          : sandboxImgPreview
            ? 'max-w-[896px] mx-auto'
            : ''
      }`}
      style={{
        backgroundColor: palette.canvasBg,
        border: `1px solid ${palette.border}`,
        color: palette.text,
      }}
    >
      {chromeLabel && (
        <div
          className="flex items-center justify-between px-4 py-2.5 text-xs font-mono"
          style={{
            backgroundColor: palette.cardBg,
            borderBottom: `1px solid ${palette.border}`,
            color: palette.muted,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/75" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/75" />
            </span>
            <span className="truncate font-semibold" style={{ color: palette.text }}>
              {chromeLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-[10.5px]">
            {previewViewport === 'mobile' && (
              <span className="px-1.5 py-0.5 rounded font-semibold bg-[#6366F1]/15 text-[#6366F1] dark:text-[#818CF8]">
                Phone · 390px
              </span>
            )}
            {sandboxImgPreview && (
              <span className="px-1.5 py-0.5 rounded font-semibold bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492]">
                GitHub &lt;img&gt; Sandbox
              </span>
            )}
            <span>{surfaceMode === 'dark' ? 'Dark' : 'Light'}</span>
            {doc.exportDualTheme && (
              <span
                className="px-1.5 py-0.5 rounded font-semibold"
                style={{
                  backgroundColor: `${palette.primary}22`,
                  color: palette.primary,
                }}
              >
                Auto Dual-Theme
              </span>
            )}
          </div>
        </div>
      )}

      <div
        className={compact ? 'p-3' : 'p-4 sm:p-6'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: `${gapPx}px`,
        }}
      >
        {bundle.renderedRows.length === 0 ? (
          <div
            className="rounded-xl p-8 text-center text-xs"
            style={{
              border: `1px dashed ${palette.border}`,
              color: palette.muted,
            }}
          >
            This layout has no visible sections yet. Add a section to begin.
          </div>
        ) : (
          bundle.renderedRows.map((compiledRow: CompiledRowPreview, rowIndex: number) => {
            const { row, slots } = compiledRow;
            const isSplit = slots.length === 2;
            const gridClass = getRowGridClass(
              row.layout,
              slots.length,
              previewViewport === 'mobile'
            );
            const canDrag = editable && Boolean(onDropRow);
            const isDraggingThis = draggedRowId === row.id;
            const activeDrop =
              dropTarget && dropTarget.rowId === row.id ? dropTarget.mode : null;
            const draggedRow = draggedRowId
              ? bundle.renderedRows.find((r) => r.row.id === draggedRowId)?.row
              : undefined;
            const canPairDrop =
              !isSplit &&
              Boolean(draggedRow && draggedRow.id !== row.id && draggedRow.slots.length === 1);

            return (
              <div
                key={row.id}
                onDragOver={(e) => {
                  if (!canDrag || !draggedRowId || draggedRowId === row.id) return;
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
                  const mode: 'above' | 'below' | 'pair' =
                    canPairDrop && relY > 0.28 && relY < 0.72
                      ? 'pair'
                      : relY < 0.5
                        ? 'above'
                        : 'below';
                  if (dropTarget?.rowId !== row.id || dropTarget.mode !== mode) {
                    setDropTarget({ rowId: row.id, mode });
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDropTarget((prev) => (prev?.rowId === row.id ? null : prev));
                  }
                }}
                onDrop={(e) => {
                  if (!canDrag || !onDropRow) return;
                  e.preventDefault();
                  const srcId = draggedRowId || e.dataTransfer.getData('text/plain');
                  const mode = activeDrop ?? 'below';
                  setDraggedRowId(null);
                  setDropTarget(null);
                  if (srcId && srcId !== row.id) {
                    onDropRow(srcId, row.id, mode);
                  }
                }}
                className={`group/row relative transition-opacity ${
                  isDraggingThis ? 'opacity-45' : ''
                }`}
              >
                {activeDrop === 'above' && (
                  <div className="absolute -top-2 left-0 right-0 z-20 h-1 rounded-full bg-[#6366F1] shadow-[0_0_10px_#6366F1]" />
                )}
                {activeDrop === 'below' && (
                  <div className="absolute -bottom-2 left-0 right-0 z-20 h-1 rounded-full bg-[#6366F1] shadow-[0_0_10px_#6366F1]" />
                )}
                {activeDrop === 'pair' && (
                  <div className="pointer-events-none absolute inset-0 z-20 rounded-xl border-2 border-dashed border-[#059669] dark:border-[#00D492] bg-[#059669]/10 dark:bg-[#00D492]/10 flex items-center justify-center">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#059669] text-white shadow-lg">
                      Drop to pair 50 / 50
                    </span>
                  </div>
                )}
                {editable && (
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      {canDrag && (
                        <button
                          type="button"
                          draggable
                          data-drag-row={row.id}
                          aria-label={`Drag Row ${rowIndex + 1} to reorder or pair`}
                          title="Drag to reorder above/below, or drop onto the center of another single-widget row to pair 50/50"
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', row.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedRowId(row.id);
                          }}
                          onDragEnd={() => {
                            setDraggedRowId(null);
                            setDropTarget(null);
                          }}
                          className="px-1.5 py-0.5 rounded-md font-mono cursor-grab active:cursor-grabbing hover:opacity-90"
                          style={{
                            backgroundColor: palette.cardBg,
                            border: `1px solid ${palette.border}`,
                            color: palette.muted,
                          }}
                        >
                          ⠿
                        </button>
                      )}
                      <span
                        className="px-2 py-0.5 rounded-md font-mono font-semibold"
                        style={{
                          backgroundColor: palette.cardBg,
                          border: `1px solid ${palette.border}`,
                          color: palette.muted,
                        }}
                      >
                        Row {rowIndex + 1} · {getRatioLabel(isSplit ? row.layout : 'full')}
                      </span>
                      {isSplit && onSwapRow && (
                        <button
                          type="button"
                          onClick={() => onSwapRow(row.id)}
                          title="Swap Left and Right sections"
                          className="px-2 py-0.5 rounded-md font-medium transition hover:opacity-90 cursor-pointer"
                          style={{
                            backgroundColor: palette.cardBg,
                            border: `1px solid ${palette.border}`,
                            color: palette.text,
                          }}
                        >
                          ⇄ Swap
                        </button>
                      )}
                      {isSplit && onCycleRatio && (
                        <button
                          type="button"
                          onClick={() => onCycleRatio(row.id)}
                          title="Cycle ratio between 50/50, 60/40, and 40/60"
                          className="px-2 py-0.5 rounded-md font-medium transition hover:opacity-90 cursor-pointer"
                          style={{
                            backgroundColor: `${palette.primary}1F`,
                            border: `1px solid ${palette.primary}55`,
                            color: palette.primary,
                          }}
                        >
                          Resize: {getRatioLabel(row.layout)}
                        </button>
                      )}
                      {isSplit && onUnpairRow && (
                        <button
                          type="button"
                          onClick={() => onUnpairRow(row.id)}
                          title="Split into two full-width stacked rows"
                          className="px-2 py-0.5 rounded-md font-medium transition hover:opacity-90 cursor-pointer"
                          style={{
                            backgroundColor: palette.cardBg,
                            border: `1px solid ${palette.border}`,
                            color: palette.muted,
                          }}
                        >
                          Unpair
                        </button>
                      )}
                    </div>

                    {onMoveRow && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={rowIndex === 0}
                          onClick={() => onMoveRow(row.id, 'up')}
                          title="Move row up"
                          className="px-1.5 py-0.5 rounded-md font-mono disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: palette.cardBg,
                            border: `1px solid ${palette.border}`,
                            color: palette.text,
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={rowIndex === bundle.renderedRows.length - 1}
                          onClick={() => onMoveRow(row.id, 'down')}
                          title="Move row down"
                          className="px-1.5 py-0.5 rounded-md font-mono disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: palette.cardBg,
                            border: `1px solid ${palette.border}`,
                            color: palette.text,
                          }}
                        >
                          ↓
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div
                  className={`grid ${gridClass} items-stretch`}
                  style={{ gap: compact ? '8px' : '12px' }}
                >
                  {slots.map((slot, slotIdx) => {
                    const isSelected = editable && selectedWidgetId === slot.widget.id;
                    const meta = WIDGET_CATALOG[slot.widget.type];

                    return (
                      <div
                        key={slot.widget.id}
                        onClick={() => editable && onSelectWidget?.(slot.widget, row.id)}
                        className={`relative rounded-xl transition-all ${
                          editable ? 'cursor-pointer' : ''
                        }`}
                        style={
                          editable
                            ? {
                                outline: isSelected
                                  ? `2px solid ${palette.primary}`
                                  : '1px solid transparent',
                                outlineOffset: '2px',
                              }
                            : undefined
                        }
                      >
                        {editable && (
                          <div className="absolute top-2 right-2 z-10 flex items-center gap-1 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shadow-sm"
                              style={{
                                backgroundColor: palette.canvasBg,
                                border: `1px solid ${palette.border}`,
                                color: palette.text,
                              }}
                            >
                              {meta.label}
                            </span>
                            {onRemoveWidget && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRemoveWidget(slot.widget.id);
                                }}
                                title={`Remove ${meta.label}`}
                                className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white hover:bg-rose-500 cursor-pointer shadow-sm"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        )}
                        {renderSlotContent(slot, `r${rowIndex}c${slotIdx}`)}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}