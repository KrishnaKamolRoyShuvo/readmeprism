import type {
  AnimationConfig,
  CardChromeStyle,
  EmailVisibility,
  LayoutDocument,
  LayoutRow,
  RowLayoutKind,
  StudioPalette,
  TypographyConfig,
  WidgetType,
} from './layoutTypes';
import type { BadgeColorMode, HeaderAlign, SurfaceMode } from './types';
import { cloneTemplateDocument, getStudioTemplateById } from './studioTemplates';
import { sanitizeLayoutDocument, studioUrl } from './studioStore';

interface ShareSlotPayload {
  t: WidgetType;
  v: string;
  ti?: string;
  m?: number;
  a?: HeaderAlign;
  sh?: boolean;
}

interface ShareRowPayload {
  l: RowLayoutKind;
  s: ShareSlotPayload[];
}

interface ShareDesignPayloadV1 {
  v: 1;
  tid: string;
  sm: SurfaceMode;
  dt: 0 | 1;
  ev: EmailVisibility;
  al: HeaderAlign;
  bm: BadgeColorMode;
  ch: CardChromeStyle;
  pal: StudioPalette;
  typ: TypographyConfig;
  ani: AnimationConfig;
  rows: ShareRowPayload[];
}

const MAX_ENCODED_SHARE_LENGTH = 12000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Encodes strictly visual design & layout settings into a URL-safe base64url token.
 * Deliberately excludes customText, mediaId, media captions, CV text, emails, and profile data.
 */
export function encodeShareableDesignSettings(
  doc: LayoutDocument,
  templateId: string
): string {
  const payload: ShareDesignPayloadV1 = {
    v: 1,
    tid: templateId || doc.templateId,
    sm: doc.surfaceMode === 'light' ? 'light' : 'dark',
    dt: doc.exportDualTheme ? 1 : 0,
    ev: doc.emailVisibility ?? 'contact-link',
    al: doc.alignment === 'center' ? 'center' : 'left',
    bm: doc.badgeColorMode,
    ch: doc.cardChrome ?? 'default',
    pal: doc.palette,
    typ: doc.typography,
    ani: doc.animation,
    rows: doc.rows.map((row) => ({
      l: row.layout,
      s: row.slots.map((slot) => ({
        t: slot.type,
        v: slot.variant,
        ...(slot.title !== undefined ? { ti: slot.title } : {}),
        ...(slot.maxItems !== undefined ? { m: slot.maxItems } : {}),
        ...(slot.align !== undefined ? { a: slot.align } : {}),
        ...(slot.showHeading !== undefined ? { sh: slot.showHeading } : {}),
      })),
    })),
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

/**
 * Decodes and strictly sanitizes a shared design settings token back into a LayoutDocument.
 * Returns null for malformed, unsupported, or oversized payloads.
 */
export function decodeShareableDesignSettings(
  encoded: string
): { templateId: string; document: LayoutDocument } | null {
  const clean = String(encoded || '').trim();
  if (!clean || clean.length > MAX_ENCODED_SHARE_LENGTH) return null;

  const bytes = base64UrlToBytes(clean);
  if (!bytes) return null;

  try {
    const json = new TextDecoder().decode(bytes);
    const raw = JSON.parse(json) as Partial<ShareDesignPayloadV1>;
    if (!raw || raw.v !== 1 || typeof raw.tid !== 'string') return null;

    const baseTpl = getStudioTemplateById(raw.tid);
    const baseDoc = cloneTemplateDocument(baseTpl.id);

    const decodedRows: LayoutRow[] = Array.isArray(raw.rows)
      ? raw.rows.map((r, rIdx) => ({
          id: `shared-row-${rIdx + 1}`,
          layout: r?.l ?? 'full',
          slots: Array.isArray(r?.s)
            ? r.s.map((w, sIdx) => ({
                id: `shared-w-${rIdx + 1}-${sIdx + 1}`,
                type: w.t,
                variant: w.v,
                ...(w.ti !== undefined ? { title: w.ti } : {}),
                ...(w.m !== undefined ? { maxItems: w.m } : {}),
                ...(w.a !== undefined ? { align: w.a } : {}),
                ...(w.sh !== undefined ? { showHeading: w.sh } : {}),
              }))
            : [],
        }))
      : baseDoc.rows;

    const candidate: LayoutDocument = {
      ...baseDoc,
      templateId: baseTpl.id,
      surfaceMode: raw.sm === 'light' ? 'light' : 'dark',
      exportDualTheme: raw.dt === 1,
      emailVisibility:
        raw.ev === 'show' || raw.ev === 'hide' || raw.ev === 'contact-link'
          ? raw.ev
          : baseDoc.emailVisibility,
      alignment: raw.al === 'center' ? 'center' : 'left',
      badgeColorMode: raw.bm ?? baseDoc.badgeColorMode,
      cardChrome: raw.ch ?? baseDoc.cardChrome,
      palette: raw.pal ?? baseDoc.palette,
      typography: raw.typ ?? baseDoc.typography,
      animation: raw.ani ?? baseDoc.animation,
      rows: decodedRows.length > 0 ? decodedRows : baseDoc.rows,
    };

    const sanitized = sanitizeLayoutDocument(candidate);
    if (!sanitized || sanitized.rows.length === 0) return null;

    return { templateId: baseTpl.id, document: sanitized };
  } catch {
    return null;
  }
}

/**
 * Builds a complete shareable Studio URL carrying only sanitized design settings.
 */
export function buildShareableStudioUrl(doc: LayoutDocument, templateId: string): string {
  const token = encodeShareableDesignSettings(doc, templateId);
  const rel = studioUrl('customize', { template: templateId, share: token });
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${rel}`;
  }
  return rel;
}
