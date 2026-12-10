import type {
  MediaAssetRef,
  MediaFrameStyle,
  MediaPurpose,
} from './layoutTypes';
import { sanitizeSvgXml } from './sanitize';

export interface StoredMediaRecord {
  ref: MediaAssetRef;
  dataUrl: string;
  createdAt: number;
  persisted?: boolean;
  storageWarning?: string;
}

export interface SaveMediaOptions {
  purpose: MediaPurpose;
  frameStyle?: MediaFrameStyle;
  altText?: string;
}

const DB_NAME = 'readmeprism_media_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'media_assets';

const MAX_RAW_BYTES = 8 * 1024 * 1024; // 8 MB hard upload cap
const MAX_GIF_BYTES = 5 * 1024 * 1024; // 5 MB GitHub Camo safe cap for animated GIFs
export const MAX_INLINE_GIF_BYTES = Math.round(3.5 * 1024 * 1024); // ~4.65 MB after SVG base64 +33% expansion
const STATIC_COMPRESS_THRESHOLD = 1.4 * 1024 * 1024;
const MAX_STATIC_EDGE = 1400;
const HERO_STATIC_EDGE = 640;

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

// Safe in-memory fallback when IndexedDB is unavailable (SSR or restricted private mode)
const memoryFallback = new Map<string, StoredMediaRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openVaultDB(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'ref.id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function generateMediaId(purpose: MediaPurpose): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36).slice(-4);
  return `${purpose}-${stamp}${rand}`;
}

function readFileAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode media file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read uploaded media file.'));
    reader.readAsDataURL(blob);
  });
}

function probeImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 0,
        height: img.naturalHeight || img.height || 0,
      });
    };
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

function sanitizeSvgMarkup(rawSvg: string): string {
  return sanitizeSvgXml(rawSvg);
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

async function optimizeStaticRaster(
  file: File,
  maxEdge = MAX_STATIC_EDGE
): Promise<{ dataUrl: string; mimeType: string; width: number; height: number; sizeBytes: number }> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const dims = await probeImageDimensions(rawDataUrl);

  const needsResize =
    Math.max(dims.width, dims.height) > maxEdge ||
    file.size > STATIC_COMPRESS_THRESHOLD;

  if (!needsResize || dims.width === 0 || dims.height === 0) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type,
      width: dims.width,
      height: dims.height,
      sizeBytes: file.size,
    };
  }

  const scale = Math.min(1, maxEdge / Math.max(dims.width, dims.height));
  const targetW = Math.max(32, Math.round(dims.width * scale));
  const targetH = Math.max(32, Math.round(dims.height * scale));

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded image.'));
    el.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      mimeType: file.type,
      width: dims.width,
      height: dims.height,
      sizeBytes: file.size,
    };
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Preserve alpha channel for PNG and WebP; compress JPEG cleanly
  const outMime =
    file.type === 'image/png'
      ? 'image/png'
      : file.type === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';
  const outDataUrl =
    outMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : outMime === 'image/webp'
        ? canvas.toDataURL('image/webp', 0.9)
        : canvas.toDataURL('image/jpeg', 0.88);

  return {
    dataUrl: outDataUrl,
    mimeType: outMime,
    width: targetW,
    height: targetH,
    sizeBytes: estimateBase64Bytes(outDataUrl),
  };
}

/**
 * Deterministic safe relative path inside the exported ZIP's assets/ folder.
 */
export function buildAssetZipPath(ref: MediaAssetRef): string {
  const safeId = ref.id.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  const ext = MIME_TO_EXT[ref.mimeType] || 'png';
  return `assets/media-${safeId}.${ext}`;
}

/**
 * Converts a stored base64 data URL into raw binary bytes for JSZip.
 */
export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return new Uint8Array(0);
  const header = dataUrl.slice(0, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);

  if (header.includes(';base64')) {
    try {
      const binaryStr = atob(payload);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i += 1) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      return bytes;
    } catch {
      return new Uint8Array(0);
    }
  }

  const decoded = decodeURIComponent(payload);
  return new TextEncoder().encode(decoded);
}

/**
 * Validates, optimizes/sanitizes, and persists an uploaded user image or GIF in IndexedDB.
 */
export async function saveMediaFile(
  file: File,
  options: SaveMediaOptions
): Promise<StoredMediaRecord> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Unsupported file type. Upload a PNG, JPG, WEBP, GIF, or SVG file.');
  }

  if (file.size > MAX_RAW_BYTES) {
    throw new Error('File exceeds the 8 MB limit. Please choose a smaller image or GIF.');
  }

  let dataUrl = '';
  let mimeType = file.type;
  let width = 0;
  let height = 0;
  let sizeBytes = file.size;

  if (file.type === 'image/gif') {
    if (file.size > MAX_GIF_BYTES) {
      throw new Error(
        'Animated GIF exceeds GitHub Camo’s 5 MB safe limit. Please trim or compress the GIF under 5 MB.'
      );
    }
    dataUrl = await readFileAsDataUrl(file);
    const dims = await probeImageDimensions(dataUrl);
    width = dims.width;
    height = dims.height;
  } else if (file.type === 'image/svg+xml') {
    const rawText = await file.text();
    const sanitized = sanitizeSvgMarkup(rawText);
    const bytes = new TextEncoder().encode(sanitized);
    sizeBytes = bytes.byteLength;
    dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`;
    const dims = await probeImageDimensions(dataUrl);
    width = dims.width;
    height = dims.height;
  } else {
    const maxEdge =
      options.purpose === 'avatar' || options.purpose === 'hero-banner'
        ? HERO_STATIC_EDGE
        : MAX_STATIC_EDGE;
    const optimized = await optimizeStaticRaster(file, maxEdge);
    dataUrl = optimized.dataUrl;
    mimeType = optimized.mimeType;
    width = optimized.width;
    height = optimized.height;
    sizeBytes = optimized.sizeBytes;
  }

  const gifInlineWarning =
    mimeType === 'image/gif' && sizeBytes > MAX_INLINE_GIF_BYTES
      ? `GIF is ${(sizeBytes / (1024 * 1024)).toFixed(1)} MB — when inlined in an SVG card, base64 (+33%) approaches GitHub Camo's 5 MB limit.`
      : undefined;

  const id = generateMediaId(options.purpose);
  const ext = MIME_TO_EXT[mimeType] || 'png';
  const ref: MediaAssetRef = {
    id,
    purpose: options.purpose,
    filename: `media-${id}.${ext}`,
    mimeType,
    sizeBytes,
    width: width || undefined,
    height: height || undefined,
    frameStyle:
      options.frameStyle ?? (options.purpose === 'avatar' ? 'circle' : 'rounded'),
    altText: options.altText?.trim() || file.name.replace(/\.[^.]+$/, ''),
  };

  const record: StoredMediaRecord = {
    ref,
    dataUrl,
    createdAt: Date.now(),
    persisted: false,
    ...(gifInlineWarning ? { storageWarning: gifInlineWarning } : {}),
  };

  memoryFallback.set(id, record);

  const db = await openVaultDB();
  if (db) {
    const writeResult = await new Promise<{ persisted: boolean; quota: boolean }>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve({ persisted: true, quota: false });
        tx.onerror = () => {
          const isQuota = tx.error?.name === 'QuotaExceededError';
          resolve({ persisted: false, quota: isQuota });
        };
        tx.onabort = () => {
          const isQuota = tx.error?.name === 'QuotaExceededError';
          resolve({ persisted: false, quota: isQuota });
        };
      } catch (err) {
        const isQuota = err instanceof DOMException && err.name === 'QuotaExceededError';
        resolve({ persisted: false, quota: isQuota });
      }
    });
    record.persisted = writeResult.persisted;
    if (!writeResult.persisted) {
      record.storageWarning = writeResult.quota
        ? 'Browser storage is full — this media is active for this session only. Delete unused uploads to persist across reloads.'
        : 'Private browsing restricted persistent storage — this media is active for this session only.';
    }
  } else {
    record.storageWarning =
      'IndexedDB is unavailable in this browser mode — this media is active for this session only.';
  }

  return record;
}

export async function getMediaRecord(id: string): Promise<StoredMediaRecord | null> {
  if (!id) return null;
  const cached = memoryFallback.get(id);
  if (cached) return cached;

  const db = await openVaultDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const result = (req.result as StoredMediaRecord | undefined) ?? null;
        if (result) memoryFallback.set(id, result);
        resolve(result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listMediaRecords(): Promise<StoredMediaRecord[]> {
  const db = await openVaultDB();
  if (!db) {
    return [...memoryFallback.values()].sort((a, b) => b.createdAt - a.createdAt);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as StoredMediaRecord[] | undefined) ?? [];
        for (const item of items) {
          memoryFallback.set(item.ref.id, item);
        }
        resolve(items.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () =>
        resolve([...memoryFallback.values()].sort((a, b) => b.createdAt - a.createdAt));
    } catch {
      resolve([...memoryFallback.values()].sort((a, b) => b.createdAt - a.createdAt));
    }
  });
}

export async function updateMediaRef(
  id: string,
  patch: Partial<Pick<MediaAssetRef, 'frameStyle' | 'altText' | 'purpose' | 'crop'>>
): Promise<StoredMediaRecord | null> {
  const existing = await getMediaRecord(id);
  if (!existing) return null;

  const updated: StoredMediaRecord = {
    ...existing,
    ref: {
      ...existing.ref,
      ...patch,
    },
  };

  memoryFallback.set(id, updated);

  const db = await openVaultDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(updated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  return updated;
}

export async function deleteMediaRecord(id: string): Promise<void> {
  memoryFallback.delete(id);
  const db = await openVaultDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearMediaVault(): Promise<void> {
  memoryFallback.clear();
  const db = await openVaultDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Loads all (or selected) stored media records into an ID-keyed map for synchronous layout compilation.
 */
export async function loadMediaMap(
  ids?: string[]
): Promise<Record<string, StoredMediaRecord>> {
  const map: Record<string, StoredMediaRecord> = {};
  if (ids && ids.length > 0) {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    const results = await Promise.all(uniqueIds.map((id) => getMediaRecord(id)));
    for (const rec of results) {
      if (rec) map[rec.ref.id] = rec;
    }
    return map;
  }

  const all = await listMediaRecords();
  for (const rec of all) {
    map[rec.ref.id] = rec;
  }
  return map;
}