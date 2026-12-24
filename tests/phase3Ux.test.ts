import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateGitHubUsernameInput } from '../src/lib/github';
import { createAssetsOnlyZip } from '../src/lib/zipExport';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { STUDIO_TEMPLATES } from '../src/lib/studioTemplates';
import { KRISHNA_SHOWCASE_PROFILE } from '../src/lib/types';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('T56: validateGitHubUsernameInput accepts valid handles/URLs and blocks invalid input locally', () => {
  assert.deepEqual(validateGitHubUsernameInput('octocat'), { ok: true, username: 'octocat' });
  assert.deepEqual(validateGitHubUsernameInput('@octocat'), { ok: true, username: 'octocat' });
  assert.deepEqual(validateGitHubUsernameInput('https://github.com/octocat/readme'), {
    ok: true,
    username: 'octocat',
  });
  assert.deepEqual(validateGitHubUsernameInput('a'), { ok: true, username: 'a' });
  assert.deepEqual(validateGitHubUsernameInput('dev-user-99'), { ok: true, username: 'dev-user-99' });

  const invalidCases = [
    '',
    '   ',
    'john doe',
    '-leading',
    'trailing-',
    'double--dash',
    'a'.repeat(40),
    'কৃষ্ণ',
    'https://github.com/',
  ];
  for (const input of invalidCases) {
    const res = validateGitHubUsernameInput(input);
    assert.equal(res.ok, false, `Expected "${input}" to be rejected`);
    if (!res.ok) {
      assert.ok(res.title.length > 0 && res.message.length > 0);
    }
  }
});

test('T57: createAssetsOnlyZip packages strictly assets/* without README.md, guide, or config', async () => {
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, STUDIO_TEMPLATES[0].document);
  const res = await createAssetsOnlyZip(
    {
      ...bundle,
      binaryAssets: { 'assets/custom-banner.png': new Uint8Array([1, 2, 3, 4]) },
    },
    'octocat',
    undefined,
    { skipFontVectorization: true }
  );

  const fileNames = Object.keys(res.zip.files).filter((f) => !res.zip.files[f].dir).sort();
  assert.ok(fileNames.length > 0, 'Expected at least one asset file');
  assert.ok(fileNames.every((f) => f.startsWith('assets/')), `Unexpected non-asset file: ${fileNames.join(', ')}`);
  assert.ok(fileNames.includes('assets/custom-banner.png'), 'Expected binary media asset in ZIP');
  assert.ok(!fileNames.includes('README.md'), 'Must omit README.md');
  assert.ok(!fileNames.includes('HOW-TO-UPLOAD.md'), 'Must omit HOW-TO-UPLOAD.md');
  assert.ok(!fileNames.includes('readmeprism-config.json'), 'Must omit config JSON');
  assert.equal(res.zipFilename, 'octocat-readme-assets.zip');
});

test('Phase 3 UI wires demo/CV links, continue-draft bar, copy notice, upload steps, and named privacy providers', () => {
  const landing = read('src/components/LandingStudioHub.tsx');
  assert.ok(landing.includes('validateGitHubUsernameInput'), 'Landing must validate usernames before fetch');
  assert.ok(landing.includes('Try a demo profile'), 'Landing must include Try a demo profile');
  assert.ok(landing.includes('or start from your CV'), 'Landing must link to CV workflow');
  assert.ok(landing.includes('Continue your draft'), 'Landing must show Continue your draft bar');
  assert.ok(landing.includes('Start over'), 'Landing must allow clearing saved draft');

  for (const rel of ['src/components/TemplatePreviewView.tsx', 'src/components/CustomizeStudioView.tsx']) {
    const src = read(rel);
    assert.ok(src.includes('Download assets only'), `${rel} must expose Download assets only`);
    assert.ok(src.includes('Upload steps'), `${rel} must link to Upload steps`);
    assert.ok(src.includes('downloadAssetsOnlyZip'), `${rel} must wire downloadAssetsOnlyZip`);
  }

  const privacy = read('src/components/PrivacyPanel.tsx');
  for (const provider of ['GitHub REST & GraphQL API', 'Cloudflare Worker', 'Google Gemini', 'GitHub Privacy Statement', 'Cloudflare Privacy Policy', 'Google AI Terms']) {
    assert.ok(privacy.includes(provider), `PrivacyPanel must mention ${provider}`);
  }
});
