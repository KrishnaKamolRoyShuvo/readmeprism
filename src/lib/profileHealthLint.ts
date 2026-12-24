import type { ProfileData } from './types';
import type { LayoutDocument } from './layoutTypes';
import type { CompiledLayoutBundle } from './layoutCompiler';
import { validateBundleIntegrity } from './bundleInspector';
import { dedupeSkills } from './skillBadges';
import { contrastRatio } from './colorContrast';
import { splitGraphemes } from './widgets/svgPrimitives';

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
    | 'missing-alt-text'
    | 'truncated-text'
    | 'truncated-date'
    | 'long-badge-name'
    | 'low-contrast';
  severity: ProfileHealthSeverity;
  title: string;
  detail: string;
  fixLabel?: string;
  fixAction?: ProfileHealthFixAction;
}

export interface ProfileHealthCounts {
  error: number;
  warning: number;
  info: number;
}

export interface ProfileHealthReport {
  score: number;
  status: 'healthy' | 'needs-attention' | 'issues';
  counts: ProfileHealthCounts;
  summary: string;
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

  // 8. Truncated text and truncated dates inside rendered SVGs (T52)
  const svgTextNodes = allSvgText
    .match(/<text\b[^>]*>[\s\S]*?<\/text>/gi)
    ?.map((node) => node.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) ?? [];

  const truncatedDates = svgTextNodes.filter((txt) =>
    /(?:19|20)\d{1,2}[^<]{0,12}(?:…|\.\.\.)|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{0,4}(?:…|\.\.\.)/i.test(
      txt
    )
  );
  if (truncatedDates.length > 0) {
    issues.push({
      id: 'truncated-date',
      severity: 'warning',
      title: `${truncatedDates.length} cut date label${truncatedDates.length === 1 ? '' : 's'} detected`,
      detail: `Example: "${truncatedDates[0]}". Shorten the timeline entry or widen the card so dates stay readable.`,
    });
  }

  const truncatedNodes = svgTextNodes.filter(
    (txt) => (txt.includes('…') || txt.includes('...')) && !truncatedDates.includes(txt)
  );
  if (truncatedNodes.length > 0) {
    issues.push({
      id: 'truncated-text',
      severity: 'warning',
      title: `${truncatedNodes.length} truncated text label${truncatedNodes.length === 1 ? '' : 's'} detected`,
      detail: `Example: "${truncatedNodes[0]}". Edit the field in Data tab or switch to a wider row layout.`,
      fixLabel: 'Open Data Tab',
      fixAction: 'focus-data-tab',
    });
  }

  // 9. Long (>24 chars) or ellipsis-cut Shields project/link badge labels
  const badgeMatches = [...bundle.readmeMarkdown.matchAll(/img\.shields\.io\/badge\/([^?)"'\s]+)/gi)];
  const longBadges: string[] = [];
  for (const m of badgeMatches) {
    let decoded = m[1];
    try {
      decoded = decodeURIComponent(m[1]);
    } catch {
      // Keep raw segment if malformed percent encoding
    }
    const hasEllipsis = decoded.includes('…') || decoded.includes('...');
    const rawLeft = decoded.replace(/-[0-9A-Fa-f]{6}$/, '');
    const dashIdx = rawLeft.indexOf('-');
    const labelPart = (dashIdx > 0 ? rawLeft.slice(0, dashIdx) : rawLeft).replace(/--/g, '-');
    const isSocialPrefix = /^(?:LINKEDIN|WEBSITE|GITHUB|EMAIL|X\s*\/\s*TWITTER)$/i.test(labelPart.trim());
    if (hasEllipsis || (!isSocialPrefix && splitGraphemes(labelPart).length > 24)) {
      longBadges.push(labelPart.trim() || decoded);
    }
  }
  if (longBadges.length > 0) {
    issues.push({
      id: 'long-badge-name',
      severity: 'warning',
      title: `${longBadges.length} long or cut badge label${longBadges.length === 1 ? '' : 's'}`,
      detail: `Example: "${longBadges[0]}". Set a shorter badge name (max 24 chars) in the Data tab.`,
      fixLabel: 'Edit Short Names',
      fixAction: 'focus-data-tab',
    });
  }

  // 10. Low text contrast check (WCAG AA 4.5:1 on active card/canvas background)
  const cardRatio = contrastRatio(doc.palette.text, doc.palette.cardBg);
  const canvasRatio = contrastRatio(doc.palette.text, doc.palette.canvasBg);
  const worstRatio = Math.min(cardRatio, canvasRatio);
  if (Number.isFinite(worstRatio) && worstRatio < 4.5) {
    issues.push({
      id: 'low-contrast',
      severity: 'warning',
      title: `Low text contrast (${worstRatio.toFixed(1)}:1)`,
      detail: 'WCAG AA recommends at least 4.5:1 contrast between text and card background colors.',
    });
  }

  const counts: ProfileHealthCounts = { error: 0, warning: 0, info: 0 };
  let penalty = 0;
  for (const issue of issues) {
    counts[issue.severity] += 1;
    if (issue.severity === 'error') penalty += 25;
    else if (issue.severity === 'warning') penalty += 10;
    else penalty += 5;
  }
  const summaryParts: string[] = [];
  if (counts.error > 0) summaryParts.push(`${counts.error} ${counts.error === 1 ? 'error' : 'errors'}`);
  if (counts.warning > 0) summaryParts.push(`${counts.warning} ${counts.warning === 1 ? 'warning' : 'warnings'}`);
  if (counts.info > 0) summaryParts.push(`${counts.info} info`);
  const summary = summaryParts.length > 0 ? summaryParts.join(' · ') : 'All checks passed';

  const score = Math.max(0, 100 - penalty);
  const hasError = counts.error > 0;
  const status: ProfileHealthReport['status'] = hasError
    ? 'issues'
    : issues.length > 0
      ? 'needs-attention'
      : 'healthy';

  return { score, status, counts, summary, issues };
}
