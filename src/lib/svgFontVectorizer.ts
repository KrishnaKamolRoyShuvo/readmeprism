import * as opentype from 'opentype.js';
import type { FontPresetId } from './types';

export const DISPLAY_FONT_WOFF_URLS: Partial<Record<FontPresetId, string>> = {
  'geometric-display':
    'https://cdn.jsdelivr.net/npm/@fontsource/space-grotesk@5/files/space-grotesk-latin-700-normal.woff',
  'cyber-orbit':
    'https://cdn.jsdelivr.net/npm/@fontsource/orbitron@5/files/orbitron-latin-700-normal.woff',
  'quantum-exo':
    'https://cdn.jsdelivr.net/npm/@fontsource/exo-2@5/files/exo-2-latin-700-normal.woff',
  'neo-chakra':
    'https://cdn.jsdelivr.net/npm/@fontsource/chakra-petch@5/files/chakra-petch-latin-700-normal.woff',
  'hyper-syne':
    'https://cdn.jsdelivr.net/npm/@fontsource/syne@5/files/syne-latin-700-normal.woff',
  'aero-rajdhani':
    'https://cdn.jsdelivr.net/npm/@fontsource/rajdhani@5/files/rajdhani-latin-700-normal.woff',
  'luxury-cinzel':
    'https://cdn.jsdelivr.net/npm/@fontsource/cinzel@5/files/cinzel-latin-700-normal.woff',
  'royal-bodoni':
    'https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-700-normal.woff',
  'signature-script':
    'https://cdn.jsdelivr.net/npm/@fontsource/pacifico@5/files/pacifico-latin-400-normal.woff',
  'retro-arcade':
    'https://cdn.jsdelivr.net/npm/@fontsource/silkscreen@5/files/silkscreen-latin-700-normal.woff',
  'art-deco':
    'https://cdn.jsdelivr.net/npm/@fontsource/poiret-one@5/files/poiret-one-latin-400-normal.woff',
  'neon-righteous':
    'https://cdn.jsdelivr.net/npm/@fontsource/righteous@5/files/righteous-latin-400-normal.woff',
};

const fontCache = new Map<FontPresetId, opentype.Font | null>();

export function isExpressiveDisplayFont(fontId: FontPresetId): boolean {
  return Boolean(DISPLAY_FONT_WOFF_URLS[fontId]);
}

async function loadDisplayFont(fontId: FontPresetId): Promise<opentype.Font | null> {
  if (fontCache.has(fontId)) {
    return fontCache.get(fontId) ?? null;
  }

  const url = DISPLAY_FONT_WOFF_URLS[fontId];
  if (!url || typeof fetch === 'undefined') {
    fontCache.set(fontId, null);
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      fontCache.set(fontId, null);
      return null;
    }
    const buffer = await res.arrayBuffer();
    const font = opentype.parse(buffer);
    fontCache.set(fontId, font);
    return font;
  } catch {
    fontCache.set(fontId, null);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function vectorizeSvgDisplayText(
  svg: string,
  fontId: FontPresetId
): Promise<string> {
  if (
    !svg ||
    typeof DOMParser === 'undefined' ||
    typeof XMLSerializer === 'undefined' ||
    !isExpressiveDisplayFont(fontId)
  ) {
    return svg;
  }

  const font = await loadDisplayFont(fontId);
  if (!font) {
    return svg;
  }

  try {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    if (doc.querySelector('parsererror')) {
      return svg;
    }

    const targets = Array.from(doc.querySelectorAll('text[data-display-text="true"]'));
    if (targets.length === 0) {
      return svg;
    }

    let modified = false;
    const svgNs = 'http://www.w3.org/2000/svg';

    for (const el of targets) {
      if (el.children.length > 0) continue;
      const text = el.textContent?.trim();
      if (!text) continue;

      const x = Number.parseFloat(el.getAttribute('x') || '0');
      const y = Number.parseFloat(el.getAttribute('y') || '0');
      const fontSize = Number.parseFloat(el.getAttribute('font-size') || '16');
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(fontSize) || fontSize <= 0) {
        continue;
      }

      const anchor = el.getAttribute('text-anchor') || 'start';
      const rawSpacing = el.getAttribute('letter-spacing');
      const letterSpacingPx = rawSpacing ? Number.parseFloat(rawSpacing) || 0 : 0;
      const renderOptions = {
        kerning: true,
        letterSpacing: letterSpacingPx / fontSize,
      };

      const advance = font.getAdvanceWidth(text, fontSize, renderOptions);
      const startX =
        anchor === 'middle' ? x - advance / 2 : anchor === 'end' ? x - advance : x;

      const pathData = font.getPath(text, startX, y, fontSize, renderOptions).toPathData(1);
      if (!pathData) continue;

      const pathEl = doc.createElementNS(svgNs, 'path');
      pathEl.setAttribute('d', pathData);
      pathEl.setAttribute('aria-label', text);

      for (const attr of ['fill', 'opacity', 'fill-opacity', 'class', 'transform']) {
        const val = el.getAttribute(attr);
        if (val) pathEl.setAttribute(attr, val);
      }

      el.replaceWith(pathEl);
      modified = true;
    }

    return modified ? new XMLSerializer().serializeToString(doc) : svg;
  } catch {
    return svg;
  }
}

export async function vectorizeBundleDisplayFonts(
  assets: Record<string, string>,
  fontId: FontPresetId
): Promise<Record<string, string>> {
  if (!isExpressiveDisplayFont(fontId)) {
    return assets;
  }

  const out: Record<string, string> = {};
  const entries = Object.entries(assets);
  await Promise.all(
    entries.map(async ([path, svg]) => {
      out[path] = path.endsWith('.svg') ? await vectorizeSvgDisplayText(svg, fontId) : svg;
    })
  );
  return out;
}
