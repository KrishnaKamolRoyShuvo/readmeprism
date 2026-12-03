import type {
  BorderStyle,
  ClonedBlueprint,
  CornerRadiusStyle,
  DesignConfig,
  SurfaceMode,
  TemplateId,
  TextureStyle,
  ThemeConfig,
} from './types';

export interface ScreenshotDesignResult {
  theme: ThemeConfig;
  designPatch: Partial<DesignConfig>;
  blueprint?: ClonedBlueprint | null;
  summary: string;
  source: 'local' | 'ai';
}
interface RGB {
  r: number;
  g: number;
  b: number;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbToHex({ r, g, b }: RGB): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function getLuminance({ r, g, b }: RGB): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getSaturation({ r, g, b }: RGB): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function colorDistance(a: RGB, b: RGB): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function adjustBrightness(rgb: RGB, factor: number): RGB {
  return {
    r: clampByte(rgb.r * factor),
    g: clampByte(rgb.g * factor),
    b: clampByte(rgb.b * factor),
  };
}

function ensureReadableAccent(rgb: RGB, isDark: boolean): RGB {
  let c = { ...rgb };
  const lum = getLuminance(c);
  if (isDark && lum < 110) {
    // Boost dark hues so they pop on dark SVG cards
    const boost = Math.min(2.2, 130 / Math.max(25, lum));
    c = {
      r: clampByte(c.r * boost + 35),
      g: clampByte(c.g * boost + 35),
      b: clampByte(c.b * boost + 35),
    };
  } else if (!isDark && lum > 155) {
    // Deepen pastel hues so they stay crisp on light SVG cards
    c = adjustBrightness(c, 0.62);
  }
  return c;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the uploaded image file.'));
    };
    img.src = url;
  });
}

export async function analyzeScreenshotLocally(file: File): Promise<ScreenshotDesignResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, or WEBP screenshot.');
  }

  const img = await loadImageElement(file);
  const maxDim = 140;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(16, Math.round(img.width * scale));
  const h = Math.max(16, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Quantize into 24-unit buckets to find dominant background & vibrant accent clusters
  const bgBuckets = new Map<string, { count: number; sum: RGB }>();
  const accentBuckets = new Map<string, { score: number; sum: RGB }>();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const alpha = data[idx + 3];
      if (alpha < 180) continue;

      const rgb: RGB = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      const sat = getSaturation(rgb);
      const lum = getLuminance(rgb);

      // Low-saturation pixels represent canvas & card surfaces
      if (sat < 0.36) {
        const key = `${Math.round(rgb.r / 20)}-${Math.round(rgb.g / 20)}-${Math.round(rgb.b / 20)}`;
        const entry = bgBuckets.get(key) ?? { count: 0, sum: { r: 0, g: 0, b: 0 } };
        entry.count += 1;
        entry.sum.r += rgb.r;
        entry.sum.g += rgb.g;
        entry.sum.b += rgb.b;
        bgBuckets.set(key, entry);
      }

      // Vibrant pixels represent primary & secondary brand accents
      if (sat >= 0.28 && lum > 28 && lum < 238) {
        const key = `${Math.round(rgb.r / 28)}-${Math.round(rgb.g / 28)}-${Math.round(rgb.b / 28)}`;
        const entry = accentBuckets.get(key) ?? { score: 0, sum: { r: 0, g: 0, b: 0 } };
        entry.score += 1 + sat * 2.5;
        entry.sum.r += rgb.r;
        entry.sum.g += rgb.g;
        entry.sum.b += rgb.b;
        accentBuckets.set(key, entry);
      }
    }
  }

  const sortedBg = [...bgBuckets.values()]
    .map((b) => ({
      count: b.count,
      rgb: {
        r: b.sum.r / b.count,
        g: b.sum.g / b.count,
        b: b.sum.b / b.count,
      },
    }))
    .sort((a, b) => b.count - a.count);

  const dominantBg: RGB = sortedBg[0]?.rgb ?? { r: 13, g: 17, b: 23 };
  const isDark = getLuminance(dominantBg) < 135;
  const surfaceMode: SurfaceMode = isDark ? 'dark' : 'light';

  // Pick a second distinct neutral tone for card surface, or derive a clean stepped shade
  const secondaryBg = sortedBg.find(
    (b) => colorDistance(b.rgb, dominantBg) >= 14 && colorDistance(b.rgb, dominantBg) <= 75
  )?.rgb;

  const bannerBgRgb: RGB = isDark
    ? {
        r: Math.min(28, dominantBg.r),
        g: Math.min(34, dominantBg.g),
        b: Math.min(46, dominantBg.b),
      }
    : {
        r: Math.max(238, dominantBg.r),
        g: Math.max(241, dominantBg.g),
        b: Math.max(246, dominantBg.b),
      };

  const surfaceRgb: RGB = secondaryBg
    ? isDark
      ? {
          r: Math.min(42, Math.max(18, secondaryBg.r)),
          g: Math.min(48, Math.max(22, secondaryBg.g)),
          b: Math.min(64, Math.max(30, secondaryBg.b)),
        }
      : {
          r: Math.max(248, secondaryBg.r),
          g: Math.max(250, secondaryBg.g),
          b: Math.max(252, secondaryBg.b),
        }
    : isDark
      ? { r: bannerBgRgb.r + 12, g: bannerBgRgb.g + 15, b: bannerBgRgb.b + 20 }
      : { r: 255, g: 255, b: 255 };

  // Extract top two distinct vibrant colors
  const sortedAccents = [...accentBuckets.values()]
    .map((a) => {
      // Estimate pixel count from score (average weight ~2.4)
      const approxCount = Math.max(1, a.score / 2.4);
      return {
        score: a.score,
        rgb: {
          r: clampByte(a.sum.r / approxCount),
          g: clampByte(a.sum.g / approxCount),
          b: clampByte(a.sum.b / approxCount),
        },
      };
    })
    .sort((a, b) => b.score - a.score);

  const rawPrimary: RGB =
    sortedAccents[0]?.rgb ?? (isDark ? { r: 129, g: 140, b: 248 } : { r: 79, g: 70, b: 229 });

  const rawSecondary: RGB =
    sortedAccents.find((a) => colorDistance(a.rgb, rawPrimary) > 65)?.rgb ??
    (isDark ? { r: 52, g: 211, b: 153 } : { r: 16, g: 185, b: 129 });

  const primaryHex = rgbToHex(ensureReadableAccent(rawPrimary, isDark));
  const accentHex = rgbToHex(ensureReadableAccent(rawSecondary, isDark));
  const surfaceHex = rgbToHex(surfaceRgb);
  const bannerBgHex = rgbToHex(bannerBgRgb);

  // Infer matching template & geometry feel from luminance + saturation
  let templateId: TemplateId = isDark ? 'signature-prism' : 'minimal-daylight';
  let radius: CornerRadiusStyle = 'rounded';
  let texture: TextureStyle = isDark ? 'orbs' : 'dots';
  let borderStyle: BorderStyle = isDark ? 'gradient' : 'subtle';

  if (sortedAccents.length === 0) {
    // Monochrome / high-contrast screenshot
    templateId = isDark ? 'neo-brutalist' : 'minimal-daylight';
    radius = 'sharp';
    borderStyle = isDark ? 'brutalist' : 'subtle';
  } else if (isDark && rawPrimary.g > rawPrimary.r + 35 && rawPrimary.g > rawPrimary.b + 20) {
    templateId = 'terminal-hacker';
    radius = 'sharp';
    texture = 'scanlines';
    borderStyle = 'subtle';
  } else if (isDark && rawPrimary.r > 190 && rawPrimary.b > 140) {
    templateId = 'cyberpunk-neon';
    radius = 'sharp';
    texture = 'grid';
    borderStyle = 'gradient';
  }

  return {
    theme: {
      mode: 'custom',
      presetId: 'screenshot-match',
      primary: primaryHex,
      accent: accentHex,
      surface: surfaceHex,
      bannerBg: bannerBgHex,
    },
    designPatch: {
      templateId,
      surfaceMode,
      radius,
      texture,
      borderStyle,
    },
    summary: `Matched ${isDark ? 'Dark' : 'Light'} theme (${primaryHex} & ${accentHex}) from "${file.name}".`,
    source: 'local',
  };
}