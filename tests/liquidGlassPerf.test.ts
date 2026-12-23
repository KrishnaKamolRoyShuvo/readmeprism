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
    'blur(4px)',
    'blur(3.5px)',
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
  assert.ok(
    layout.includes('<InteractiveBackground base={base} client:idle />'),
    'Layout.astro must hydrate InteractiveBackground with client:idle'
  );
});

test('InteractiveBackground lazily swaps Night Antigravity and Day Vanta Clouds safely', () => {
  const bg = read('src/components/InteractiveBackground.tsx');
  assert.ok(bg.includes("import('./background/Antigravity')"), 'Must lazy-load Antigravity');
  assert.ok(bg.includes("import('./background/VantaClouds')"), 'Must lazy-load VantaClouds');
  assert.ok(bg.includes('prefers-reduced-motion: reduce'), 'Must honor reduced motion');
  assert.ok(bg.includes('MutationObserver'), 'Must observe dark theme toggles');
  assert.ok(bg.includes('isDark ?'), 'Must render strictly one WebGL layer at a time');
  assert.ok(bg.includes('rp-ambient-mesh'), 'Must keep static .rp-ambient-mesh base layer');
  assert.ok(bg.includes('count={1600}'), 'Night Antigravity must render 1600 base particles');
  assert.ok(bg.includes('edgeCount={1000}'), 'Night Antigravity must add 1000 perimeter edge particles');
  assert.ok(bg.includes('ambient={0.22}'), 'Night Antigravity must set ambient={0.22}');
  assert.ok(bg.includes('opacity={0.88}'), 'Night Antigravity must set vibrant opacity={0.88}');
  for (const hex of ['#2979FF', '#00E5A3', '#FFD600', '#FF3D5A', '#9D4EDD']) {
    assert.ok(bg.includes(hex), `Night Antigravity palette must include ${hex}`);
  }

  const antigravity = read('src/components/background/Antigravity.jsx');
  assert.ok(antigravity.includes('edgeCount = 0'), 'Antigravity must accept edgeCount prop');
  assert.ok(antigravity.includes('if (r < 0.46) continue;'), 'Antigravity must exclude center ellipse from edgeCount particles');
  assert.ok(antigravity.includes('prefers-reduced-motion: reduce'), 'Antigravity must honor reduced motion');
  assert.ok(antigravity.includes('visibilitychange'), 'Antigravity must pause when tab is hidden');
  assert.ok(antigravity.includes('WEBGL_lose_context'), 'Antigravity must release WebGL context on unmount');

  const vanta = read('src/components/background/VantaClouds.tsx');
  assert.ok(vanta.includes('three.js/r134/three.min.js'), 'VantaClouds must load Three.js r134 on demand');
  assert.ok(vanta.includes('vanta.clouds.min.js'), 'VantaClouds must load vanta.clouds.min.js on demand');
  assert.ok(vanta.includes('skyColor: 0x473dde'), 'VantaClouds must set skyColor: 0x473dde');
  assert.ok(!vanta.includes('cloudShadowColor'), 'VantaClouds must keep Vanta default clouds without cloudShadowColor override');
  assert.ok(vanta.includes('bg-white/38'), 'VantaClouds must use clean 38% daylight veil');
  assert.ok(vanta.includes('iMouse.y'), 'VantaClouds must drive scroll-blended camera pitch via iMouse.y');
  assert.ok(vanta.includes('destroy?.()'), 'VantaClouds must destroy effect on unmount');

  const navbar = read('src/components/Navbar.tsx');
  assert.ok(navbar.includes('text-[#1F2328]/85'), 'Navbar must use dark Day Mode link contrast over bright sky');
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

test('BentoTemplateCard lazy-loads full adaptive-height previews and places 4-col header above preview', () => {
  const card = read('src/components/bento/BentoTemplateCard.tsx');
  assert.ok(card.includes('useState(false)'), 'inView must start false for lightweight SSR HTML');
  assert.ok(card.includes('IntersectionObserver'), 'Must lazy-mount previews with IntersectionObserver');
  assert.ok(
    card.includes('isActive && template.document.animation.enabled'),
    'Idle Bento cards must disable SVG animations until hovered or focused'
  );
  assert.ok(!card.includes('rows.slice('), 'BentoTemplateCard must not slice template.document.rows');

  const layout3Start = card.indexOf('/* --- Layout 3: Visual Top Tile');
  assert.ok(layout3Start >= 0, 'Expected Layout 3 Visual Top Tile block');
  const layout3 = card.slice(layout3Start);
  const badgeIdx = layout3.indexOf('<BentoIconBadge');
  const titleIdx = layout3.indexOf('<h3', badgeIdx);
  const taglineIdx = layout3.indexOf('{template.tagline}', titleIdx);
  const previewIdx = layout3.indexOf('{renderPreview()}', taglineIdx);
  assert.ok(badgeIdx >= 0 && titleIdx > badgeIdx && taglineIdx > titleIdx && previewIdx > taglineIdx,
    'Layout 3 must render icon badge, title, and tagline above the preview stage');
});
