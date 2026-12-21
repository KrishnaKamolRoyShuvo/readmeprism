import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_TEMPLATES, getStudioTemplateById } from '../src/lib/studioTemplates';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { KRISHNA_SHOWCASE_PROFILE } from '../src/lib/types';
import { buildCardChrome } from '../src/lib/widgets/cardChromes';
import { buildSvgEffectsBundle } from '../src/lib/widgets/svgEffects';
import { renderWidget } from '../src/lib/widgets/index';

test('Wave 3B: arcade-bezel removes bottom LEDs and win95-bevel has min/max/close buttons', () => {
  const palette = STUDIO_TEMPLATES[0].document.palette;
  const arcade = buildCardChrome({
    uid: 'arc',
    chrome: 'arcade-bezel',
    width: 850,
    height: 220,
    radius: 14,
    palette,
  });
  assert.ok(!arcade.overLayer.includes('#FF5F56'), 'arcade-bezel must not render red bottom LED');
  assert.ok(!arcade.overLayer.includes('#27C93F'), 'arcade-bezel must not render green bottom LED');

  const win95 = buildCardChrome({
    uid: 'w95',
    chrome: 'win95-bevel',
    width: 850,
    height: 220,
    radius: 0,
    palette,
    title: 'STATUS.INI',
  });
  assert.ok(win95.overLayer.includes('STATUS.INI'));
  // Minimize (_), Maximize (□), and Close (×) buttons = 3 distinct button rects at width-60, width-42, width-24
  assert.ok(win95.overLayer.includes(`x="${850 - 60}"`), 'Win95 minimize button missing');
  assert.ok(win95.overLayer.includes(`x="${850 - 42}"`), 'Win95 maximize button missing');
  assert.ok(win95.overLayer.includes(`x="${850 - 24}"`), 'Win95 close button missing');

  const winTpl = getStudioTemplateById('terminal-win95-command');
  const winBundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, winTpl.document);
  const winSvg = Object.values(winBundle.assets).join('\n');
  assert.ok(!winSvg.includes('#FF5F56') && !winSvg.includes('#FFBD2E'), 'Win95 hero must not show macOS dots');
});

test('Wave 3B: macOS Sequoia assigns unique per-section titles instead of repeating readme.tsx', () => {
  const macTpl = getStudioTemplateById('terminal-macos-sequoia');
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, macTpl.document);
  const combined = Object.values(bundle.assets).join('\n');
  assert.ok(!combined.includes('readme.tsx'), 'macOS Sequoia must not repeat readme.tsx');
  assert.ok(combined.includes('profile.sh'), 'Expected profile.sh on macOS hero');
});

test('Wave 3B: electric-arc uses 4 animated feTurbulence layers, color-dodge blend, and displacement map', () => {
  const palette = STUDIO_TEMPLATES[0].document.palette;
  const fx = buildSvgEffectsBundle({
    uid: 'ea',
    width: 850,
    height: 220,
    radius: 16,
    palette,
    surfaceMode: 'dark',
    animation: {
      enabled: true,
      speed: 'normal',
      borderEffect: 'electric-arc',
      textEffect: 'none',
      backgroundEffect: 'none',
      borderWidth: 2,
    },
  });
  const turbCount = (fx.defsBlock.match(/<feTurbulence\b/g) || []).length;
  assert.equal(turbCount, 4, `Expected 4 feTurbulence nodes, got ${turbCount}`);
  assert.ok(fx.defsBlock.includes('mode="color-dodge"'), 'Expected color-dodge blend');
  assert.ok(fx.defsBlock.includes('<feDisplacementMap'), 'Expected feDisplacementMap');
});

test('Wave 3B: orbit-bubbles renders logos without TypeScri.../JavaScri... truncation', () => {
  const baseDoc = STUDIO_TEMPLATES[0].document;
  const out = renderWidget({
    profile: KRISHNA_SHOWCASE_PROFILE,
    doc: baseDoc,
    widget: { id: 'ob-test', type: 'top-langs', variant: 'orbit-bubbles', showHeading: true },
    slotSize: 'half50',
    width: 425,
    surfaceMode: 'dark',
    palette: baseDoc.palette,
    mediaMap: {},
    uid: 'obt',
  });
  assert.equal(out.kind, 'svg');
  assert.ok(out.svg && out.svg.includes('<svg '), 'Expected nested SVG brand icon markup');
  assert.ok(!out.svg.includes('TypeScri...'), 'Must not truncate TypeScript');
  assert.ok(!out.svg.includes('JavaScri...'), 'Must not truncate JavaScript');
});

test('Wave 3B: pet-garden, rpg-boss-battle, and ai-prompt-console compile cleanly', () => {
  const cases = [
    { tplId: 'creative-code-pet', expectedText: 'Pet Commit Garden' },
    { tplId: 'role-indie-rpg', expectedText: 'BOSS HP' },
    { tplId: 'cyber-ai-prompt', expectedText: 'ARTIFACT' },
  ];
  for (const c of cases) {
    const tpl = getStudioTemplateById(c.tplId);
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, tpl.document);
    const combined = Object.values(bundle.assets).join('\n');
    assert.ok(combined.includes(c.expectedText), `Expected "${c.expectedText}" in ${c.tplId}`);
  }
});

test('Wave 3B: all 39 templates emit XML-safe SVGs without HTML-only named entities', () => {
  const invalidEntities = /&(?:ldquo|rdquo|lsquo|rsquo|nbsp|mdash|ndash);/g;
  assert.equal(STUDIO_TEMPLATES.length, 39, `Expected 39 templates, got ${STUDIO_TEMPLATES.length}`);
  for (const tpl of STUDIO_TEMPLATES) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, tpl.document);
    for (const [assetPath, svg] of Object.entries(bundle.assets)) {
      const matches = svg.match(invalidEntities);
      assert.equal(
        matches,
        null,
        `Template "${tpl.id}" asset "${assetPath}" contains invalid XML entities: ${matches?.join(', ')}`
      );
    }
  }
});
