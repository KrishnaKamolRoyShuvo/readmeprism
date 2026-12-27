import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCVText } from '../src/lib/cvParser';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { cloneTemplateDocument, STUDIO_TEMPLATES } from '../src/lib/studioTemplates';
import { sanitizeProfilePatch } from '../src/lib/studioStore';
import { renderWidget } from '../src/lib/widgets';
import {
  SLOT_PIXEL_WIDTHS,
  WIDGET_CATALOG,
  type LayoutDocument,
  type SlotSizeKey,
  type WidgetType,
} from '../src/lib/layoutTypes';
import { KRISHNA_SHOWCASE_PROFILE, type ProfileData } from '../src/lib/types';
import { TEST_FIXTURE_PROFILES } from './fixtures/profiles';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const PHASE_4B_WIDGETS: Array<{ type: WidgetType; variants: string[] }> = [
  { type: 'publications', variants: ['academic-cards', 'compact-list'] },
  { type: 'open-source', variants: ['pr-ledger', 'repo-summary'] },
  { type: 'certifications', variants: ['credential-grid', 'minimal-list'] },
  { type: 'services', variants: ['hire-me-card', 'freelance-strip'] },
];

const ALL_SLOT_SIZES: SlotSizeKey[] = ['full', 'wide60', 'half50', 'narrow40'];

function buildDocWithWidgets(rows: LayoutDocument['rows']): LayoutDocument {
  const base = cloneTemplateDocument(STUDIO_TEMPLATES[0].id);
  return {
    ...base,
    rows,
  };
}

test('T35 & T38: parseCVText extracts publications, awards, and certifications with DOI/URLs', () => {
  const resume = `
    Samira Rahman
    London, UK
    samira@example.com

    Publications
    - Tail Latency Under Bursty HTTP/3 Traffic | ACM SIGCOMM Workshop | 2024 | https://doi.org/10.1145/1234567.8901234

    Awards
    - Cloud Native Contributor Spotlight - CNCF 2025

    Certifications
    - Certified Kubernetes Application Developer | CNCF | 2025 | https://training.linuxfoundation.org/ckad
  `;

  const parsed = parseCVText(resume);
  assert.ok(Array.isArray(parsed.patch.publications) && parsed.patch.publications.length === 2);
  assert.equal(parsed.patch.publications[0].kind, 'publication');
  assert.equal(parsed.patch.publications[0].year, '2024');
  assert.equal(parsed.patch.publications[0].url, 'https://doi.org/10.1145/1234567.8901234');
  assert.equal(parsed.patch.publications[1].kind, 'award');
  assert.equal(parsed.patch.publications[1].year, '2025');

  assert.ok(Array.isArray(parsed.patch.certifications) && parsed.patch.certifications.length === 1);
  assert.equal(parsed.patch.certifications[0].name, 'Certified Kubernetes Application Developer');
  assert.equal(parsed.patch.certifications[0].issuer, 'CNCF');
  assert.equal(parsed.patch.certifications[0].year, '2025');
});

test('Phase 4B: all 4 widgets render valid zero-ellipsis SVGs across all 4 widths and variants', () => {
  const doc = cloneTemplateDocument(STUDIO_TEMPLATES[0].id);
  const profile: ProfileData = TEST_FIXTURE_PROFILES.normalDeveloper;

  for (const spec of PHASE_4B_WIDGETS) {
    assert.ok(WIDGET_CATALOG[spec.type], `Missing WIDGET_CATALOG entry for ${spec.type}`);
    for (const variant of spec.variants) {
      for (const slotSize of ALL_SLOT_SIZES) {
        const out = renderWidget({
          profile,
          doc,
          widget: { id: `t-${spec.type}-${variant}-${slotSize}`, type: spec.type, variant },
          slotSize,
          width: SLOT_PIXEL_WIDTHS[slotSize],
          surfaceMode: 'dark',
          palette: doc.palette,
          mediaMap: {},
          uid: `t4b-${spec.type}-${slotSize}`,
        });
        assert.equal(out.kind, 'svg', `Expected SVG for ${spec.type}/${variant}/${slotSize}`);
        assert.ok(out.svg && out.svg.includes('<svg'), `Missing SVG markup for ${spec.type}`);
        assert.ok(
          !out.svg!.includes('...') && !out.svg!.includes('…'),
          `Found ellipsis in ${spec.type}/${variant}/${slotSize}`
        );
      }
    }
  }
});

test('T36: open-source widget auto-hides when empty and promotes split-row survivor to full width', () => {
  const emptyDoc = buildDocWithWidgets([
    {
      id: 'row-os-only',
      layout: 'full',
      slots: [{ id: 'w-os-1', type: 'open-source', variant: 'pr-ledger' }],
    },
    {
      id: 'row-os-split',
      layout: '50-50',
      slots: [
        { id: 'w-os-2', type: 'open-source', variant: 'pr-ledger' },
        { id: 'w-svc-1', type: 'services', variant: 'hire-me-card' },
      ],
    },
  ]);

  const emptyProfile: ProfileData = {
    ...KRISHNA_SHOWCASE_PROFILE,
    openSourceContributions: [],
  };

  const emptyBundle = compileLayoutDocument(emptyProfile, emptyDoc);
  assert.equal(emptyBundle.renderedRows.length, 1, 'Empty full-width open-source row must be omitted');
  assert.equal(
    emptyBundle.renderedRows[0].slots.length,
    1,
    'Split row must drop empty open-source widget'
  );
  assert.equal(
    emptyBundle.renderedRows[0].slots[0].slotSize,
    'full',
    'Surviving widget in split row must be promoted to full width (850px)'
  );
  assert.equal(emptyBundle.renderedRows[0].slots[0].widthPercent, 100);
  assert.ok(!emptyBundle.readmeMarkdown.includes('Open-Source Contributions'));

  // With populated fixture PRs, both rows render normally
  const fullBundle = compileLayoutDocument(TEST_FIXTURE_PROFILES.normalDeveloper, emptyDoc);
  assert.equal(fullBundle.renderedRows.length, 2);
  assert.equal(fullBundle.renderedRows[1].slots.length, 2);
  assert.ok(fullBundle.readmeMarkdown.includes('withastro/astro') || Object.values(fullBundle.assets).some((s) => s.includes('withastro/astro')));
});

test('T38: services widget respects emailVisibility="hide" and sanitizes dangerous URLs', () => {
  const doc = cloneTemplateDocument(STUDIO_TEMPLATES[0].id);
  doc.emailVisibility = 'hide';

  const profile: ProfileData = {
    ...KRISHNA_SHOWCASE_PROFILE,
    portfolio: '',
    linkedin: '',
    email: 'hidden@example.com',
    services: {
      headline: 'Consulting Services',
      availability: 'Open',
      offerings: ['Backend APIs'],
      ctaLabel: 'Email Me',
      ctaUrl: 'mailto:hidden@example.com',
    },
  };

  const out = renderWidget({
    profile,
    doc,
    widget: { id: 'svc-hide', type: 'services', variant: 'hire-me-card' },
    slotSize: 'full',
    width: 850,
    surfaceMode: 'dark',
    palette: doc.palette,
    mediaMap: {},
    uid: 'svc-hide-test',
  });
  assert.ok(!out.footerMarkdown?.includes('mailto:'), 'Hidden email must not emit mailto CTA');
  assert.ok(!out.svg?.includes('hidden@example.com'), 'Hidden email must not appear in SVG');

  const sanitized = sanitizeProfilePatch({
    publications: [
      { id: 'p1', kind: 'publication', title: 'Test', venue: 'V', year: '2025', url: 'javascript:alert(1)' },
    ],
    openSourceContributions: [
      { id: 'o1', repo: 'a/b', title: 'PR', kind: 'pr', state: 'merged', url: 'javascript:alert(1)' },
    ],
    certifications: [
      { id: 'c1', name: 'Cert', issuer: 'I', year: '2025', url: 'javascript:alert(1)' },
    ],
    services: {
      headline: 'Hire',
      availability: 'Now',
      offerings: ['APIs'],
      ctaLabel: 'Go',
      ctaUrl: 'javascript:alert(1)',
    },
  });
  assert.equal(sanitized?.publications?.[0].url, '');
  assert.equal(sanitized?.openSourceContributions?.[0].url, '');
  assert.equal(sanitized?.certifications?.[0].url, '');
  assert.equal(sanitized?.services?.ctaUrl, '');
});

test('Phase 4B UI wires Data tab editors and auto-hide notice in CustomizeStudioView', () => {
  const src = read('src/components/CustomizeStudioView.tsx');
  assert.ok(src.includes('Publications &amp; Awards'), 'Missing Publications & Awards editor');
  assert.ok(src.includes('Open-Source PRs'), 'Missing Open-Source PRs editor');
  assert.ok(src.includes('Certifications'), 'Missing Certifications editor');
  assert.ok(src.includes('Services &amp; Hire Me'), 'Missing Services & Hire Me editor');
  assert.ok(
    src.includes('Auto-hidden in exported README until you add an open-source contribution'),
    'Missing open-source empty-state notice'
  );
});
