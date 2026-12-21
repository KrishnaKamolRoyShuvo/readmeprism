import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function collectUiFiles(dir: string, out: string[] = []): string[] {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) return out;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectUiFiles(rel, out);
    } else if (/\.(astro|tsx|ts|css)$/.test(entry.name)) {
      if (entry.name === 'Logo.tsx' || entry.name === 'CustomCursor.tsx') continue;
      out.push(rel);
    }
  }
  return out;
}

test('global.css defines unified brand indigo and mint tokens for light and dark modes', () => {
  const css = read('src/styles/global.css');
  const rootBlock = css.slice(css.indexOf(':root {'), css.indexOf('html.dark {'));
  const darkBlock = css.slice(css.indexOf('html.dark {'), css.indexOf('}', css.indexOf('html.dark {')) + 1);

  assert.match(rootBlock, /--rp-accent:\s*#6366F1;/i);
  assert.match(rootBlock, /--rp-accent-hover:\s*#4F46E5;/i);
  assert.match(rootBlock, /--rp-secondary:\s*#059669;/i);

  assert.match(darkBlock, /--rp-accent:\s*#818CF8;/i);
  assert.match(darkBlock, /--rp-accent-hover:\s*#6366F1;/i);
  assert.match(darkBlock, /--rp-secondary:\s*#00D492;/i);
});

test('website UI files contain zero deprecated brand hex codes', () => {
  const banned = ['#776BBD', '#5B4FA3', '#C4B5FD', '#7FD3FF', '#A5B4FC'];
  const uiFiles = [
    ...collectUiFiles('src/pages'),
    ...collectUiFiles('src/layouts'),
    ...collectUiFiles('src/components'),
    'src/styles/global.css',
  ];

  const violations: string[] = [];
  for (const rel of uiFiles) {
    const content = read(rel).toUpperCase();
    for (const hex of banned) {
      if (content.includes(hex)) {
        violations.push(`${rel} contains deprecated ${hex}`);
      }
    }
  }

  assert.deepEqual(violations, [], `Found deprecated brand colors:\n${violations.join('\n')}`);
});

test('primary H1 highlights and hero pills use the unified brand pair across all core pages', () => {
  const h1Pages = [
    'src/components/LandingStudioHub.tsx',
    'src/pages/cv-to-github-readme.astro',
    'src/pages/screenshot-to-github-readme.astro',
    'src/pages/guide.astro',
  ];
  for (const rel of h1Pages) {
    const src = read(rel);
    assert.ok(
      src.includes('text-[#6366F1] dark:text-[#818CF8]'),
      `${rel} must highlight its H1 with text-[#6366F1] dark:text-[#818CF8]`
    );
  }

  const pillPages = [...h1Pages, 'src/components/TemplateGalleryView.tsx'];
  for (const rel of pillPages) {
    const src = read(rel);
    assert.ok(
      src.includes('liquid-glass-pill') && src.includes('text-[#059669] dark:text-[#00D492]'),
      `${rel} must style its hero pill with liquid-glass-pill and text-[#059669] dark:text-[#00D492]`
    );
  }
});
