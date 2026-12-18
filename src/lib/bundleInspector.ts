import type { CompiledLayoutBundle } from './layoutCompiler';
import type { StoredMediaRecord } from './mediaStore';
import {
  AUTO_REFRESH_SCRIPT_PATH,
  AUTO_REFRESH_WORKFLOW_PATH,
  sanitizeAutoRefreshConfig,
  type AutoRefreshConfig,
  type AutoRefreshSchedule,
} from './autoRefresh';

export type CamoSafetyLevel = 'safe' | 'advisory' | 'risk';

export interface BundleFileEntry {
  path: string;
  kind: 'markdown' | 'svg' | 'media' | 'config' | 'guide' | 'workflow' | 'script';
  sizeBytes: number;
  sizeLabel: string;
  camoStatus: CamoSafetyLevel;
}

export interface BundleInspectionReport {
  files: BundleFileEntry[];
  totalBytes: number;
  totalSizeLabel: string;
  svgCount: number;
  mediaCount: number;
  largestAssetBytes: number;
  isDualTheme: boolean;
  hasAutoRefresh: boolean;
  autoRefreshSchedule?: AutoRefreshSchedule;
  overallCamo: CamoSafetyLevel;
}

export interface BundleValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  checkedSvgCount: number;
  referencedAssetCount: number;
  hasDualThemePicture: boolean;
}

const CAMO_ADVISORY_BYTES = 1.5 * 1024 * 1024;
const CAMO_RISK_BYTES = 4.5 * 1024 * 1024;
const CAMO_HARD_CAP_BYTES = 5 * 1024 * 1024;

const utf8Encoder = new TextEncoder();

function measureUtf8Bytes(content: string): number {
  return utf8Encoder.encode(content).byteLength;
}

export function formatBundleBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function classifyCamoSafety(bytes: number): CamoSafetyLevel {
  if (bytes > CAMO_RISK_BYTES) return 'risk';
  if (bytes > CAMO_ADVISORY_BYTES) return 'advisory';
  return 'safe';
}

/**
 * Inspects a compiled README bundle and enumerates every file that will be written
 * into the downloadable ZIP archive, along with exact byte sizes and Camo status.
 */
export type InspectableBundle = Pick<CompiledLayoutBundle, 'readmeMarkdown' | 'assets'> & {
  binaryAssets?: Record<string, Uint8Array>;
};

export function inspectCompiledBundle(
  bundle: InspectableBundle,
  _mediaMap: Record<string, StoredMediaRecord> = {},
  includeStudioConfig = true,
  autoRefreshConfig?: AutoRefreshConfig | null
): BundleInspectionReport {
  const files: BundleFileEntry[] = [];
  const readmeBytes = measureUtf8Bytes(bundle.readmeMarkdown || '');

  files.push({
    path: 'README.md',
    kind: 'markdown',
    sizeBytes: readmeBytes,
    sizeLabel: formatBundleBytes(readmeBytes),
    camoStatus: 'safe',
  });

  let svgCount = 0;
  let mediaCount = 0;
  let largestAssetBytes = 0;
  let totalBytes = readmeBytes;

  const svgPaths = Object.keys(bundle.assets || {}).sort();
  for (const filepath of svgPaths) {
    const bytes = measureUtf8Bytes(bundle.assets[filepath] || '');
    svgCount += 1;
    largestAssetBytes = Math.max(largestAssetBytes, bytes);
    totalBytes += bytes;
    files.push({
      path: filepath,
      kind: 'svg',
      sizeBytes: bytes,
      sizeLabel: formatBundleBytes(bytes),
      camoStatus: classifyCamoSafety(bytes),
    });
  }

  const binaryMap = bundle.binaryAssets || {};
  const binaryPaths = Object.keys(binaryMap).sort();
  for (const mediaPath of binaryPaths) {
    const bytes = binaryMap[mediaPath]?.byteLength ?? 0;
    mediaCount += 1;
    largestAssetBytes = Math.max(largestAssetBytes, bytes);
    totalBytes += bytes;
    files.push({
      path: mediaPath,
      kind: 'media',
      sizeBytes: bytes,
      sizeLabel: bytes > 0 ? formatBundleBytes(bytes) : 'Bundled',
      camoStatus: classifyCamoSafety(bytes),
    });
  }

  if (includeStudioConfig) {
    const estConfigBytes = 3 * 1024;
    totalBytes += estConfigBytes;
    files.push({
      path: 'readmeprism-config.json',
      kind: 'config',
      sizeBytes: estConfigBytes,
      sizeLabel: '~3 KB',
      camoStatus: 'safe',
    });
  }

  const estGuideBytes = 4 * 1024;
  totalBytes += estGuideBytes;
  files.push({
    path: 'HOW-TO-UPLOAD.md',
    kind: 'guide',
    sizeBytes: estGuideBytes,
    sizeLabel: '~4 KB',
    camoStatus: 'safe',
  });

  const resolvedRefresh = autoRefreshConfig
    ? sanitizeAutoRefreshConfig(autoRefreshConfig)
    : null;
  const hasAutoRefresh = Boolean(resolvedRefresh?.enabled);
  if (hasAutoRefresh && resolvedRefresh) {
    const estWorkflowBytes = 1200;
    const estScriptBytes = 327 * 1024;
    totalBytes += estWorkflowBytes + estScriptBytes;
    files.push(
      {
        path: AUTO_REFRESH_WORKFLOW_PATH,
        kind: 'workflow',
        sizeBytes: estWorkflowBytes,
        sizeLabel: '~1 KB',
        camoStatus: 'safe',
      },
      {
        path: AUTO_REFRESH_SCRIPT_PATH,
        kind: 'script',
        sizeBytes: estScriptBytes,
        sizeLabel: '~327 KB',
        camoStatus: 'safe',
      }
    );
  }

  const isDualTheme =
    (bundle.readmeMarkdown.includes('prefers-color-scheme: dark') &&
      bundle.readmeMarkdown.includes('prefers-color-scheme: light')) ||
    (bundle.readmeMarkdown.includes('#gh-dark-mode-only') &&
      bundle.readmeMarkdown.includes('#gh-light-mode-only'));

  return {
    files,
    totalBytes,
    totalSizeLabel: formatBundleBytes(totalBytes),
    svgCount,
    mediaCount,
    largestAssetBytes,
    isDualTheme,
    hasAutoRefresh,
    autoRefreshSchedule: hasAutoRefresh ? resolvedRefresh?.schedule : undefined,
    overallCamo: classifyCamoSafety(largestAssetBytes),
  };
}

/**
 * Validates README integrity: relative `./assets/` link resolution, pure-SVG XML boundaries,
 * zero visible watermarks, zero forbidden CSS/script patterns, and GitHub Camo size safety.
 */
export function validateBundleIntegrity(
  bundle: InspectableBundle,
  expectDualTheme = false
): BundleValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const md = bundle.readmeMarkdown || '';
  const assets = bundle.assets || {};
  const binaryMap = bundle.binaryAssets || {};

  if (md.trim().length < 20) {
    errors.push('README.md output is unexpectedly empty.');
  }

  if (/made with readmeprism|powered by readmeprism/i.test(md)) {
    errors.push('README.md contains a forbidden visible watermark.');
  }

  // Verify every ./assets/... path referenced in README.md resolves cleanly
  const assetRefs = Array.from(
    new Set(
      Array.from(md.matchAll(/(?:\.\/)?(assets\/[a-zA-Z0-9._-]+)/g), (m) => m[1])
    )
  );
  for (const refPath of assetRefs) {
    const inSvgAssets = Object.prototype.hasOwnProperty.call(assets, refPath);
    const inBinaryAssets = Object.prototype.hasOwnProperty.call(binaryMap, refPath);
    if (!inSvgAssets && !inBinaryAssets) {
      errors.push(`Broken asset reference in README.md: ${refPath}`);
    }
  }

  let checkedSvgCount = 0;
  for (const [filepath, svg] of Object.entries(assets)) {
    checkedSvgCount += 1;
    const trimmed = (svg || '').trim();
    if (!trimmed.startsWith('<svg') || !trimmed.endsWith('</svg>')) {
      errors.push(`${filepath}: invalid SVG root wrapper.`);
    }
    if (!/viewBox\s*=\s*"[^"]+"/i.test(trimmed)) {
      errors.push(`${filepath}: missing viewBox attribute.`);
    }
    if (/<script\b/i.test(trimmed) || /javascript:/i.test(trimmed)) {
      errors.push(`${filepath}: contains disallowed script or javascript: URI.`);
    }
    if (/clip-path\s*:\s*inset\(\s*0\s+100%\s+0\s+0\s*\)/i.test(trimmed)) {
      errors.push(`${filepath}: contains forbidden clip-path: inset(0 100% 0 0) animation.`);
    }
    const bytes = measureUtf8Bytes(trimmed);
    if (bytes > CAMO_HARD_CAP_BYTES) {
      errors.push(`${filepath}: exceeds GitHub Camo 5 MB limit (${formatBundleBytes(bytes)}).`);
    } else if (bytes > CAMO_ADVISORY_BYTES) {
      warnings.push(`${filepath}: large SVG (${formatBundleBytes(bytes)}).`);
    }
  }

  const hasDualThemePicture =
    (md.includes('prefers-color-scheme: dark') && md.includes('prefers-color-scheme: light')) ||
    (md.includes('#gh-dark-mode-only') && md.includes('#gh-light-mode-only'));

  if (expectDualTheme) {
    if (!hasDualThemePicture) {
      errors.push('Dual-theme mode enabled, but README.md is missing <picture> dark/light theme sources.');
    }
    const hasDarkSvg = Object.keys(assets).some((p) => p.endsWith('-dark.svg'));
    const hasLightSvg = Object.keys(assets).some((p) => p.endsWith('-light.svg'));
    if (!hasDarkSvg || !hasLightSvg) {
      errors.push('Dual-theme mode enabled, but matching -dark.svg / -light.svg files were not generated.');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    checkedSvgCount,
    referencedAssetCount: assetRefs.length,
    hasDualThemePicture,
  };
}
