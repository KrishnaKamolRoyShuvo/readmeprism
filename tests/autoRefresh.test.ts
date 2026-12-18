import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import JSZip from 'jszip';
import {
  AUTO_REFRESH_SCRIPT_PATH,
  AUTO_REFRESH_WORKFLOW_PATH,
  generateAutoRefreshWorkflowYaml,
  sanitizeBranchName,
} from '../src/lib/autoRefresh';
import { validateBundleIntegrity } from '../src/lib/bundleInspector';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { createEmptyStudioState, resolveStudioProfile } from '../src/lib/studioStore';
import { cloneTemplateDocument } from '../src/lib/studioTemplates';
import { createReadmeZip } from '../src/lib/zipExport';

test('generateAutoRefreshWorkflowYaml emits valid schedules and sanitizes branch/username inputs', () => {
  const dailyYaml = generateAutoRefreshWorkflowYaml('@octo_cat;rm -rf /', {
    enabled: true,
    schedule: 'daily',
    commitBranch: 'main; echo pwned',
  });
  assert.ok(dailyYaml.includes("cron: '17 0 * * *'"));
  assert.ok(dailyYaml.includes('contents: write'));
  assert.ok(dailyYaml.includes('workflow_dispatch:'));
  assert.ok(dailyYaml.includes('secrets.METRICS_TOKEN || secrets.GITHUB_TOKEN'));
  assert.ok(dailyYaml.includes("GH_USERNAME: 'octocatrm-rf'"));
  assert.ok(dailyYaml.includes('git push origin HEAD:mainechopwned'));
  assert.equal(sanitizeBranchName('..//--evil..'), 'evil');

  const twiceDaily = generateAutoRefreshWorkflowYaml('octocat', {
    enabled: true,
    schedule: 'twice-daily',
    commitBranch: 'main',
  });
  assert.ok(twiceDaily.includes("cron: '17 */12 * * *'"));

  const weekly = generateAutoRefreshWorkflowYaml('octocat', {
    enabled: true,
    schedule: 'weekly',
    commitBranch: 'main',
  });
  assert.ok(weekly.includes("cron: '17 0 * * 1'"));
});

test('createReadmeZip packages .github workflow and script only when autoRefresh is enabled', async () => {
  const sampleProfile = resolveStudioProfile(createEmptyStudioState(), 'combined', true);
  const doc = cloneTemplateDocument('creator-midnight-signature');
  const bundle = compileLayoutDocument(sampleProfile, doc);

  const enabledStudio = createEmptyStudioState();
  enabledStudio.activeDocument = doc;
  enabledStudio.autoRefresh = { enabled: true, schedule: 'daily', commitBranch: 'main' };

  const enabledRes = await createReadmeZip(bundle, 'octocat', 'Octo Cat', enabledStudio, {
    skipFontVectorization: true,
  });
  assert.equal(enabledRes.hasAutoRefresh, true);
  const enabledZip = await JSZip.loadAsync(
    await enabledRes.zip.generateAsync({ type: 'uint8array' })
  );
  assert.ok(enabledZip.file(AUTO_REFRESH_WORKFLOW_PATH));
  assert.ok(enabledZip.file(AUTO_REFRESH_SCRIPT_PATH));

  const disabledStudio = createEmptyStudioState();
  disabledStudio.activeDocument = doc;
  disabledStudio.autoRefresh = { enabled: false, schedule: 'daily', commitBranch: 'main' };

  const disabledRes = await createReadmeZip(bundle, 'octocat', 'Octo Cat', disabledStudio, {
    skipFontVectorization: true,
  });
  assert.equal(disabledRes.hasAutoRefresh, false);
  const disabledZip = await JSZip.loadAsync(
    await disabledRes.zip.generateAsync({ type: 'uint8array' })
  );
  assert.equal(disabledZip.file(AUTO_REFRESH_WORKFLOW_PATH), null);
  assert.equal(disabledZip.file(AUTO_REFRESH_SCRIPT_PATH), null);
});

test('Extracted .github/scripts/refresh-readme.mjs executes in Node, updates SVGs/README, and preserves custom media', async () => {
  const doc = cloneTemplateDocument('creator-midnight-signature');
  doc.exportDualTheme = true;

  const studio = createEmptyStudioState();
  studio.githubPatch = {
    username: 'octocat',
    name: 'Octo Cat',
    bio: 'Initial bio',
    publicRepos: 10,
    totalStars: 25,
    contributions: {
      totalContributions: 100,
      totalCommits: 90,
      totalPRs: 5,
      totalIssues: 5,
      totalReposCreated: 2,
      restrictedCount: 0,
      currentStreak: 3,
      longestStreak: 10,
      recentDays: [{ date: '2026-12-16', count: 2 }],
      heatmapWeeks: [[1, 2, 3, 4, 2, 1, 0]],
    },
  };
  studio.cvPatch = {
    skills: ['TypeScript', 'Rust'],
  };
  studio.activeDocument = doc;
  studio.autoRefresh = { enabled: true, schedule: 'daily', commitBranch: 'main' };

  const initialProfile = resolveStudioProfile(studio, 'combined', false);
  const initialBundle = compileLayoutDocument(initialProfile, doc);
  const { zip } = await createReadmeZip(initialBundle, 'octocat', 'Octo Cat', studio, {
    skipFontVectorization: true,
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rp-refresh-e2e-'));
  try {
    // Extract every file from the exported ZIP into tmpDir
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);
    for (const entry of entries) {
      const target = path.join(tmpDir, entry.name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const content = await entry.async('uint8array');
      fs.writeFileSync(target, content);
    }

    // Add a user custom binary media asset to verify it is preserved untouched
    const customPngPath = path.join(tmpDir, 'assets', 'custom-banner.png');
    const customPngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    fs.writeFileSync(customPngPath, customPngBytes);

    // Write fresh mock GitHub telemetry fixture
    const fixturePath = path.join(tmpDir, 'mock-github.json');
    fs.writeFileSync(
      fixturePath,
      JSON.stringify({
        username: 'octocat',
        name: 'Octo Cat',
        bio: 'Building self-updating open-source systems.',
        publicRepos: 48,
        followers: 320,
        totalStars: 910,
        skills: ['TypeScript', 'Go', 'Astro'],
        projects: [
          {
            id: 'gh-repo-1',
            name: 'AutoRefreshTelemetryEngine',
            category: 'TypeScript',
            description: 'Live GitHub GraphQL telemetry compiler.',
            stack: 'TypeScript, Node.js',
            url: 'https://github.com/octocat/AutoRefreshTelemetryEngine',
            demoUrl: '',
          },
        ],
        contributions: {
          totalContributions: 1999,
          totalCommits: 1888,
          totalPRs: 77,
          totalIssues: 34,
          totalReposCreated: 6,
          restrictedCount: 0,
          currentStreak: 42,
          longestStreak: 88,
          recentDays: [
            { date: '2026-12-17', count: 5 },
            { date: '2026-12-18', count: 9 },
          ],
          heatmapWeeks: [[4, 4, 3, 2, 4, 3, 4]],
        },
      }),
      'utf8'
    );

    const stdout = execFileSync(process.execPath, [AUTO_REFRESH_SCRIPT_PATH], {
      cwd: tmpDir,
      env: {
        ...process.env,
        GH_USERNAME: 'octocat',
        READMEPRISM_MOCK_GITHUB_JSON: fixturePath,
      },
      encoding: 'utf8',
    });

    assert.ok(stdout.includes('ReadmePrism auto-refresh complete'));

    // Verify custom binary media stayed untouched
    assert.deepEqual(fs.readFileSync(customPngPath), customPngBytes);

    // Verify refreshed SVGs and README.md
    const refreshedReadme = fs.readFileSync(path.join(tmpDir, 'README.md'), 'utf8');
    const assetsDir = path.join(tmpDir, 'assets');
    const refreshedAssets: Record<string, string> = {};
    for (const fname of fs.readdirSync(assetsDir)) {
      if (fname.endsWith('.svg')) {
        refreshedAssets[`assets/${fname}`] = fs.readFileSync(
          path.join(assetsDir, fname),
          'utf8'
        );
      }
    }

    const allSvgContent = Object.values(refreshedAssets).join('\n');
    assert.ok(
      allSvgContent.includes('1,999') || allSvgContent.includes('1999'),
      'Expected refreshed SVGs to contain updated totalContributions 1,999'
    );
    assert.ok(
      allSvgContent.includes('42'),
      'Expected refreshed SVGs to contain updated currentStreak 42'
    );
    assert.ok(
      allSvgContent.includes('AutoRefreshTelemetryEngine'),
      'Expected refreshed SVGs to contain updated featured repo AutoRefreshTelemetryEngine'
    );

    const report = validateBundleIntegrity(
      { readmeMarkdown: refreshedReadme, assets: refreshedAssets },
      true
    );
    assert.equal(
      report.ok,
      true,
      `Refreshed bundle failed integrity validation: ${report.errors.join(' | ')}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
