import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  encodeShareableDesignSettings,
  decodeShareableDesignSettings,
  buildShareableStudioUrl,
} from '../src/lib/shareSettingsLink';
import { cloneTemplateDocument, STUDIO_TEMPLATES } from '../src/lib/studioTemplates';
import type { LayoutDocument } from '../src/lib/layoutTypes';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('T30: shareable design settings link round-trips style/layout and strips private CV/media fields', () => {
  const baseTpl = STUDIO_TEMPLATES[0];
  const doc: LayoutDocument = cloneTemplateDocument(baseTpl.id);
  doc.surfaceMode = 'light';
  doc.exportDualTheme = true;
  doc.palette = {
    ...doc.palette,
    primary: '#6366F1',
    accent: '#059669',
  };
  doc.typography = {
    ...doc.typography,
    fontId: 'geometric-display',
  };
  doc.cardChrome = 'liquid-glass';
  doc.animation = {
    ...doc.animation,
    enabled: true,
    borderEffect: 'none',
  };

  // Inject sensitive / local-only fields that must NEVER be encoded into the URL
  doc.heroMediaId = 'hero-secret-id';
  doc.avatarMediaId = 'avatar-secret-id';
  if (doc.rows[0]?.slots[0]) {
    doc.rows[0].slots[0] = {
      ...doc.rows[0].slots[0],
      customText: 'secret@private.com',
      mediaAssetId: 'media-secret-photo-123',
    };
  }

  const encoded = encodeShareableDesignSettings(doc, baseTpl.id);
  assert.ok(encoded.length > 20 && encoded.length < 12000, `Unexpected encoded length: ${encoded.length}`);
  assert.ok(!encoded.includes('secret@private.com'), 'Must not leak raw private email');
  assert.ok(!encoded.includes('media-secret-photo-123'), 'Must not leak mediaAssetId');
  assert.ok(!encoded.includes('hero-secret-id'), 'Must not leak heroMediaId');
  assert.ok(!encoded.includes('avatar-secret-id'), 'Must not leak avatarMediaId');

  const decodedJson = Buffer.from(
    encoded.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  ).toString('utf8');
  assert.ok(!decodedJson.includes('secret@private.com'), 'Decoded payload must omit customText');
  assert.ok(!decodedJson.includes('media-secret-photo-123'), 'Decoded payload must omit mediaAssetId');
  assert.ok(!decodedJson.includes('hero-secret-id'), 'Decoded payload must omit heroMediaId');
  assert.ok(!decodedJson.includes('avatar-secret-id'), 'Decoded payload must omit avatarMediaId');

  const decoded = decodeShareableDesignSettings(encoded);
  assert.ok(decoded, 'Expected valid decoded settings');
  assert.equal(decoded.templateId, baseTpl.id);
  assert.equal(decoded.document.surfaceMode, 'light');
  assert.equal(decoded.document.exportDualTheme, true);
  assert.equal(decoded.document.palette.primary.toLowerCase(), '#6366f1');
  assert.equal(decoded.document.palette.accent.toLowerCase(), '#059669');
  assert.equal(decoded.document.typography.fontId, 'geometric-display');
  assert.equal(decoded.document.cardChrome, 'liquid-glass');
  assert.equal(decoded.document.animation.enabled, true);
  assert.equal(decoded.document.rows.length, doc.rows.length);
  assert.equal(decoded.document.rows[0]?.slots[0]?.customText, undefined);
  assert.equal(decoded.document.rows[0]?.slots[0]?.mediaAssetId, undefined);
  assert.equal(decoded.document.heroMediaId, undefined);
  assert.equal(decoded.document.avatarMediaId, undefined);

  const url = buildShareableStudioUrl(doc, baseTpl.id);
  assert.ok(url.includes('?share=') || url.includes('&share='), `Expected share param in URL: ${url}`);
});

test('T30: decodeShareableDesignSettings rejects corrupt, unsupported, and oversized payloads', () => {
  assert.equal(decodeShareableDesignSettings(''), null);
  assert.equal(decodeShareableDesignSettings('not-valid-base64!!!'), null);
  assert.equal(decodeShareableDesignSettings('a'.repeat(12001)), null);

  const wrongVersion = Buffer.from(JSON.stringify({ v: 99, tid: STUDIO_TEMPLATES[0].id })).toString('base64url');
  assert.equal(decodeShareableDesignSettings(wrongVersion), null);
});

test('T32: LayoutCanvasPreview enforces mobile 390px single-column viewport mode', () => {
  const src = read('src/components/LayoutCanvasPreview.tsx');
  assert.ok(src.includes("previewViewport?: 'desktop' | 'mobile'"), 'Missing previewViewport prop');
  assert.ok(src.includes('data-preview-viewport'), 'Missing data-preview-viewport attribute');
  assert.ok(src.includes('max-w-[390px]'), 'Missing 390px phone container width');
  assert.ok(src.includes('grid-cols-1'), 'Missing single-column mobile layout');
});

test('Phase 4A UI wires Desktop/Phone toggles, Share Link, Favorites, Compare, and Visual Template Picker', () => {
  const preview = read('src/components/TemplatePreviewView.tsx');
  const customize = read('src/components/CustomizeStudioView.tsx');
  const gallery = read('src/components/TemplateGalleryView.tsx');
  const store = read('src/lib/studioStore.ts');
  const compareModal = read('src/components/TemplateCompareModal.tsx');
  const pickerModal = read('src/components/TemplatePickerModal.tsx');

  for (const [name, src] of [
    ['TemplatePreviewView', preview],
    ['CustomizeStudioView', customize],
  ] as const) {
    assert.ok(src.includes('previewViewport'), `${name} must wire previewViewport`);
    assert.ok(src.includes('Phone'), `${name} must render Phone toggle button`);
    assert.ok(src.includes('Desktop'), `${name} must render Desktop toggle button`);
  }

  assert.ok(customize.includes('Share Link'), 'CustomizeStudioView must expose Share Link button');
  assert.ok(customize.includes('data-share-notice'), 'CustomizeStudioView must render share notice');
  assert.ok(customize.includes('buildShareableStudioUrl'), 'CustomizeStudioView must build share links');
  assert.ok(customize.includes('TemplatePickerModal'), 'CustomizeStudioView must render TemplatePickerModal');
  assert.ok(customize.includes('Choose base template'), 'CustomizeStudioView must render visual picker trigger');

  assert.ok(store.includes('favoriteTemplateIds'), 'studioStore must persist favoriteTemplateIds');
  assert.ok(store.includes('toggleFavoriteTemplate'), 'studioStore must export toggleFavoriteTemplate');

  assert.ok(gallery.includes('Favorites'), 'TemplateGalleryView must filter Favorites');
  assert.ok(gallery.includes('Compare Side-by-Side'), 'TemplateGalleryView must open side-by-side compare');
  assert.ok(gallery.includes('TemplateCompareModal'), 'TemplateGalleryView must render TemplateCompareModal');

  assert.ok(compareModal.includes('role="dialog"'), 'TemplateCompareModal must use dialog role');
  assert.ok(compareModal.includes('Swap Left / Right'), 'TemplateCompareModal must support swap');
  assert.ok(pickerModal.includes('role="dialog"'), 'TemplatePickerModal must use dialog role');
  assert.ok(pickerModal.includes('Search base templates'), 'TemplatePickerModal must include search input');
});

test('Phase 4A modals portal to document.body at z-[120] above the sticky navbar', () => {
  for (const rel of [
    'src/components/TemplatePickerModal.tsx',
    'src/components/TemplateCompareModal.tsx',
    'src/components/BundleInspectorModal.tsx',
  ]) {
    const src = read(rel);
    assert.ok(src.includes('createPortal'), `${rel} must use createPortal`);
    assert.ok(src.includes('document.body'), `${rel} must portal to document.body`);
    assert.ok(src.includes('z-[120]'), `${rel} must render at z-[120] above the navbar`);
  }
});
