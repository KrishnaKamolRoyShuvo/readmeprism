import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STUDIO_TEMPLATES } from '../src/lib/studioTemplates';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { KRISHNA_SHOWCASE_PROFILE } from '../src/lib/types';
import { resolveProjectBadgeLabel } from '../src/lib/widgets/showcaseWidgets';
import { splitGraphemes } from '../src/lib/widgets/svgPrimitives';
import { TEST_FIXTURE_PROFILES } from './fixtures/profiles';

const ALL_PROFILES = [
  ['showcase', KRISHNA_SHOWCASE_PROFILE],
  ...Object.entries(TEST_FIXTURE_PROFILES),
] as const;

test('T51: all 39 templates compile across showcase and 8 fixtures with zero ellipsis truncation in SVG text', () => {
  const violations: string[] = [];
  for (const tpl of STUDIO_TEMPLATES) {
    for (const [profileId, profile] of ALL_PROFILES) {
      const bundle = compileLayoutDocument(profile, tpl.document);
      for (const [assetPath, svg] of Object.entries(bundle.assets)) {
        const textNodes = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)].map((m) =>
          m[1].replace(/<[^>]+>/g, '').trim()
        );
        for (const text of textNodes) {
          if (text.includes('…') || text.includes('...')) {
            violations.push(`${tpl.id} [${profileId}] ${assetPath}: ${text}`);
          }
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found ellipsis truncation in rendered SVGs:\n${violations.slice(0, 15).join('\n')}`
  );
});

test('N03: resolveProjectBadgeLabel honors shortName and zero project badges exceed 24 chars or contain ellipsis', () => {
  const custom = resolveProjectBadgeLabel({
    id: 'p1',
    name: 'Very Long Research Project Title About Sign Language',
    shortName: 'Bangla Sign',
    description: '',
    url: '',
    demoUrl: '',
    stack: '',
  });
  assert.equal(custom, 'Bangla Sign');

  const autoShort = resolveProjectBadgeLabel({
    id: 'p2',
    name: 'Enterprise Design System Architecture & Tokens',
    description: '',
    url: '',
    demoUrl: '',
    stack: '',
  });
  assert.ok(!autoShort.includes('…') && !autoShort.includes('...'));
  assert.ok(splitGraphemes(autoShort).length <= 24);

  const badBadges: string[] = [];
  for (const tpl of STUDIO_TEMPLATES) {
    for (const [profileId, profile] of ALL_PROFILES) {
      const bundle = compileLayoutDocument(profile, tpl.document);
      const mdBadges = [...bundle.readmeMarkdown.matchAll(/img\.shields\.io\/badge\/([^?)"'\s]+)/gi)];
      for (const m of mdBadges) {
        let decoded = m[1];
        try {
          decoded = decodeURIComponent(m[1]);
        } catch {
          // ignore
        }
        if (decoded.includes('…') || decoded.includes('...')) {
          badBadges.push(`${tpl.id} [${profileId}] ellipsis: ${decoded}`);
          continue;
        }
        const rawLeft = decoded.replace(/-[0-9A-Fa-f]{6}$/, '');
        const dashIdx = rawLeft.indexOf('-');
        const left = dashIdx > 0 ? rawLeft.slice(0, dashIdx) : rawLeft;
        const isSocial = /^(?:LINKEDIN|WEBSITE|GITHUB|EMAIL|X\s*\/\s*TWITTER)$/i.test(left.trim());
        if (!isSocial && splitGraphemes(left).length > 24) {
          badBadges.push(`${tpl.id} [${profileId}] >24: ${decoded}`);
        }
      }
    }
  }
  assert.deepEqual(badBadges, [], `Found invalid Shields badges:\n${badBadges.slice(0, 15).join('\n')}`);
});

test('T53: cardChromes uses README.md, Home says curated designs, and no template shows Stars & Fans', () => {
  const root = process.cwd();
  const chromes = fs.readFileSync(path.join(root, 'src/lib/widgets/cardChromes.ts'), 'utf8');
  const landing = fs.readFileSync(path.join(root, 'src/components/LandingStudioHub.tsx'), 'utf8');
  assert.ok(chromes.includes("title || 'README.md'"), 'Expected README.md fallback in cardChromes.ts');
  assert.ok(!chromes.includes('readme.tsx'), 'Must not fall back to readme.tsx');
  assert.ok(landing.includes('Browse curated designs'), 'Home must say Browse curated designs');

  for (const tpl of STUDIO_TEMPLATES) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, tpl.document);
    const combined = Object.values(bundle.assets).join('\n');
    assert.ok(!combined.includes('Stars &amp; Fans') && !combined.includes('Stars & Fans'),
      `Template ${tpl.id} still renders ambiguous "Stars & Fans"`);
  }
});
