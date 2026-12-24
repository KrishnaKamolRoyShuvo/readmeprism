import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_TEMPLATES, cloneTemplateDocument } from '../src/lib/studioTemplates';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { KRISHNA_SHOWCASE_PROFILE } from '../src/lib/types';
import { runProfileHealthLint } from '../src/lib/profileHealthLint';

function getFirstTemplateWithSocials() {
  return STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'socials'))
  )!;
}

test('profileHealthLint reports healthy (100) for clean showcase profile with contact-link email', () => {
  const tpl = getFirstTemplateWithSocials();
  const doc = cloneTemplateDocument(tpl.id);
  doc.emailVisibility = 'contact-link';
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, doc);
  const report = runProfileHealthLint(KRISHNA_SHOWCASE_PROFILE, doc, bundle);

  assert.equal(report.status, 'healthy');
  assert.equal(report.score, 100);
  assert.equal(report.issues.length, 0);
});

test('profileHealthLint flags duplicate skills with dedupe-skills fix action', () => {
  const tpl = getFirstTemplateWithSocials();
  const doc = cloneTemplateDocument(tpl.id);
  const profileWithDupes = {
    ...KRISHNA_SHOWCASE_PROFILE,
    skills: ['React', 'react', 'TypeScript', 'SQL', 'sql'],
  };
  const bundle = compileLayoutDocument(profileWithDupes, doc);
  const report = runProfileHealthLint(profileWithDupes, doc, bundle);

  const issue = report.issues.find((i) => i.id === 'duplicate-skills');
  assert.ok(issue, 'Expected duplicate-skills issue');
  assert.equal(issue?.fixAction, 'dedupe-skills');
});

test('profileHealthLint flags exposed emailVisibility="show" and passes when hidden', () => {
  const tpl = getFirstTemplateWithSocials();
  const showDoc = cloneTemplateDocument(tpl.id);
  showDoc.emailVisibility = 'show';
  const showBundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, showDoc);
  const showReport = runProfileHealthLint(KRISHNA_SHOWCASE_PROFILE, showDoc, showBundle);
  assert.ok(
    showReport.issues.some((i) => i.id === 'plaintext-email'),
    'Expected plaintext-email warning when emailVisibility is show'
  );

  const hideDoc = cloneTemplateDocument(tpl.id);
  hideDoc.emailVisibility = 'hide';
  const hideBundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, hideDoc);
  const hideReport = runProfileHealthLint(KRISHNA_SHOWCASE_PROFILE, hideDoc, hideBundle);
  assert.ok(
    !hideReport.issues.some((i) => i.id === 'plaintext-email'),
    'Hidden email should not trigger plaintext-email issue'
  );
});

test('profileHealthLint catches misleading link labels and missing alt text', () => {
  const tpl = getFirstTemplateWithSocials();
  const doc = cloneTemplateDocument(tpl.id);
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, doc);

  const brokenBundle = {
    ...bundle,
    readmeMarkdown:
      '<a href="https://doi.org/10.1007/example"><img src="https://img.shields.io/badge/Paper-GitHub-6366F1" /></a>',
  };
  const report = runProfileHealthLint(KRISHNA_SHOWCASE_PROFILE, doc, brokenBundle);

  assert.equal(report.status, 'issues');
  assert.ok(report.issues.some((i) => i.id === 'broken-link-label'));
  assert.ok(report.issues.some((i) => i.id === 'missing-alt-text'));
});

test('profileHealthLint flags truncated text, truncated dates, long badges, and low contrast', () => {
  const tpl = getFirstTemplateWithSocials();
  const doc = cloneTemplateDocument(tpl.id);
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, doc);

  const syntheticBundle = {
    ...bundle,
    assets: {
      ...bundle.assets,
      'assets/test-trunc.svg':
        '<svg><text>Open to Full-Time…</text><text>Dec 2025 — May 20…</text></svg>',
    },
    readmeMarkdown:
      '<a href="https://example.com"><img src="https://img.shields.io/badge/Enterprise%20Design%20System%20Architecture-Repo-6366F1" alt="Project" /></a>',
  };
  const lowContrastDoc = {
    ...doc,
    palette: {
      ...doc.palette,
      text: '#444444',
      cardBg: '#333333',
      canvasBg: '#2F2F2F',
    },
  };
  const report = runProfileHealthLint(KRISHNA_SHOWCASE_PROFILE, lowContrastDoc, syntheticBundle);

  assert.ok(report.issues.some((i) => i.id === 'truncated-text'), 'Expected truncated-text warning');
  assert.ok(report.issues.some((i) => i.id === 'truncated-date'), 'Expected truncated-date warning');
  assert.ok(report.issues.some((i) => i.id === 'long-badge-name'), 'Expected long-badge-name warning');
  assert.ok(report.issues.some((i) => i.id === 'low-contrast'), 'Expected low-contrast warning');
  assert.ok(report.counts.warning >= 4, 'Expected severity counts to track warnings');
  assert.ok(report.summary.includes('warning'), 'Expected human-readable summary');
});

test('Preview and Customize UI display honest checklist summary instead of (100/100) score', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const preview = fs.readFileSync(path.join(process.cwd(), 'src/components/TemplatePreviewView.tsx'), 'utf8');
  const customize = fs.readFileSync(path.join(process.cwd(), 'src/components/CustomizeStudioView.tsx'), 'utf8');
  assert.ok(!preview.includes('/100)'), 'TemplatePreviewView must not show /100 score');
  assert.ok(!customize.includes('/100)'), 'CustomizeStudioView must not show /100 score');
  assert.ok(preview.includes('healthReport.summary'), 'TemplatePreviewView must show healthReport.summary');
  assert.ok(customize.includes('healthReport.summary'), 'CustomizeStudioView must show healthReport.summary');
});
