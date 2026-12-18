import test from 'node:test';
import assert from 'node:assert/strict';
import { mapVisionPayloadToLayoutDocument } from '../src/lib/screenshotLayoutCloner';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { validateBundleIntegrity } from '../src/lib/bundleInspector';
import { createEmptyStudioState, resolveStudioProfile } from '../src/lib/studioStore';
import { contrastRatio } from '../src/lib/colorContrast';

test('mapVisionPayloadToLayoutDocument maps dark and light Vision payloads into valid compiled bundles', () => {
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);

  const darkDoc = mapVisionPayloadToLayoutDocument({
    name: 'Cyber Dark Clone',
    surfaceMode: 'dark',
    layoutKind: 'terminal-minimal',
    sectionOrder: ['header', 'socials', 'stats', 'projects'],
    palette: {
      canvasBg: '#090D16',
      cardBg: '#111827',
      primary: '#38BDF8',
      accent: '#2DD4BF',
      text: '#1E293B', // Intentionally low contrast to verify WCAG correction
    },
  });

  assert.equal(darkDoc.surfaceMode, 'dark');
  assert.equal(darkDoc.cardChrome, 'macos-terminal');
  assert.ok(contrastRatio(darkDoc.palette.text, darkDoc.palette.cardBg) >= 4.5);

  const darkReport = validateBundleIntegrity(compileLayoutDocument(sampleProfile, darkDoc), false);
  assert.equal(darkReport.ok, true, `Dark clone failed: ${darkReport.errors.join(' | ')}`);

  const lightDoc = mapVisionPayloadToLayoutDocument({
    name: 'Editorial Light Clone',
    surfaceMode: 'light',
    alignment: 'center',
    rows: [
      { layout: 'full', slots: [{ type: 'hero', variant: 'minimal-editorial' }] },
      { layout: '50-50', slots: [{ type: 'stats' }, { type: 'streak' }] },
      { layout: 'full', slots: [{ type: 'projects' }] },
    ],
    palette: {
      canvasBg: '#FFFFFF',
      cardBg: '#F6F8FA',
      primary: '#4F46E5',
      accent: '#059669',
    },
  });

  assert.equal(lightDoc.surfaceMode, 'light');
  assert.equal(lightDoc.alignment, 'center');
  assert.equal(lightDoc.rows[1].layout, '50-50');
  const lightReport = validateBundleIntegrity(
    compileLayoutDocument(sampleProfile, lightDoc),
    false
  );
  assert.equal(lightReport.ok, true, `Light clone failed: ${lightReport.errors.join(' | ')}`);
});

test('mapVisionPayloadToLayoutDocument sanitizes malicious palette hexes, unknown widgets, and null payloads', () => {
  const dirtyDoc = mapVisionPayloadToLayoutDocument({
    surfaceMode: 'dark',
    cardChrome: 'not-a-real-chrome',
    rows: [
      { layout: 'full', slots: [{ type: 'script-injection' }] },
      { layout: 'full', slots: [{ type: 'hero' }] },
    ],
    palette: {
      canvasBg: '#000" onload="alert(1)',
      primary: 'javascript:evil()',
      accent: '#0f8',
    },
  });

  assert.equal(dirtyDoc.palette.canvasBg, '#0D1117');
  assert.equal(dirtyDoc.palette.primary, '#6366F1');
  assert.equal(dirtyDoc.palette.accent, '#00FF88');
  assert.equal(dirtyDoc.rows.length, 1);
  assert.equal(dirtyDoc.rows[0].slots[0].type, 'hero');

  const fallbackDoc = mapVisionPayloadToLayoutDocument(null);
  assert.ok(fallbackDoc.rows.length >= 1);
});
