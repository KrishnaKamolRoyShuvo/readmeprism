import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_TEMPLATES,
  TEMPLATE_CATEGORY_META,
  filterStudioTemplates,
  getStudioTemplateById,
} from '../src/lib/studioTemplates';
import { buildBentoBlocks } from '../src/components/bento/bentoLayout';
import {
  buildSkillBadgeUrl,
  categorizeSkillsForBlueprint,
} from '../src/lib/skillBadges';

test('STUDIO_TEMPLATES contains 39 unique designs across all 9 categories', () => {
  assert.equal(STUDIO_TEMPLATES.length, 39);
  assert.equal(TEMPLATE_CATEGORY_META.length, 9);

  const ids = new Set(STUDIO_TEMPLATES.map((t) => t.id));
  const names = new Set(STUDIO_TEMPLATES.map((t) => t.name));
  assert.equal(ids.size, 39, 'Expected 39 unique template IDs');
  assert.equal(names.size, 39, 'Expected 39 unique template names');

  for (const cat of TEMPLATE_CATEGORY_META) {
    const count = STUDIO_TEMPLATES.filter((t) => t.category === cat.id).length;
    assert.ok(count >= 2, `Category "${cat.id}" expected at least 2 templates, got ${count}`);
  }

  for (const legacyId of [
    'terminal-ascii-wordmark',
    'cyber-neon-skyline',
    'cyber-oscilloscope-ops',
    'data-isometric-skyline',
    'data-constellation-lab',
    'data-metro-telemetry',
    'data-snake-velocity',
    'minimal-cinema-gold',
    'minimal-alpine-topo',
    'minimal-art-deco',
    'role-ai-constellation',
    'role-devops-htop',
    'role-design-streaming',
    'role-quant-systems',
    'artifact-boarding-flight',
    'artifact-blueprint-cad',
  ]) {
    const resolved = getStudioTemplateById(legacyId);
    assert.ok(ids.has(resolved.id), `Legacy alias "${legacyId}" resolved to missing "${resolved.id}"`);
  }

  assert.ok(ids.has('creator-midnight-signature'), 'Missing creator-midnight-signature');
  for (const requiredName of [
    'Creator Midnight Signature',
    'Liquid Glass Spatial',
    'Solar Horizon Daylight',
    'Win95 Command Prompt',
    'Nordic Tmux Workspace',
    'Crimson Mecha Core',
  ]) {
    assert.ok(names.has(requiredName), `Missing flagship template "${requiredName}"`);
  }

  const visualSignatures = new Set(
    STUDIO_TEMPLATES.map((t) => {
      const doc = t.document;
      const heroVariant =
        doc.rows.flatMap((r) => r.slots).find((s) => s.type === 'hero')?.variant || 'default';
      const layoutSig = doc.rows
        .map((r) => `${r.layout}:${r.slots.map((s) => `${s.type}@${s.variant}`).join('+')}`)
        .join('>');
      return `${doc.surfaceMode}|${doc.cardChrome}|${doc.animation.borderEffect}|${doc.typography.fontId}|${heroVariant}|${layoutSig}`;
    })
  );
  assert.equal(
    visualSignatures.size,
    39,
    `Expected 39 unique visual/layout signatures, got ${visualSignatures.size}`
  );
});

test('buildBentoBlocks preserves all templates in order without empty blocks or gaps', () => {
  for (const count of [1, 2, 3, 4, 5, 6, 10, 15, 39]) {
    const slice = STUDIO_TEMPLATES.slice(0, count);
    const blocks = buildBentoBlocks(slice);
    const flattened = blocks.flatMap((b) => b.items.map((item) => item.template.id));

    assert.equal(flattened.length, count, `Count ${count} mismatch`);
    assert.deepEqual(
      flattened,
      slice.map((t) => t.id),
      `Order mismatch for count ${count}`
    );
    assert.ok(blocks.every((b) => b.items.length > 0), 'Empty bento block found');
  }

  const defaultBlocks = buildBentoBlocks(STUDIO_TEMPLATES.slice(0, 15));
  assert.deepEqual(
    defaultBlocks.map((b) => b.items.length),
    [6, 4, 5]
  );
});

test('categorizeSkillsForBlueprint and buildSkillBadgeUrl group real skills accurately', () => {
  assert.deepEqual(categorizeSkillsForBlueprint([], '#6366F1'), []);

  const groups = categorizeSkillsForBlueprint(
    ['TypeScript', 'PostgreSQL', 'Docker', 'PyTorch', 'CustomDSL'],
    '#6366F1'
  );
  const byCategory = new Map(groups.map((g) => [g.category, g.skills]));

  assert.equal(byCategory.get('Frontend')?.[0]?.label, 'TypeScript');
  assert.equal(byCategory.get('Database')?.[0]?.label, 'PostgreSQL');
  assert.equal(byCategory.get('DevOps & Tooling')?.[0]?.label, 'Docker');
  assert.equal(byCategory.get('AI & Data')?.[0]?.label, 'PyTorch');
  assert.equal(byCategory.get('Tools & Ecosystem')?.[0]?.label, 'CustomDSL');

  const tsSpec = byCategory.get('Frontend')![0];
  for (const mode of [
    'brand-colored',
    'monochrome-dark',
    'monochrome-light',
    'accent-uniform',
  ] as const) {
    const url = buildSkillBadgeUrl(tsSpec, 'for-the-badge', mode, {
      canvasBg: '#0D1117',
      cardBg: '#161B22',
      border: '#30363D',
      text: '#E6EDF3',
      muted: '#8B949E',
      primary: '#10B981',
      accent: '#38BDF8',
      badgeLabelBg: '#1F2328',
    });
    assert.ok(url.startsWith('https://img.shields.io/badge/'));
  }
});

test('filterStudioTemplates filters accurately by density, animationLevel, category, and query', () => {
  const compact = filterStudioTemplates({ density: 'compact' });
  const balanced = filterStudioTemplates({ density: 'balanced' });
  const portfolio = filterStudioTemplates({ density: 'portfolio' });

  assert.equal(compact.length + balanced.length + portfolio.length, 39);
  assert.ok(compact.every((t) => t.density === 'compact'));
  assert.ok(balanced.every((t) => t.density === 'balanced'));
  assert.ok(portfolio.every((t) => t.density === 'portfolio'));

  const allDensity = filterStudioTemplates({ density: 'all' });
  assert.equal(allDensity.length, 39);

  const vividBento = filterStudioTemplates({ category: 'bento', animationLevel: 'vivid' });
  assert.ok(vividBento.length > 0);
  assert.ok(vividBento.every((t) => t.category === 'bento' && t.animationLevel === 'vivid'));

  const radarHits = filterStudioTemplates({ query: 'radar' });
  assert.ok(radarHits.length > 0);
});
