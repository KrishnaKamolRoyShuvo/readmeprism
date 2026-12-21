import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('global.css defines all 7 semantic 8px spacing tokens and layout primitives', () => {
  const css = read('src/styles/global.css');
  const tokens = [
    '--rp-space-section',
    '--rp-space-workspace',
    '--rp-space-grid',
    '--rp-space-card',
    '--rp-space-panel',
    '--rp-space-bar-x',
    '--rp-space-bar-y',
  ];
  for (const token of tokens) {
    assert.ok(css.includes(token), `Missing spacing token ${token} in global.css`);
  }

  const classes = [
    '.rp-page-stack',
    '.rp-workspace-stack',
    '.rp-panel-pad',
    '.rp-card-pad',
    '.rp-bar-pad',
    '.rp-grid-gap',
    '.rp-pill-wrap',
  ];
  for (const cls of classes) {
    assert.ok(css.includes(cls), `Missing spacing primitive ${cls} in global.css`);
  }
});

test('all 7 routes use unified rp-page-stack or rp-workspace-stack containers', () => {
  const contentPages = [
    'src/pages/index.astro',
    'src/components/LandingStudioHub.tsx',
    'src/pages/cv-to-github-readme.astro',
    'src/pages/screenshot-to-github-readme.astro',
    'src/pages/guide.astro',
  ];
  for (const file of contentPages) {
    const src = read(file);
    assert.ok(src.includes('rp-page-stack'), `${file} must use rp-page-stack`);
  }

  const workspaceViews = [
    'src/components/TemplateGalleryView.tsx',
    'src/components/TemplatePreviewView.tsx',
    'src/components/CustomizeStudioView.tsx',
  ];
  for (const file of workspaceViews) {
    const src = read(file);
    assert.ok(src.includes('rp-workspace-stack'), `${file} must use rp-workspace-stack`);
  }
});
