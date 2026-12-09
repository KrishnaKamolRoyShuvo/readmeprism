import type { StudioPalette } from './layoutTypes';

export interface SanitizeHrefOptions {
  allowMailto?: boolean;
  allowHash?: boolean;
}

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/g;

/**
 * Validates user- or AI-supplied URLs so only safe web protocols (`https:`, `http:`,
 * optional `mailto:`, optional `#anchor`) are ever emitted in HTML/SVG/Markdown.
 */
export function sanitizeHref(
  raw: string,
  options: SanitizeHrefOptions = {}
): string {
  const { allowMailto = true, allowHash = false } = options;
  const cleaned = String(raw || '').replace(CONTROL_CHARS_RE, '').trim();
  if (!cleaned) return '';

  if (allowHash && cleaned.startsWith('#')) {
    return /^#[a-zA-Z0-9_-]+$/.test(cleaned) ? cleaned : '';
  }

  // Reject protocol-relative //evil.com or explicit dangerous schemes before URL parsing
  if (cleaned.startsWith('//')) return '';
  if (/^(?:javascript|data|vbscript|file):/i.test(cleaned)) return '';

  if (/^mailto:/i.test(cleaned)) {
    if (!allowMailto) return '';
    const addr = cleaned.slice(7).split('?')[0].trim();
    return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(addr) ? `mailto:${addr}` : '';
  }

  const withScheme = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : /^[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(cleaned)
      ? `https://${cleaned}`
      : '';

  if (!withScheme) return '';

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Sanitizes a URL and encodes parentheses/whitespace so Markdown `[label](url)` links
 * cannot be broken out of.
 */
export function escapeMarkdownLinkUrl(
  raw: string,
  options: SanitizeHrefOptions = { allowMailto: true }
): string {
  const safe = sanitizeHref(raw, options);
  if (!safe) return '';
  return safe
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\s+/g, '%20');
}

/**
 * Validates and normalizes `#RGB` or `#RRGGBB` hex colors. Returns `fallback` if invalid
 * to prevent XML attribute or CSS `<style>` breakout via crafted palette values.
 */
export function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  const safeFallback = /^#[0-9a-fA-F]{6}$/.test(fallback)
    ? fallback.toUpperCase()
    : '#6366F1';
  const cleaned = String(raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return safeFallback;
}

/**
 * Returns a strictly validated `StudioPalette` safe for direct interpolation into SVG XML & CSS.
 */
export function sanitizePalette(
  palette: Partial<StudioPalette> | undefined,
  fallback: StudioPalette
): StudioPalette {
  const rawAngle = Number(palette?.gradientAngle ?? fallback.gradientAngle ?? 135);
  const gradientAngle = Number.isFinite(rawAngle)
    ? Math.max(0, Math.min(360, Math.round(rawAngle)))
    : 135;

  const accentMode =
    palette?.accentMode === 'single' || palette?.accentMode === 'gradient'
      ? palette.accentMode
      : fallback.accentMode;

  return {
    canvasBg: sanitizeHexColor(palette?.canvasBg, fallback.canvasBg),
    cardBg: sanitizeHexColor(palette?.cardBg, fallback.cardBg),
    border: sanitizeHexColor(palette?.border, fallback.border),
    text: sanitizeHexColor(palette?.text, fallback.text),
    muted: sanitizeHexColor(palette?.muted, fallback.muted),
    primary: sanitizeHexColor(palette?.primary, fallback.primary),
    accent: sanitizeHexColor(palette?.accent, fallback.accent),
    badgeLabelBg: sanitizeHexColor(palette?.badgeLabelBg, fallback.badgeLabelBg),
    accentMode,
    gradientAngle,
  };
}

const DISALLOWED_SVG_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
]);

function isUnsafeSvgAttrValue(attrName: string, attrValue: string): boolean {
  const name = attrName.toLowerCase();
  const val = attrValue.replace(CONTROL_CHARS_RE, '').trim();

  if (name.startsWith('on')) return true;

  if (name === 'href' || name === 'xlink:href' || name === 'src') {
    const normalized = val.toLowerCase().replace(/\s+/g, '');
    if (
      normalized.startsWith('javascript:') ||
      normalized.startsWith('vbscript:')
    ) {
      return true;
    }
    if (
      normalized.startsWith('data:') &&
      !/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(normalized)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * DOM-based SVG sanitizer that strips executable tags, `<foreignObject>`, `on*` handlers,
 * `javascript:`/`data:` URLs, and `<animate>`/`<set>` mutations targeting `href` or `on*`.
 */
export function sanitizeSvgXml(rawSvg: string): string {
  const input = String(rawSvg || '').trim();
  if (!input) return '';

  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(input, 'image/svg+xml');
      const parserError = doc.querySelector('parsererror');
      const root = doc.documentElement;

      if (!parserError && root && root.tagName.toLowerCase() === 'svg') {
        const walk = (el: Element): void => {
          const children = Array.from(el.children);
          for (const child of children) {
            const tag = child.tagName.toLowerCase();
            if (DISALLOWED_SVG_TAGS.has(tag)) {
              child.remove();
              continue;
            }

            if (tag === 'animate' || tag === 'set' || tag === 'animatetransform') {
              const targetAttr = (child.getAttribute('attributeName') || '')
                .trim()
                .toLowerCase();
              if (
                targetAttr === 'href' ||
                targetAttr === 'xlink:href' ||
                targetAttr.startsWith('on')
              ) {
                child.remove();
                continue;
              }
            }

            if (tag === 'style' && child.textContent) {
              child.textContent = child.textContent
                .replace(/@import[^;]*;?/gi, '')
                .replace(/expression\s*\([^)]*\)/gi, '')
                .replace(/javascript\s*:/gi, '');
            }

            for (const attr of Array.from(child.attributes)) {
              if (isUnsafeSvgAttrValue(attr.name, attr.value)) {
                child.removeAttribute(attr.name);
              }
            }

            walk(child);
          }
        };

        for (const attr of Array.from(root.attributes)) {
          if (isUnsafeSvgAttrValue(attr.name, attr.value)) {
            root.removeAttribute(attr.name);
          }
        }
        walk(root);

        return new XMLSerializer().serializeToString(root);
      }
    } catch {
      // Fall through to regex sanitization
    }
  }

  // SSR / fallback sanitization
  return input
    .replace(/<(script|foreignObject|iframe|object|embed|link|meta|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|link|meta|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript)\s*:/gi, '');
}
