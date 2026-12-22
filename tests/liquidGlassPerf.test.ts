import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STUDIO_TEMPLATES } from '../src/lib/studioTemplates';
import { buildCuratedStarterDeck } from '../src/components/TemplateCoverflowCarousel';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('global.css defines Apple Liquid Glass optical tokens, refraction utilities, switcher, and reduced-motion guards', () => {
  const css = read('src/styles/global.css');
  for (const token of [
    '--c-glass:',
    '--glass-reflex-light:',
    '--glass-reflex-dark:',
    '.liquid-glass-refract',
    '.rp-glass-switcher',
    '.rp-ambient-mesh',
    '.rp-gallery-card-cv',
  ]) {
    assert.ok(css.includes(token), `Expected global.css to define ${token}`);
  }
  const rmIndex = css.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(rmIndex >= 0, 'Expected prefers-reduced-motion block');
  assert.ok(
    css.slice(rmIndex).includes('.rp-glass-switcher__thumb'),
    'Expected reduced-motion rule to disable switcher thumb animation'
  );
});

test('Layout.astro mounts shared refraction filters, defers studio fonts, and removes pointermove reflow', () => {
  const layout = read('src/layouts/Layout.astro');
  assert.ok(layout.includes('id="rp-liquid-glass"'), 'Missing #rp-liquid-glass SVG filter');
  assert.ok(layout.includes('id="rp-liquid-pill"'), 'Missing #rp-liquid-pill SVG filter');
  assert.ok(!layout.includes('getBoundingClientRect'), 'Layout.astro must not run pointermove getBoundingClientRect');

  const routeMatch = layout.match(/const isStudioRoute\s*=([\s\S]*?);/);
  assert.ok(routeMatch, 'Missing isStudioRoute declaration');
  const routeExpr = routeMatch[1];
  assert.ok(routeExpr.includes("'/preview'") && routeExpr.includes("'/customize'"));
  assert.ok(!routeExpr.includes("'/'"), 'Home route must not eagerly load all 18 studio fonts');
  assert.ok(!routeExpr.includes("'/templates'"), 'Templates route must not eagerly load all 18 studio fonts');
});

test('InteractiveBackground is static CSS with zero canvas or requestAnimationFrame', () => {
  const bg = read('src/components/InteractiveBackground.tsx');
  const codeOnly = bg.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  assert.ok(!codeOnly.includes('<canvas'), 'InteractiveBackground must not render a <canvas>');
  assert.ok(!codeOnly.includes('requestAnimationFrame'), 'InteractiveBackground must not run requestAnimationFrame');
  assert.ok(codeOnly.includes('rp-ambient-mesh'), 'InteractiveBackground must use .rp-ambient-mesh');
});

test('CustomCursor lazy-loads DotLottie and defaults to opt-in', () => {
  const cursor = read('src/components/CustomCursor.tsx');
  assert.ok(cursor.includes("lazy("), 'CustomCursor must lazy-load DotLottie');
  assert.ok(
    cursor.includes("import('@lottiefiles/dotlottie-react')"),
    'CustomCursor must dynamically import @lottiefiles/dotlottie-react'
  );
  assert.ok(
    cursor.includes("getItem(CURSOR_PREF_KEY) === 'on'"),
    'CustomCursor must default to opt-in (=== "on")'
  );
});

test('buildCuratedStarterDeck preserves all 39 templates with diverse lead categories and light themes', () => {
  const deck = buildCuratedStarterDeck(STUDIO_TEMPLATES);
  assert.equal(deck.length, 39);
  assert.equal(new Set(deck.map((t) => t.id)).size, 39);

  const firstSixCategories = new Set(deck.slice(0, 6).map((t) => t.category));
  assert.ok(
    firstSixCategories.size >= 5,
    `Expected >= 5 distinct categories in first 6 cards, got ${firstSixCategories.size}`
  );

  const hasLightInFirstFour = deck.slice(0, 4).some((t) => t.document.surfaceMode === 'light');
  assert.ok(hasLightInFirstFour, 'Expected at least 1 light-mode template in the first 4 carousel cards');
});
