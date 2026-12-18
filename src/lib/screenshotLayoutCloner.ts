import type { HeaderAlign, SurfaceMode } from './types';
import {
  DEFAULT_ANIMATION,
  DEFAULT_TYPOGRAPHY,
  WIDGET_CATALOG,
  createWidgetNode,
  type CardChromeStyle,
  type LayoutDocument,
  type LayoutRow,
  type RowLayoutKind,
  type StudioPalette,
  type WidgetType,
} from './layoutTypes';
import { ensureContrastColor, rgbToHsl } from './colorContrast';
import { sanitizeHexColor, sanitizePalette } from './sanitize';
import { cloneTemplateDocument } from './studioTemplates';
import { sanitizeLayoutDocument } from './studioStore';

export interface RawVisionLayoutPayload {
  name?: unknown;
  surfaceMode?: unknown;
  alignment?: unknown;
  cardChrome?: unknown;
  sectionOrder?: unknown;
  rows?: unknown;
  palette?: {
    canvasBg?: unknown;
    cardBg?: unknown;
    border?: unknown;
    text?: unknown;
    muted?: unknown;
    primary?: unknown;
    accent?: unknown;
    badgeLabelBg?: unknown;
  };
  header?: { style?: unknown };
  layoutKind?: unknown;
}

export interface ClonedLayoutResult {
  document: LayoutDocument;
  source: 'ai' | 'local';
  summary: string;
  detectedPalette: {
    canvasBg: string;
    cardBg: string;
    primary: string;
    accent: string;
  };
  surfaceMode: SurfaceMode;
}

const VALID_CHROMES = new Set<CardChromeStyle>([
  'default',
  'liquid-glass',
  'brutalist-offset',
  'macos-terminal',
  'win95-bevel',
  'pixel-stepped',
  'hud-chamfered',
  'editorial-hairline',
  'paper-receipt',
  'blueprint-drafting',
  'tarot-filigree',
  'boarding-stub',
  'cyber-deck',
  'vinyl-sleeve',
  'arcade-bezel',
  'polaroid-frame',
]);

const VALID_WIDGET_TYPES = new Set<string>(Object.keys(WIDGET_CATALOG));
const VALID_ROW_LAYOUTS = new Set<RowLayoutKind>(['full', '50-50', '60-40', '40-60']);

function mapSectionKeyToRows(sectionKey: string, idx: number, heroVariant: string): LayoutRow[] {
  const key = sectionKey.trim().toLowerCase();
  const rowId = (suffix = '') => `clone-r${idx + 1}${suffix}`;

  if (key === 'header' || key === 'hero') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('hero', { variant: heroVariant })] }];
  }
  if (key === 'socials' || key === 'connect' || key === 'links') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('socials')] }];
  }
  if (key === 'about' || key === 'bio') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('about')] }];
  }
  if (key === 'skills' || key === 'stack' || key === 'tech') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('skills')] }];
  }
  if (key === 'projects' || key === 'work' || key === 'repos') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('projects')] }];
  }
  if (key === 'journey' || key === 'experience' || key === 'timeline') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('journey')] }];
  }
  if (key === 'stats' || key === 'metrics' || key === 'telemetry') {
    return [
      {
        id: rowId('a'),
        layout: '50-50',
        slots: [createWidgetNode('stats'), createWidgetNode('streak')],
      },
      {
        id: rowId('b'),
        layout: '60-40',
        slots: [createWidgetNode('top-langs'), createWidgetNode('lang-radar')],
      },
    ];
  }
  if (key === 'heatmap' || key === 'calendar') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('contrib-heatmap')] }];
  }
  if (key === 'status') {
    return [{ id: rowId(), layout: 'full', slots: [createWidgetNode('status')] }];
  }
  return [];
}

function buildRowsFromRaw(raw: RawVisionLayoutPayload): LayoutRow[] | null {
  if (Array.isArray(raw.rows) && raw.rows.length > 0) {
    const out: LayoutRow[] = [];
    for (let i = 0; i < raw.rows.length; i += 1) {
      const r = raw.rows[i] as { layout?: unknown; slots?: unknown };
      if (!r || typeof r !== 'object' || !Array.isArray(r.slots)) continue;
      const slots = r.slots
        .map((s) => {
          const item = s as { type?: unknown; variant?: unknown };
          const typeStr = String(item?.type || '');
          if (!VALID_WIDGET_TYPES.has(typeStr)) return null;
          const wt = typeStr as WidgetType;
          const variant =
            typeof item.variant === 'string' && item.variant.trim()
              ? item.variant.trim().slice(0, 48)
              : WIDGET_CATALOG[wt].defaultVariant;
          return createWidgetNode(wt, { variant });
        })
        .filter((n): n is NonNullable<typeof n> => n !== null)
        .slice(0, 2);
      if (slots.length === 0) continue;
      const layoutStr = String(r.layout || 'full') as RowLayoutKind;
      const layout: RowLayoutKind =
        slots.length === 2 && VALID_ROW_LAYOUTS.has(layoutStr) && layoutStr !== 'full'
          ? layoutStr
          : 'full';
      out.push({ id: `clone-r${i + 1}`, layout, slots: slots.length === 1 ? [slots[0]] : slots });
    }
    if (out.length > 0) return out;
  }

  if (Array.isArray(raw.sectionOrder) && raw.sectionOrder.length > 0) {
    const layoutKind = String(raw.layoutKind || '').toLowerCase();
    const heroVariant =
      layoutKind === 'terminal-minimal'
        ? 'terminal-window'
        : layoutKind === 'hybrid-editorial'
          ? 'minimal-editorial'
          : 'bento-split';
    const seen = new Set<string>();
    const out: LayoutRow[] = [];
    for (let i = 0; i < raw.sectionOrder.length; i += 1) {
      const section = String(raw.sectionOrder[i] || '').trim().toLowerCase();
      if (!section || seen.has(section)) continue;
      seen.add(section);
      out.push(...mapSectionKeyToRows(section, i, heroVariant));
    }
    if (out.length > 0) return out;
  }

  return null;
}

/**
 * Strictly maps a Vision AI or local palette payload into a validated, Camo-safe LayoutDocument.
 */
export function mapVisionPayloadToLayoutDocument(
  raw: RawVisionLayoutPayload | null | undefined,
  fallbackTemplateId = 'creator-midnight-signature'
): LayoutDocument {
  const baseDoc = cloneTemplateDocument(fallbackTemplateId);
  if (!raw || typeof raw !== 'object') {
    return baseDoc;
  }

  const surfaceMode: SurfaceMode = raw.surfaceMode === 'light' ? 'light' : 'dark';
  const alignment: HeaderAlign = raw.alignment === 'center' ? 'center' : 'left';
  const cardChrome: CardChromeStyle =
    typeof raw.cardChrome === 'string' && VALID_CHROMES.has(raw.cardChrome as CardChromeStyle)
      ? (raw.cardChrome as CardChromeStyle)
      : raw.layoutKind === 'terminal-minimal'
        ? 'macos-terminal'
        : baseDoc.cardChrome || 'default';

  const defaultPalette: StudioPalette =
    surfaceMode === 'light'
      ? {
          canvasBg: '#F6F8FA',
          cardBg: '#FFFFFF',
          border: '#D0D7DE',
          text: '#1F2328',
          muted: '#57606A',
          primary: '#4F46E5',
          accent: '#059669',
          badgeLabelBg: '#424A53',
          accentMode: 'gradient',
          gradientAngle: 135,
        }
      : {
          canvasBg: '#0D1117',
          cardBg: '#161B22',
          border: '#30363D',
          text: '#E6EDF3',
          muted: '#8B949E',
          primary: '#6366F1',
          accent: '#10B981',
          badgeLabelBg: '#21262D',
          accentMode: 'gradient',
          gradientAngle: 135,
        };

  const sanitizedPalette = sanitizePalette(
    {
      canvasBg:
        typeof raw.palette?.canvasBg === 'string' ? raw.palette.canvasBg : undefined,
      cardBg: typeof raw.palette?.cardBg === 'string' ? raw.palette.cardBg : undefined,
      border: typeof raw.palette?.border === 'string' ? raw.palette.border : undefined,
      text: typeof raw.palette?.text === 'string' ? raw.palette.text : undefined,
      muted: typeof raw.palette?.muted === 'string' ? raw.palette.muted : undefined,
      primary: typeof raw.palette?.primary === 'string' ? raw.palette.primary : undefined,
      accent: typeof raw.palette?.accent === 'string' ? raw.palette.accent : undefined,
      badgeLabelBg:
        typeof raw.palette?.badgeLabelBg === 'string'
          ? raw.palette.badgeLabelBg
          : undefined,
    },
    defaultPalette
  );

  // Enforce WCAG contrast for body text and muted ink against cardBg
  sanitizedPalette.text = ensureContrastColor(
    sanitizedPalette.text,
    sanitizedPalette.cardBg,
    4.5
  );
  sanitizedPalette.muted = ensureContrastColor(
    sanitizedPalette.muted,
    sanitizedPalette.cardBg,
    3.2
  );

  const builtRows = buildRowsFromRaw(raw) || baseDoc.rows;
  const docName =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 60)
      : 'Cloned Screenshot Layout';

  const candidate: LayoutDocument = {
    id: `doc-clone-${Date.now()}`,
    name: docName,
    templateId: baseDoc.templateId,
    surfaceMode,
    exportDualTheme: baseDoc.exportDualTheme,
    badgeColorMode: surfaceMode === 'light' ? 'monochrome-light' : 'brand-colored',
    alignment,
    palette: sanitizedPalette,
    typography: { ...DEFAULT_TYPOGRAPHY, ...baseDoc.typography },
    animation: { ...DEFAULT_ANIMATION, ...baseDoc.animation },
    cardChrome,
    rows: builtRows,
  };

  return sanitizeLayoutDocument(candidate) || baseDoc;
}

/**
 * Downscales an uploaded screenshot via browser canvas to JPEG <= 1200px for fast Vision AI calls.
 */
export async function compressScreenshotForVision(
  file: File
): Promise<{ imageBase64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode screenshot image.'));
      el.src = objectUrl;
    });

    const maxEdge = 1200;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const w = Math.max(16, Math.round(img.width * scale));
    const h = Math.max(16, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser canvas unavailable.');

    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) throw new Error('Failed to encode screenshot.');

    return {
      imageBase64: dataUrl.slice(commaIdx + 1),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Pure browser-side fallback that extracts dominant canvas/card colors and surface polarity
 * from an uploaded screenshot without sending any image data off the device.
 */
export async function analyzeScreenshotLocallyToLayout(
  file: File
): Promise<ClonedLayoutResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = objectUrl;
    });

    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser canvas unavailable.');

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let edgeLumSum = 0;
    let edgeCount = 0;
    const bgBuckets = new Map<string, { r: number; g: number; b: number; count: number }>();
    const vibrantBuckets = new Map<
      string,
      { r: number; g: number; b: number; count: number; sat: number }
    >();

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const idx = (y * size + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        if (a < 180) continue;

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const isEdge = x < 8 || x >= size - 8 || y < 8 || y >= size - 8;
        if (isEdge) {
          edgeLumSum += lum;
          edgeCount += 1;
        }

        const qR = Math.round(r / 24) * 24;
        const qG = Math.round(g / 24) * 24;
        const qB = Math.round(b / 24) * 24;
        const key = `${qR},${qG},${qB}`;

        const prevBg = bgBuckets.get(key);
        bgBuckets.set(key, {
          r: (prevBg?.r ?? 0) + r,
          g: (prevBg?.g ?? 0) + g,
          b: (prevBg?.b ?? 0) + b,
          count: (prevBg?.count ?? 0) + 1,
        });

        const { s, l } = rgbToHsl(r, g, b);
        if (s > 0.35 && l > 0.22 && l < 0.82) {
          const prevV = vibrantBuckets.get(key);
          vibrantBuckets.set(key, {
            r: (prevV?.r ?? 0) + r,
            g: (prevV?.g ?? 0) + g,
            b: (prevV?.b ?? 0) + b,
            count: (prevV?.count ?? 0) + 1,
            sat: s,
          });
        }
      }
    }

    const avgEdgeLum = edgeCount > 0 ? edgeLumSum / edgeCount : 0.15;
    const surfaceMode: SurfaceMode = avgEdgeLum > 0.58 ? 'light' : 'dark';

    const topBg = [...bgBuckets.values()].sort((a, b) => b.count - a.count);
    const canvasRgb = topBg[0];
    const canvasBg = canvasRgb
      ? rgbToHex(
          canvasRgb.r / canvasRgb.count,
          canvasRgb.g / canvasRgb.count,
          canvasRgb.b / canvasRgb.count
        )
      : surfaceMode === 'light'
        ? '#F6F8FA'
        : '#0D1117';

    const cardCandidate = topBg[1] || topBg[0];
    const cardBg = cardCandidate
      ? rgbToHex(
          cardCandidate.r / cardCandidate.count,
          cardCandidate.g / cardCandidate.count,
          cardCandidate.b / cardCandidate.count
        )
      : surfaceMode === 'light'
        ? '#FFFFFF'
        : '#161B22';

    const topVibrant = [...vibrantBuckets.values()].sort(
      (a, b) => b.count * b.sat - a.count * a.sat
    );
    const primaryHex = topVibrant[0]
      ? rgbToHex(
          topVibrant[0].r / topVibrant[0].count,
          topVibrant[0].g / topVibrant[0].count,
          topVibrant[0].b / topVibrant[0].count
        )
      : surfaceMode === 'light'
        ? '#4F46E5'
        : '#6366F1';
    const accentHex = topVibrant[1]
      ? rgbToHex(
          topVibrant[1].r / topVibrant[1].count,
          topVibrant[1].g / topVibrant[1].count,
          topVibrant[1].b / topVibrant[1].count
        )
      : surfaceMode === 'light'
        ? '#059669'
        : '#10B981';

    const clonedDoc = mapVisionPayloadToLayoutDocument({
      name: 'Local Screenshot Palette',
      surfaceMode,
      sectionOrder: ['header', 'socials', 'about', 'skills', 'stats', 'projects'],
      palette: {
        canvasBg: sanitizeHexColor(canvasBg, surfaceMode === 'light' ? '#F6F8FA' : '#0D1117'),
        cardBg: sanitizeHexColor(cardBg, surfaceMode === 'light' ? '#FFFFFF' : '#161B22'),
        primary: sanitizeHexColor(primaryHex, '#6366F1'),
        accent: sanitizeHexColor(accentHex, '#10B981'),
      },
    });

    return {
      document: clonedDoc,
      source: 'local',
      surfaceMode,
      detectedPalette: {
        canvasBg: clonedDoc.palette.canvasBg,
        cardBg: clonedDoc.palette.cardBg,
        primary: clonedDoc.palette.primary,
        accent: clonedDoc.palette.accent,
      },
      summary: `Extracted ${surfaceMode}-mode palette (${clonedDoc.palette.primary} / ${clonedDoc.palette.accent}) locally in your browser.`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
