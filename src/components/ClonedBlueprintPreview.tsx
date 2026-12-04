import {
  resolveDropdownValue,
  type BlueprintSectionKey,
  type ClonedBlueprint,
  type ProfileData,
} from '../lib/types';
import type { GeneratedBundle } from '../lib/svgEngine';
import {
  buildSkillBadgeUrl,
  buildSocialBadgeUrl,
  buildSocialBadges,
  categorizeSkillsForBlueprint,
  formatGreetingLine,
} from '../lib/blueprintEngine';
import { getGreetingFirstName } from '../lib/brandIcons';

interface ClonedBlueprintPreviewProps {
  profile: ProfileData;
  blueprint: ClonedBlueprint;
  bundle: GeneratedBundle;
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function stripHash(hex: string, fallback = '2F81F7'): string {
  const clean = hex.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

function splitBioSentences(bio: string): string[] {
  const clean = bio.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ClonedBlueprintPreview({
  profile,
  blueprint,
  bundle,
}: ClonedBlueprintPreviewProps) {
  const { palette } = blueprint;
  const displayName = profile.name.trim() || profile.username.trim() || 'Developer';
  const role =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Full-Stack Developer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const education = resolveDropdownValue(profile.educationPreset, profile.educationCustom);
  const firstName = getGreetingFirstName(profile.name, profile.username);
  const isCenter = blueprint.alignment === 'center';
  const isHeadingCenter = blueprint.headings.align === 'center';

  const renderHeading = (
    key: keyof ClonedBlueprint['headings']['emojis'],
    label: string
  ) => {
    const svgPath = `assets/cloned-heading-${key}.svg`;
    if (blueprint.headings.style === 'svg-bar' && bundle.assets[svgPath]) {
      return (
        <img
          src={svgToDataUri(bundle.assets[svgPath])}
          alt={label}
          className="w-full h-auto"
        />
      );
    }

    if (blueprint.headings.style === 'terminal-comment') {
      return (
        <div
          className={`font-mono text-xs font-bold pb-1 ${
            isHeadingCenter ? 'text-center' : 'text-left'
          }`}
          style={{
            color: palette.primary,
            borderBottom: blueprint.headings.showDivider
              ? `1px solid ${palette.border}`
              : 'none',
          }}
        >
          {`// ${label.toUpperCase()}`}
        </div>
      );
    }

    const emoji =
      blueprint.headings.style === 'emoji-markdown'
        ? (blueprint.headings.emojis[key] || '').trim()
        : '';

    return (
      <h2
        className={`text-base font-bold pb-1.5 flex items-center gap-1.5 ${
          isHeadingCenter ? 'justify-center text-center' : 'justify-start text-left'
        }`}
        style={{
          color: palette.text,
          borderBottom: blueprint.headings.showDivider
            ? `1px solid ${palette.border}`
            : 'none',
        }}
      >
        {emoji && <span>{emoji}</span>}
        <span>{label}</span>
      </h2>
    );
  };

  const renderSocialRow = () => {
    if (blueprint.socials.style === 'none') return null;
    const badges = buildSocialBadges(profile, blueprint);
    if (badges.length === 0) return null;

    const justifyClass = isCenter ? 'justify-center' : 'justify-start';

    if (blueprint.socials.style === 'text-links') {
      return (
        <div className={`flex flex-wrap items-center gap-2 text-xs font-semibold ${justifyClass}`}>
          {badges.map((b, idx) => (
            <span key={b.label} className="inline-flex items-center gap-2">
              {idx > 0 && <span style={{ color: palette.muted }}>·</span>}
              <a
                href={b.href}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: palette.primary }}
                className="hover:underline"
              >
                {b.label}
              </a>
            </span>
          ))}
        </div>
      );
    }

    const shieldStyle =
      blueprint.socials.style === 'shields-flat-square' ? 'flat-square' : 'for-the-badge';

    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${justifyClass}`}>
        {badges.map((b) => (
          <a
            key={b.label}
            href={b.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block"
          >
            <img
              src={buildSocialBadgeUrl(
                b,
                shieldStyle,
                palette.badgeLabelBg,
                blueprint.socials.colorMode,
                palette
              )}
              alt={b.label}
              className="h-[24px] w-auto"
            />
          </a>
        ))}
      </div>
    );
  };

  const renderCounterBadges = () => {
    const isMono = blueprint.socials.colorMode === 'monochrome-dark';
    const labelBg = isMono ? '0D1117' : stripHash(palette.badgeLabelBg, '161B22');
    const primary = isMono ? '22262C' : stripHash(palette.primary, '2F81F7');
    const accent = isMono ? '22262C' : stripHash(palette.accent, 'F59E0B');

    const followersUrl = `https://img.shields.io/badge/FOLLOWERS-${profile.followers}-${primary}?style=for-the-badge&logo=github&logoColor=white&labelColor=${labelBg}`;
    const starsUrl = `https://img.shields.io/badge/TOTAL%20STARS-${profile.totalStars}-${accent}?style=for-the-badge&logo=github&logoColor=white&labelColor=${labelBg}`;
    const reposUrl = `https://img.shields.io/badge/REPOSITORIES-${profile.publicRepos}-${primary}?style=for-the-badge&logo=git&logoColor=white&labelColor=${labelBg}`;

    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
        <img src={followersUrl} alt="Followers" className="h-[22px] w-auto" />
        <img src={starsUrl} alt="Total Stars" className="h-[22px] w-auto" />
        <img src={reposUrl} alt="Repositories" className="h-[22px] w-auto" />
      </div>
    );
  };

  let socialsRendered = false;

  const renderSection = (section: BlueprintSectionKey) => {
    if (section === 'header') {
      if (!profile.sections.banner) return null;

      if (
        (blueprint.header.style === 'svg-banner' ||
          blueprint.header.style === 'terminal-box' ||
          blueprint.header.style === 'artistic-monochrome' ||
          blueprint.header.style === 'artistic-cyber') &&
        bundle.assets['assets/cloned-banner.svg']
      ) {
        return (
          <div key="header">
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-banner.svg'])}
              alt={displayName}
              className="w-full h-auto rounded-lg"
            />
          </div>
        );
      }

      if (blueprint.header.style === 'minimal-title') {
        return (
          <div
            key="header"
            className={`space-y-1 py-1 ${isCenter ? 'text-center' : 'text-left'}`}
          >
            <h1 className="text-xl font-extrabold tracking-tight" style={{ color: palette.text }}>
              {displayName}
            </h1>
            {blueprint.header.showSubtitle && (
              <p className="text-xs font-semibold" style={{ color: palette.muted }}>
                {role}
              </p>
            )}
          </div>
        );
      }

      const greeting = formatGreetingLine(
        blueprint.header.greetingPrefix,
        displayName,
        blueprint.header.greetingEmoji
      );

      return (
        <div
          key="header"
          className={`space-y-1.5 py-2 ${isCenter ? 'text-center' : 'text-left'}`}
        >
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: palette.text }}>
            {greeting}
          </h1>
          {blueprint.header.showSubtitle && (
            <p
              className="text-xs font-semibold pb-2"
              style={{
                color: palette.text,
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              {role}
            </p>
          )}
        </div>
      );
    }

    if (section === 'socials') {
      const row = renderSocialRow();
      if (!row) return null;
      socialsRendered = true;
      return <div key="socials">{row}</div>;
    }

    if (section === 'about') {
      if (!profile.sections.about) return null;

      const sentences = splitBioSentences(profile.bio);
      const highlights: Array<{ emoji: string; label: string; value: string }> = [
        { emoji: '💻', label: 'Role:', value: role },
        profile.focusArea.trim()
          ? { emoji: '⚡', label: 'Core Focus:', value: profile.focusArea.trim() }
          : null,
        education ? { emoji: '🎓', label: 'Education:', value: education } : null,
        profile.location.trim()
          ? { emoji: '📍', label: 'Location:', value: profile.location.trim() }
          : null,
        status ? { emoji: '🚀', label: 'Current Status:', value: status } : null,
      ].filter((item): item is { emoji: string; label: string; value: string } => Boolean(item));

      return (
        <div key="about" className="space-y-2.5 pt-2">
          {renderHeading('about', 'About Me')}

          {blueprint.about.style === 'split-visual' ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-8 space-y-2 text-xs leading-relaxed" style={{ color: palette.text }}>
                <p>
                  {profile.bio.trim() ||
                    `Hello! I'm ${displayName}, a ${role.toLowerCase()} building clean, scalable software.`}
                </p>
                <ul className="space-y-1 list-none pl-0">
                  {highlights.map((item) => (
                    <li key={item.label}>
                      {item.emoji} <strong>{item.label}</strong> {item.value}
                    </li>
                  ))}
                </ul>
              </div>
              {bundle.assets['assets/cloned-about-visual.svg'] && (
                <div className="sm:col-span-4 flex justify-center">
                  <img
                    src={svgToDataUri(bundle.assets['assets/cloned-about-visual.svg'])}
                    alt="Developer Visual"
                    className="w-full max-w-[190px] h-auto rounded-lg"
                  />
                </div>
              )}
            </div>
          ) : blueprint.about.style === 'terminal-lines' ? (
            <pre
              className="rounded-lg p-3 font-mono text-[11px] leading-relaxed overflow-x-auto"
              style={{
                backgroundColor: palette.cardBg,
                border: `1px solid ${palette.border}`,
                color: palette.text,
              }}
            >
              {[
                `name     : ${displayName}`,
                `role     : ${role}`,
                profile.location.trim() ? `location : ${profile.location.trim()}` : '',
                profile.focusArea.trim() ? `focus    : ${profile.focusArea.trim()}` : '',
                status ? `status   : ${status}` : '',
              ]
                .filter(Boolean)
                .join('\n')}
            </pre>
          ) : blueprint.about.style === 'quote-card' ? (
            <blockquote
              className="pl-3 py-1 text-xs leading-relaxed"
              style={{
                borderLeft: `3px solid ${palette.primary}`,
                color: palette.muted,
              }}
            >
              {profile.bio.trim() ||
                `Hi, I'm ${firstName} — ${role} focused on building reliable, well-engineered software.`}
            </blockquote>
          ) : blueprint.about.style === 'paragraph' ? (
            <div className="space-y-1.5 text-xs leading-relaxed" style={{ color: palette.text }}>
              <p>
                {profile.bio.trim() ||
                  `Hi, I'm ${firstName}, a ${role.toLowerCase()} focused on clean architecture and scalable systems.`}
              </p>
              {status && (
                <p>
                  <strong>Current Focus:</strong> {status}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2 text-xs leading-relaxed" style={{ color: palette.text }}>
              {sentences.length > 0 && (
                <p className={blueprint.about.italicizeIntro ? 'italic' : ''}>
                  {sentences.slice(0, 2).join(' ')}
                </p>
              )}
              <ul
                className={
                  blueprint.about.useEmojiBullets
                    ? 'space-y-1 list-none pl-0'
                    : 'space-y-1 pl-4 list-disc'
                }
              >
                {highlights.map((item) => (
                  <li key={item.label}>
                    {blueprint.about.useEmojiBullets ? `${item.emoji} ` : ''}
                    <strong>{item.label}</strong> {item.value}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }

    if (section === 'skills') {
      if (!profile.sections.techStack) return null;
      const groups = categorizeSkillsForBlueprint(profile.skills, palette.primary);
      if (groups.length === 0) return null;

      const badgeHeightClass =
        blueprint.skills.badgeStyle === 'for-the-badge' ? 'h-[24px]' : 'h-[20px]';

      return (
        <div key="skills" className="space-y-2.5 pt-2">
          {renderHeading('skills', 'Technologies')}

          {blueprint.skills.style === 'icon-tiles' &&
          bundle.assets['assets/cloned-skill-tiles.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-skill-tiles.svg'])}
              alt="Technologies"
              className="w-full h-auto"
            />
          ) : blueprint.skills.style === 'icon-grid' &&
            bundle.assets['assets/cloned-skills.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-skills.svg'])}
              alt="Tech Stack"
              className="w-full h-auto"
            />
          ) : blueprint.skills.style === 'minimal-pills' ? (
            <div className="space-y-1.5 text-xs">
              {groups.map((group) => (
                <div key={group.category} className="flex flex-wrap items-center gap-1.5">
                  <strong style={{ color: palette.text }}>{group.category}:</strong>
                  {group.skills.map((skill) => (
                    <span
                      key={skill.label}
                      className="px-1.5 py-0.5 rounded font-mono text-[10.5px]"
                      style={{
                        backgroundColor: palette.cardBg,
                        border: `1px solid ${palette.border}`,
                        color: palette.text,
                      }}
                    >
                      {skill.label}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ) : blueprint.skills.style === 'shields-centered' ||
            blueprint.skills.style === 'shields-inline' ||
            !blueprint.skills.showCategoryHeaders ? (
            <div
              className={`flex flex-wrap items-center gap-1.5 ${
                blueprint.skills.style === 'shields-centered' || isHeadingCenter
                  ? 'justify-center'
                  : 'justify-start'
              }`}
            >
              {groups
                .flatMap((g) => g.skills)
                .map((skill) => (
                  <img
                    key={skill.label}
                    src={buildSkillBadgeUrl(
                      skill,
                      blueprint.skills.badgeStyle,
                      blueprint.skills.colorMode,
                      palette
                    )}
                    alt={skill.label}
                    className={`${badgeHeightClass} w-auto`}
                  />
                ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {groups.map((group) => (
                <div key={group.category} className="space-y-1.5">
                  <div className="text-xs font-bold" style={{ color: palette.text }}>
                    {group.category}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {group.skills.map((skill) => (
                      <img
                        key={skill.label}
                        src={buildSkillBadgeUrl(
                          skill,
                          blueprint.skills.badgeStyle,
                          blueprint.skills.colorMode,
                          palette
                        )}
                        alt={skill.label}
                        className={`${badgeHeightClass} w-auto`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (section === 'projects') {
      if (!profile.sections.projects || profile.projects.length === 0) return null;
      const featured = profile.projects.slice(0, Math.max(1, blueprint.projects.maxProjects));

      if (blueprint.projects.style === 'featured-table') {
        const headingTitle =
          featured.length === 1
            ? `Featured Project — ${featured[0].name}`
            : 'Featured Projects';
        const labelBg = stripHash(palette.badgeLabelBg, '161B22');
        const primaryHex = stripHash(palette.primary, '2F81F7');
        const accentHex = stripHash(palette.accent, 'F59E0B');

        return (
          <div key="projects" className="space-y-3 pt-2">
            {renderHeading('projects', headingTitle)}

            {featured.map((proj) => {
              const rows = [
                ['Stack', proj.stack || 'Full-Stack'],
                proj.category ? ['Category', proj.category] : null,
                proj.stars ? ['GitHub Stars', `★ ${proj.stars}`] : null,
                proj.demoUrl ? ['Live Deployment', proj.demoUrl] : null,
              ].filter((r): r is [string, string] => Boolean(r));

              return (
                <div key={proj.id} className="space-y-2">
                  {featured.length > 1 && (
                    <h3 className="text-sm font-bold" style={{ color: palette.text }}>
                      {proj.name}
                    </h3>
                  )}

                  {proj.description.trim() && (
                    <blockquote
                      className="pl-3 py-0.5 text-xs italic"
                      style={{
                        borderLeft: `3px solid ${palette.border}`,
                        color: palette.muted,
                      }}
                    >
                      {proj.description.trim()}
                    </blockquote>
                  )}

                  <div
                    className="rounded-lg overflow-hidden text-[11px]"
                    style={{ border: `1px solid ${palette.border}` }}
                  >
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr
                          style={{
                            backgroundColor: palette.cardBg,
                            borderBottom: `1px solid ${palette.border}`,
                            color: palette.muted,
                          }}
                        >
                          <th className="py-1.5 px-2.5 font-semibold w-28">Aspect</th>
                          <th className="py-1.5 px-2.5 font-semibold">Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(([k, v]) => (
                          <tr
                            key={k}
                            style={{ borderTop: `1px solid ${palette.border}` }}
                          >
                            <td className="py-1.5 px-2.5 font-bold" style={{ color: palette.text }}>
                              {k}
                            </td>
                            <td className="py-1.5 px-2.5" style={{ color: palette.text }}>
                              {v}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {blueprint.projects.showRepoBadges && (proj.url.trim() || proj.demoUrl.trim()) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {proj.url.trim() && (
                        <a
                          href={proj.url.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <img
                            src={`https://img.shields.io/badge/VIEW%20REPO-GITHUB-${labelBg}?style=for-the-badge&logo=github&logoColor=white&color=${primaryHex}`}
                            alt="View Repository"
                            className="h-[24px] w-auto"
                          />
                        </a>
                      )}
                      {proj.demoUrl.trim() && (
                        <a
                          href={proj.demoUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <img
                            src={`https://img.shields.io/badge/LIVE%20DEMO-OPEN-${labelBg}?style=for-the-badge&logo=vercel&logoColor=white&color=${accentHex}`}
                            alt="Live Demo"
                            className="h-[24px] w-auto"
                          />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      return (
        <div key="projects" className="space-y-2.5 pt-2">
          {renderHeading('projects', 'Featured Projects')}

          {blueprint.projects.style === 'cards-2col' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {featured.map((proj, idx) => {
                const svg = bundle.assets[`assets/cloned-project-${idx + 1}.svg`];
                if (!svg) return null;
                return (
                  <img
                    key={proj.id}
                    src={svgToDataUri(svg)}
                    alt={proj.name}
                    className="w-full h-auto rounded-lg"
                  />
                );
              })}
            </div>
          ) : blueprint.projects.style === 'markdown-table' ? (
            <div
              className="rounded-lg overflow-hidden text-[11px]"
              style={{ border: `1px solid ${palette.border}` }}
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    style={{
                      backgroundColor: palette.cardBg,
                      borderBottom: `1px solid ${palette.border}`,
                      color: palette.muted,
                    }}
                  >
                    <th className="py-1.5 px-2.5 font-semibold">Project</th>
                    <th className="py-1.5 px-2.5 font-semibold">Summary</th>
                    <th className="py-1.5 px-2.5 font-semibold">Stack</th>
                  </tr>
                </thead>
                <tbody>
                  {featured.map((p) => (
                    <tr
                      key={p.id}
                      style={{ borderTop: `1px solid ${palette.border}` }}
                    >
                      <td className="py-1.5 px-2.5 font-bold" style={{ color: palette.primary }}>
                        {p.name}
                      </td>
                      <td className="py-1.5 px-2.5" style={{ color: palette.text }}>
                        {p.description || 'Software project'}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono" style={{ color: palette.muted }}>
                        {p.stack || 'Open Source'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="space-y-1.5 pl-4 list-disc text-xs" style={{ color: palette.text }}>
              {featured.map((p) => (
                <li key={p.id}>
                  <strong style={{ color: palette.primary }}>{p.name}</strong> —{' '}
                  {p.description || 'Open-source project'}{' '}
                  <span className="font-mono text-[10.5px]" style={{ color: palette.muted }}>
                    ({p.stack || 'GitHub'})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    }

    if (section === 'journey') {
      if (!profile.sections.journey || profile.journey.length === 0) return null;
      return (
        <div key="journey" className="space-y-2 pt-2">
          {renderHeading('journey', 'Experience & Journey')}
          <ul className="space-y-1.5 pl-4 list-disc text-xs" style={{ color: palette.text }}>
            {profile.journey.slice(0, 4).map((j) => (
              <li key={j.id}>
                <strong>{[j.title, j.organization].filter(Boolean).join(' · ')}</strong>
                {j.period && (
                  <span className="italic" style={{ color: palette.muted }}>
                    {' '}
                    ({j.period})
                  </span>
                )}
                {j.detail && <span> — {j.detail}</span>}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (section === 'stats') {
      if (!profile.sections.stats || blueprint.stats.style === 'none') return null;
      const statsHeading =
        blueprint.stats.style === 'radar-and-bars' ? 'Languages and Activity' : 'Statistics';

      return (
        <div key="stats" className="space-y-2.5 pt-2">
          {renderHeading('stats', statsHeading)}

          {blueprint.stats.style === 'radar-and-bars' &&
          bundle.assets['assets/cloned-radar-bars.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-radar-bars.svg'])}
              alt="Languages and Activity"
              className="w-full h-auto"
            />
          ) : blueprint.stats.style === 'side-by-side-graph' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bundle.assets['assets/cloned-stats.svg'] && (
                  <img
                    src={svgToDataUri(bundle.assets['assets/cloned-stats.svg'])}
                    alt="GitHub Stats"
                    className="w-full h-auto"
                  />
                )}
                {bundle.assets['assets/cloned-streak.svg'] && (
                  <img
                    src={svgToDataUri(bundle.assets['assets/cloned-streak.svg'])}
                    alt="Activity Highlights"
                    className="w-full h-auto"
                  />
                )}
              </div>
              {bundle.assets['assets/cloned-contrib-graph.svg'] && (
                <img
                  src={svgToDataUri(bundle.assets['assets/cloned-contrib-graph.svg'])}
                  alt="Contribution Activity Graph"
                  className="w-full h-auto"
                />
              )}
            </div>
          ) : blueprint.stats.style === 'kpi-grid' && bundle.assets['assets/cloned-kpi.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-kpi.svg'])}
              alt="GitHub Metrics"
              className="w-full h-auto"
            />
          ) : blueprint.stats.style === 'compact-badges' ? (
            renderCounterBadges()
          ) : (
            <div className="flex flex-col items-center gap-2.5 pt-1">
              {bundle.assets['assets/cloned-streak.svg'] && (
                <img
                  src={svgToDataUri(bundle.assets['assets/cloned-streak.svg'])}
                  alt="Activity Highlights"
                  className="w-[88%] max-w-full h-auto"
                />
              )}
              {bundle.assets['assets/cloned-stats.svg'] && (
                <img
                  src={svgToDataUri(bundle.assets['assets/cloned-stats.svg'])}
                  alt="GitHub Stats"
                  className="w-[76%] max-w-full h-auto"
                />
              )}
              {bundle.assets['assets/cloned-langs.svg'] && (
                <img
                  src={svgToDataUri(bundle.assets['assets/cloned-langs.svg'])}
                  alt="Most Used Languages"
                  className="w-[64%] max-w-full h-auto"
                />
              )}
              {bundle.assets['assets/cloned-contrib-graph.svg'] && (
                <img
                  src={svgToDataUri(bundle.assets['assets/cloned-contrib-graph.svg'])}
                  alt="Contribution Activity Graph"
                  className="w-full h-auto"
                />
              )}
            </div>
          )}
        </div>
      );
    }

    if (section === 'footer') {
      const showBottomSocials =
        blueprint.socials.placement === 'bottom' ||
        (blueprint.socials.placement === 'both' && !socialsRendered);

      return (
        <div key="footer" className="space-y-2.5 pt-2">
          {showBottomSocials && renderSocialRow()}

          {blueprint.footer.style === 'cyber-banner' &&
          bundle.assets['assets/cloned-footer-cyber.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-footer-cyber.svg'])}
              alt="Footer Banner"
              className="w-full h-auto rounded-lg"
            />
          ) : blueprint.footer.style === 'wave-svg' && bundle.assets['assets/cloned-footer.svg'] ? (
            <img
              src={svgToDataUri(bundle.assets['assets/cloned-footer.svg'])}
              alt="Footer"
              className="w-full h-auto"
            />
          ) : blueprint.footer.style === 'counter-badges' ? (
            <>
              {renderCounterBadges()}
              <p className="text-center text-[10.5px] pt-1" style={{ color: palette.muted }}>
                {displayName} · {role}
              </p>
            </>
          ) : blueprint.footer.style === 'simple-text' ? (
            <div className="text-center space-y-1 pt-1">
              <p className="text-xs font-semibold" style={{ color: palette.text }}>
                {status || role}
              </p>
              <p className="font-mono text-[11px]" style={{ color: palette.primary }}>
                Back to top ↑
              </p>
            </div>
          ) : null}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-3">
      {blueprint.sectionOrder.map((section) => renderSection(section))}
    </div>
  );
}