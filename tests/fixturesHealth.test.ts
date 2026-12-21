import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_TEMPLATES, cloneTemplateDocument } from '../src/lib/studioTemplates';
import { compileLayoutDocument } from '../src/lib/layoutCompiler';
import { KRISHNA_SHOWCASE_PROFILE } from '../src/lib/types';
import { dedupeSkills, categorizeSkillsForBlueprint } from '../src/lib/skillBadges';
import { getBrandIconMeta } from '../src/lib/brandIcons';
import { resolveContributionMetrics } from '../src/lib/widgets/metricsWidgets';
import { classifyLinkTarget } from '../src/lib/widgets/showcaseWidgets';
import {
  truncateText,
  splitGraphemes,
  fitDisplayFontSize,
  formatHeroDisplayName,
} from '../src/lib/widgets/svgPrimitives';
import { TEST_FIXTURE_LIST, TEST_FIXTURE_PROFILES } from './fixtures/profiles';

function getBundleText(bundle: ReturnType<typeof compileLayoutDocument>): string {
  const svgText = Object.values(bundle.assets).join('\n');
  return `${bundle.readmeMarkdown}\n${svgText}`;
}

test('T01: single-language fixture shows 100.0% BY CODE BYTES and showcase uses realistic uneven splits', () => {
  const baseTpl = STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'top-langs'))
  )!;
  assert.ok(baseTpl, 'Expected at least one template with a top-langs widget');

  const singleBundle = compileLayoutDocument(
    TEST_FIXTURE_PROFILES.singleLanguageOnly,
    cloneTemplateDocument(baseTpl.id)
  );
  const singleText = getBundleText(singleBundle);
  assert.match(singleText, /100\.0%/, 'Single-language profile must show 100.0%');
  assert.match(singleText, /Rust/, 'Single-language profile must display Rust');
  assert.match(singleText, /BY CODE BYTES/, 'Byte-weighted breakdown must be labeled BY CODE BYTES');
  assert.ok(!singleText.includes('20.0%'), 'Single-language profile must never show an even 20.0% split');

  const breakdown = KRISHNA_SHOWCASE_PROFILE.languageBreakdown ?? [];
  assert.ok(breakdown.length >= 3, 'Showcase profile must include real languageBreakdown data');
  const uniquePcts = new Set(breakdown.map((l) => l.percent));
  assert.ok(uniquePcts.size >= 3, 'Showcase language percentages must not be an even fake split');
  const totalPct = breakdown.reduce((sum, l) => sum + l.percent, 0);
  assert.ok(Math.abs(totalPct - 100) <= 0.2, `Expected showcase language percentages to sum near 100, got ${totalPct}`);
});

test('T02: streak math never reports Total > 0 with Best 0 and zero account never invents contributions', () => {
  const zsMetrics = resolveContributionMetrics(TEST_FIXTURE_PROFILES.zeroStreakActiveYear);
  assert.equal(zsMetrics.totalContributions, 336);
  assert.ok(zsMetrics.longestStreak >= 1, `Expected derived longestStreak >= 1, got ${zsMetrics.longestStreak}`);

  // Even without heatmapWeeks or recentDays, Total > 0 must never yield Longest 0
  const noGridProfile = {
    ...TEST_FIXTURE_PROFILES.zeroStreakActiveYear,
    contributions: {
      ...TEST_FIXTURE_PROFILES.zeroStreakActiveYear.contributions!,
      heatmapWeeks: [],
      recentDays: [],
    },
  };
  const noGridMetrics = resolveContributionMetrics(noGridProfile);
  assert.ok(noGridMetrics.longestStreak >= 1, 'Total > 0 without calendar grid must clamp longestStreak >= 1');

  const zeroMetrics = resolveContributionMetrics(TEST_FIXTURE_PROFILES.newAccountZero);
  assert.equal(zeroMetrics.totalContributions, 0);
  assert.equal(zeroMetrics.longestStreak, 0);

  // Un-imported profile without contributions must not fabricate publicRepos * 16
  const missingContrib = { ...TEST_FIXTURE_PROFILES.normalDeveloper, contributions: undefined };
  const missingMetrics = resolveContributionMetrics(missingContrib);
  assert.equal(missingMetrics.totalContributions, 0);

  const streakTpl = STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'streak'))
  )!;
  const zsBundle = compileLayoutDocument(
    TEST_FIXTURE_PROFILES.zeroStreakActiveYear,
    cloneTemplateDocument(streakTpl.id)
  );
  const zsText = getBundleText(zsBundle);
  assert.ok(!/Best:\s*0\s*days|0d best/i.test(zsText), 'Rendered streak SVG must not display Best 0 with 336 contributions');
});

test('T03: all 39 templates emit zero "Import your GitHub profile" placeholders for showcase and fixtures', () => {
  const bannedPlaceholder = /Import (?:your|a) GitHub profile/i;

  for (const tpl of STUDIO_TEMPLATES) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, tpl.document);
    const text = getBundleText(bundle);
    assert.ok(
      !bannedPlaceholder.test(text),
      `Template "${tpl.id}" emitted a mixed placeholder string on showcase profile`
    );
  }

  const representative = STUDIO_TEMPLATES.slice(0, 6);
  for (const { key, profile } of TEST_FIXTURE_LIST) {
    for (const tpl of representative) {
      const bundle = compileLayoutDocument(profile, tpl.document);
      const text = getBundleText(bundle);
      assert.ok(
        !bannedPlaceholder.test(text),
        `Template "${tpl.id}" emitted a placeholder string for fixture "${key}"`
      );
    }
  }
});

test('T04: grapheme-safe word-boundary truncation and non-truncating hero names (40+ chars, Bangla, Arabic)', () => {
  const cut = truncateText('ASP.NET Core Backend Architecture', 16);
  assert.ok(cut.endsWith('…'));
  assert.ok(!cut.includes('Co…'), `truncateText broke mid-word: ${cut}`);

  const bangla = 'কৃষ্ণ কমল রায় শুভ';
  const banglaCut = truncateText(bangla, 10);
  const banglaSegments = splitGraphemes(banglaCut.replace(/…$/, ''));
  assert.ok(banglaSegments.length <= 9);

  const longName = TEST_FIXTURE_PROFILES.veryLongName40Plus.name;
  assert.ok(longName.length >= 40);

  const fitSize = fitDisplayFontSize(longName, 34, 420, 'modern-sans', 13.5);
  assert.ok(fitSize >= 13.5 && fitSize < 34);

  const wrapped = formatHeroDisplayName(longName, 34, 300, 'modern-sans', 16);
  assert.ok(wrapped.lines.join(' ').replace(/\s+/g, ' ') === longName, 'Hero name wrapper must preserve full name');

  const heroTemplates = STUDIO_TEMPLATES.filter((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'hero'))
  );

  for (const tpl of heroTemplates) {
    for (const profile of [
      KRISHNA_SHOWCASE_PROFILE,
      TEST_FIXTURE_PROFILES.veryLongName40Plus,
      TEST_FIXTURE_PROFILES.banglaProfile,
      TEST_FIXTURE_PROFILES.arabicRtlProfile,
    ]) {
      const heroWidget = tpl.document.rows.flatMap((r) => r.slots).find((s) => s.type === 'hero')!;
      // chronicle / monochrome-landscape intentionally use firstName greeting rather than full name
      if (heroWidget.variant === 'monochrome-landscape' || heroWidget.variant === 'chronicle-masthead') {
        continue;
      }
      const bundle = compileLayoutDocument(profile, tpl.document);
      const heroEntry = Object.entries(bundle.assets).find(([name]) => name.includes('hero'));
      const heroSvg = heroEntry ? heroEntry[1] : '';
      if (!heroSvg) continue;
      const upper = profile.name.toUpperCase();
      assert.ok(
        heroSvg.includes(profile.name) || heroSvg.includes(upper),
        `Hero "${heroWidget.variant}" in template "${tpl.id}" truncated display name "${profile.name}"`
      );
    }
  }
});

test('T05: skills are deduplicated across categories and stats do not use ambiguous "Stars & Fans"', () => {
  const deduped = dedupeSkills(['SQL', 'sql', 'React', ' TypeScript ', 'react', 'SQL Server']);
  assert.deepEqual(deduped, ['SQL', 'React', 'TypeScript', 'SQL Server']);

  const groups = categorizeSkillsForBlueprint(
    ['SQL', 'SQL', 'SQL Server', 'PostgreSQL', 'React', 'react'],
    '#6366F1'
  );
  const allLabels = groups.flatMap((g) => g.skills.map((s) => s.label.toLowerCase()));
  assert.equal(new Set(allLabels).size, allLabels.length, 'Categorized skills must contain zero duplicates');

  for (const tpl of STUDIO_TEMPLATES) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, tpl.document);
    const text = getBundleText(bundle);
    assert.ok(!text.includes('Stars &amp; Fans') && !text.includes('Stars & Fans'), `Template "${tpl.id}" still says "Stars & Fans"`);
  }
});

test('T06 & T07: link labels match destination host and multi-project SVGs omit single-project href wrapper', () => {
  assert.equal(classifyLinkTarget('https://github.com/user/repo').badgeText, 'Repo');
  assert.equal(classifyLinkTarget('https://doi.org/10.1007/978-3-032-13555-1_34').badgeText, 'Paper');
  assert.equal(classifyLinkTarget('https://user.github.io/portfolio/#research').badgeText, 'Site');
  assert.equal(classifyLinkTarget('https://www.linkedin.com/in/user').badgeText, 'LinkedIn');

  const projTpl = STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'projects' && s.variant !== 'spotlight-table'))
  )!;
  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, projTpl.document);

  // DOI paper badge must NEVER say GitHub or Repo
  assert.ok(
    !/href="https:\/\/doi\.org\/[^"]+"[^>]*><img[^>]+-GitHub-/i.test(bundle.readmeMarkdown),
    'DOI publication link must not be labeled GitHub'
  );
  assert.ok(
    !/href="https:\/\/doi\.org\/[^"]+"[^>]*><img[^>]+-Repo-/i.test(bundle.readmeMarkdown),
    'DOI publication link must not be labeled Repo'
  );
  assert.match(bundle.readmeMarkdown, /href="https:\/\/doi\.org\/[^"]+"[^>]*><img[^>]+-Paper-/i);

  // Multi-project composite SVG must NOT wrap the image in projects[0].url
  const firstProjUrl = KRISHNA_SHOWCASE_PROFILE.projects[0].url;
  assert.ok(
    !new RegExp(`<a href="${firstProjUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>\\s*(?:<picture>|<img[^>]*projects)`).test(
      bundle.readmeMarkdown
    ),
    'Multi-project composite SVG must not be wrapped in projects[0] link'
  );
});

test('T08: emailVisibility="hide" removes email and mailto completely and long domains are not sliced', () => {
  const socialsTpl = STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'socials' && s.variant !== 'glow-dock'))
  )!;
  const hiddenDoc = cloneTemplateDocument(socialsTpl.id);
  hiddenDoc.emailVisibility = 'hide';

  const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, hiddenDoc);
  const text = getBundleText(bundle);
  assert.ok(!text.includes(KRISHNA_SHOWCASE_PROFILE.email), 'Hidden email must not appear in README/SVGs');
  assert.ok(!text.includes('mailto:'), 'mailto: link must not appear when email is hidden');
  assert.ok(
    !text.includes('KRISHNAKAMOLROYSHUVO.GITHUB.'),
    'Long website domain badge must not be truncated mid-domain'
  );

  // contact-link mode must keep mailto: while hiding raw address from shields image text
  const contactDoc = cloneTemplateDocument(socialsTpl.id);
  contactDoc.emailVisibility = 'contact-link';
  const contactBundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, contactDoc);
  assert.ok(contactBundle.readmeMarkdown.includes('mailto:'), 'contact-link mode should keep mailto: href');
  assert.ok(
    !contactBundle.readmeMarkdown.includes(KRISHNA_SHOWCASE_PROFILE.email.toUpperCase()),
    'contact-link mode must not expose uppercase email in badge image text'
  );
});

test('T09: core technologies resolve to real distinct icons and unknown tech uses neutral fallback', () => {
  const coreTech = [
    'Node.js',
    'JavaScript',
    'Express',
    'Blazor',
    'ASP.NET Core',
    'TypeScript',
    'Tailwind CSS',
    'PostgreSQL',
    'PyTorch',
    'Docker',
    'SQL Server',
    'Redis',
    'Kubernetes',
    'Playwright',
  ];

  for (const tech of coreTech) {
    const meta = getBrandIconMeta(tech);
    assert.ok(!meta.isFallback, `Expected "${tech}" to have a dedicated icon, got fallback`);
  }

  const nodeIcon = getBrandIconMeta('Node.js');
  const jsIcon = getBrandIconMeta('JavaScript');
  assert.notEqual(nodeIcon.svgContent, jsIcon.svgContent, 'Node.js icon must differ from JavaScript icon');
  assert.ok(!nodeIcon.svgContent.includes('>JS<'), 'Node.js icon must not display "JS" text');

  const unknownIcon = getBrandIconMeta('ObscureCustomToolXYZ');
  assert.equal(unknownIcon.isFallback, true, 'Unknown technology should be flagged as fallback');
  assert.ok(!unknownIcon.svgContent.includes('OBS'), 'Fallback icon must not invent a fake letter monogram');
});

test('T10 & T11: RPG stat bars contain no duplicate STR labels and Hero+About+Status avoids repeating location 3x', () => {
  const rpgTpl = STUDIO_TEMPLATES.find((t) =>
    t.document.rows.some((r) => r.slots.some((s) => s.type === 'stats' && s.variant === 'rpg-bars'))
  );
  if (rpgTpl) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, rpgTpl.document);
    const text = getBundleText(bundle);
    assert.ok(!text.includes('STR · CON') && !text.includes('CHA · STR'), 'RPG stats must not repeat ambiguous STR codes');
  }

  const comboTpl = STUDIO_TEMPLATES.find(
    (t) =>
      t.document.rows.some((r) => r.slots.some((s) => s.type === 'hero')) &&
      t.document.rows.some((r) => r.slots.some((s) => s.type === 'about')) &&
      t.document.rows.some((r) => r.slots.some((s) => s.type === 'status'))
  );
  if (comboTpl) {
    const bundle = compileLayoutDocument(KRISHNA_SHOWCASE_PROFILE, comboTpl.document);
    const locationOccurrences = Object.values(bundle.assets).filter((svg) =>
      svg.includes(KRISHNA_SHOWCASE_PROFILE.location)
    ).length;
    assert.ok(
      locationOccurrences <= 2,
      `Location appeared in ${locationOccurrences} separate SVGs in template "${comboTpl.id}"`
    );
  }
});
