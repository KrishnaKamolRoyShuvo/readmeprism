import type { ProfileData } from './types';
import type { LayoutDocument } from './layoutTypes';
import type { CompiledLayoutBundle } from './layoutCompiler';
import { validateBundleIntegrity } from './bundleInspector';
import { dedupeSkills } from './skillBadges';

export type ProfileHealthSeverity = 'error' | 'warning' | 'info';

export type ProfileHealthFixAction =
  | 'dedupe-skills'
  | 'contact-link-email'
  | 'hide-email'
  | 'focus-data-tab';

export interface ProfileHealthIssue {
  id:
    | 'duplicate-skills'
    | 'plaintext-email'
    | 'placeholder-text'
    | 'broken-link-label'
    | 'camo-budget'
    | 'missing-bio'
    | 'missing-alt-text';
  severity: ProfileHealthSeverity;
  title: string;
  detail: string;
  fixLabel?: string;
  fixAction?: ProfileHealthFixAction;
}

export interface ProfileHealthReport {
  score: number;
  status: 'healthy' | 'needs-attention' | 'issues';
  issues: ProfileHealthIssue[];
}

export function runProfileHealthLint(
  profile: ProfileData,
  doc: LayoutDocument,
  bundle: CompiledLayoutBundle
): ProfileHealthReport {
  const issues: ProfileHealthIssue[] = [];
  const allSvgText = Object.values(bundle.assets).join('\n');
  const combinedText = `${bundle.readmeMarkdown}\n${allSvgText}`;

  // 1. Duplicate skills check
  const rawNonEmptySkills = profile.skills.map((s) => s.trim()).filter(Boolean);
  const uniqueSkills = dedupeSkills(rawNonEmptySkills);
  const duplicateCount = rawNonEmptySkills.length - uniqueSkills.length;
  if (duplicateCount > 0) {
    issues.push({
      id: 'duplicate-skills',
      severity: 'warning',
      title: `${duplicateCount} duplicate skill${duplicateCount === 1 ? '' : 's'} found`,
      detail: 'Clean duplicates so skill counts stay accurate across every card.',
      fixLabel: 'Dedupe Skills',
      fixAction: 'dedupe-skills',
    });
  }

  // 2. Plaintext email visibility check
  const emailVis = doc.emailVisibility ?? 'contact-link';
  if (profile.email.trim() && emailVis === 'show') {
    issues.push({
      id: 'plaintext-email',
      severity: 'info',
      title: 'Email address is visible in badge text',
      detail: 'Consider switching to a Contact Link label or hiding it to reduce scraper exposure.',
      fixLabel: 'Hide Email',
      fixAction: 'hide-email',
    });
  }

  // 3. Placeholder text check
  if (/Import (?:your|a) GitHub profile/i.test(combinedText)) {
    issues.push({
      id: 'placeholder-text',
      severity: 'error',
      title: 'Placeholder prompt detected in output',
      detail: 'Load your GitHub username or disable empty metric widgets before exporting.',
      fixLabel: 'Open Data Tab',
      fixAction: 'focus-data-tab',
    });
  }

  // 4. Broken / misleading link labels (DOI or portfolio labeled GitHub/Repo)
  const misleadingLinkRe =
    /href="https?:\/\/(?:doi\.org|dx\.doi\.org|arxiv\.org|link\.springer\.com|[^"]+\.github\.io)[^"]*"[^>]*><img[^>]+-(?:GitHub|Repo)-/i;
  if (misleadingLinkRe.test(bundle.readmeMarkdown)) {
    issues.push({
      id: 'broken-link-label',
      severity: 'error',
      title: 'Non-repository link labeled as GitHub/Repo',
      detail: 'External papers and portfolio pages should be labeled Paper or Site.',
    });
  }

  // 5. Camo & bundle integrity warnings
  const integrity = validateBundleIntegrity(bundle, Boolean(doc.exportDualTheme));
  if (!integrity.ok || bundle.warnings.length > 0) {
    const firstMsg = integrity.errors[0] || bundle.warnings[0] || 'One or more assets exceed size limits.';
    issues.push({
      id: 'camo-budget',
      severity: !integrity.ok ? 'error' : 'warning',
      title: !integrity.ok ? 'Bundle safety check failed' : 'Export warning',
      detail: firstMsg,
    });
  }

  // 6. Missing bio when About widget is on canvas
  const hasAbout = doc.rows.some((r) => r.slots.some((s) => s.type === 'about'));
  if (hasAbout && !profile.bio.trim()) {
    issues.push({
      id: 'missing-bio',
      severity: 'info',
      title: 'Bio is empty',
      detail: 'Add a short summary in the Data tab so your About card reflects your work.',
      fixLabel: 'Add Bio',
      fixAction: 'focus-data-tab',
    });
  }

  // 7. Missing alt text on <img> tags in exported Markdown
  const imgTags = bundle.readmeMarkdown.match(/<img\b[^>]*>/gi) ?? [];
  const missingAltCount = imgTags.filter((tag) => {
    const altMatch = tag.match(/\balt="([^"]*)"/i);
    return !altMatch || !altMatch[1].trim();
  }).length;
  if (missingAltCount > 0) {
    issues.push({
      id: 'missing-alt-text',
      severity: 'warning',
      title: `${missingAltCount} image${missingAltCount === 1 ? '' : 's'} missing alt text`,
      detail: 'Add descriptive alt attributes so screen readers and broken-image states stay clear.',
    });
  }

  let penalty = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') penalty += 25;
    else if (issue.severity === 'warning') penalty += 10;
    else penalty += 5;
  }
  const score = Math.max(0, 100 - penalty);
  const hasError = issues.some((i) => i.severity === 'error');
  const status: ProfileHealthReport['status'] = hasError
    ? 'issues'
    : issues.length > 0
      ? 'needs-attention'
      : 'healthy';

  return { score, status, issues };
}
