import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { STUDIO_TEMPLATES, cloneTemplateDocument } from '../src/lib/studioTemplates';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { resolveStudioProfile, createEmptyStudioState } from '../src/lib/studioStore';
import {
  inspectCompiledBundle,
  validateBundleIntegrity,
} from '../src/lib/bundleInspector';
import { createReadmeZip } from '../src/lib/zipExport';

test('All 54 STUDIO_TEMPLATES compile cleanly and pass SVG, asset-link, watermark, and Camo integrity checks', () => {
  assert.equal(STUDIO_TEMPLATES.length, 54, 'Expected 54 flagship templates');
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);

  for (const tpl of STUDIO_TEMPLATES) {
    const bundle = compileLayoutDocument(sampleProfile, tpl.document);
    const report = validateBundleIntegrity(bundle, Boolean(tpl.document.exportDualTheme));

    assert.equal(
      report.ok,
      true,
      `Template "${tpl.id}" failed bundle validation: ${report.errors.join(' | ')}`
    );
    assert.ok(
      report.checkedSvgCount >= 1,
      `Template "${tpl.id}" expected at least 1 compiled SVG asset`
    );
  }
});

test('Dual-Theme <picture> export generates paired -dark.svg / -light.svg assets and valid #gh-dark/light-mode-only markup', () => {
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);
  const doc = cloneTemplateDocument('creator-midnight-signature');
  doc.exportDualTheme = true;

  const bundle = compileLayoutDocument(sampleProfile, doc);
  const report = validateBundleIntegrity(bundle, true);

  assert.equal(report.ok, true, `Dual-theme validation errors: ${report.errors.join(' | ')}`);
  assert.equal(report.hasDualThemePicture, true);
  assert.ok(Object.keys(bundle.assets).some((k) => k.endsWith('-dark.svg')));
  assert.ok(Object.keys(bundle.assets).some((k) => k.endsWith('-light.svg')));
});

test('createReadmeZip packages README.md, HOW-TO-UPLOAD.md, config, and all SVGs into a valid JSZip archive', async () => {
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);
  const doc = cloneTemplateDocument('creator-midnight-signature');
  const bundle = compileLayoutDocument(sampleProfile, doc);
  const studio = createEmptyStudioState();
  studio.activeDocument = doc;

  const { zip, zipFilename, assetPaths } = await createReadmeZip(
    bundle,
    'octocat',
    'Octo Cat',
    studio,
    { skipFontVectorization: true }
  );

  assert.equal(zipFilename, 'octocat-github-readme.zip');
  assert.ok(assetPaths.length > 0);

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const loaded = await JSZip.loadAsync(buf);

  assert.ok(loaded.file('README.md'));
  assert.ok(loaded.file('HOW-TO-UPLOAD.md'));
  assert.ok(loaded.file('readmeprism-config.json'));

  const readmeText = await loaded.file('README.md')!.async('string');
  assert.equal(readmeText, bundle.readmeMarkdown);

  for (const assetPath of assetPaths) {
    const entry = loaded.file(assetPath);
    assert.ok(entry, `Missing asset in ZIP: ${assetPath}`);
    const svgText = await entry.async('string');
    assert.ok(svgText.trim().startsWith('<svg'), `Invalid SVG content for ${assetPath}`);
  }
});

test('inspectCompiledBundle reports accurate file entries, SVG count, and Camo safety summary', () => {
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);
  const doc = cloneTemplateDocument('bento-liquid-glass');
  const bundle = compileLayoutDocument(sampleProfile, doc);
  const inspection = inspectCompiledBundle(bundle, {}, true);

  assert.equal(inspection.svgCount, Object.keys(bundle.assets).length);
  assert.equal(inspection.overallCamo, 'safe');
  assert.ok(inspection.totalBytes > 1000);
  assert.equal(inspection.files[0].path, 'README.md');
  assert.equal(inspection.files[inspection.files.length - 1].path, 'HOW-TO-UPLOAD.md');

  const withRefresh = inspectCompiledBundle(bundle, {}, true, {
    enabled: true,
    schedule: 'daily',
    commitBranch: 'main',
  });
  assert.equal(withRefresh.hasAutoRefresh, true);
  assert.ok(withRefresh.files.some((f) => f.kind === 'workflow'));
  assert.ok(withRefresh.files.some((f) => f.kind === 'script'));
});
