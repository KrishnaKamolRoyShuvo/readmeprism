import { resolveDropdownValue, type ProfileData, type ProjectItem } from './types';

export interface GeneratedBundle {
  readmeMarkdown: string;
  assets: Record<string, string>;
}

const SILENT_ATTRIBUTION =
  'Crafted with ReadmePrism (https://krishnakamolroyshuvo.github.io/readmeprism/) by Krishna Kamol Roy Shuvo';

const SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  const joined = lines.join(' ');
  if (joined.length < text.replace(/\s+/g, ' ').trim().length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  }

  return lines;
}

function makeBannerSvg(profile: ProfileData): string {
  const { primary, accent, bannerBg, surface } = profile.theme;
  const name = escapeXml(profile.name.trim() || profile.username.trim() || 'Developer Name');
  const role = escapeXml(
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer'
  );
  const status = escapeXml(resolveDropdownValue(profile.statusPreset, profile.statusCustom));
  const location = escapeXml(profile.location.trim());

  const pillWidth = Math.min(430, Math.max(170, status.length * 7.2 + 44));
  const pillX = (900 - pillWidth) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="240" viewBox="0 0 900 240" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="bg-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${bannerBg}" />
      <stop offset="55%" stop-color="${surface}" />
      <stop offset="100%" stop-color="${bannerBg}" />
    </linearGradient>
    <linearGradient id="title-grad" x1="220" y1="60" x2="680" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="55%" stop-color="${primary}" />
      <stop offset="100%" stop-color="${accent}" />
    </linearGradient>
    <linearGradient id="border-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.55" />
      <stop offset="50%" stop-color="${accent}" stop-opacity="0.3" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0.55" />
    </linearGradient>
    <radialGradient id="orb-left" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(135 55) scale(230 140)">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.34" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="orb-right" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(770 190) scale(250 150)">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#FFFFFF" stroke-opacity="0.04" stroke-width="1" />
    </pattern>
  </defs>

  <rect x="1" y="1" width="898" height="238" rx="22" fill="url(#bg-grad)" stroke="url(#border-grad)" stroke-width="1.5" />
  <rect x="1" y="1" width="898" height="238" rx="22" fill="url(#grid)" />
  <rect x="1" y="1" width="898" height="238" rx="22" fill="url(#orb-left)" />
  <rect x="1" y="1" width="898" height="238" rx="22" fill="url(#orb-right)" />

  <rect x="24" y="20" width="852" height="200" rx="16" fill="#FFFFFF" fill-opacity="0.03" stroke="#FFFFFF" stroke-opacity="0.08" />

  <text x="450" y="92" text-anchor="middle" fill="url(#title-grad)" font-family="${SANS}" font-size="38" font-weight="800" letter-spacing="-0.5">
    ${name}
  </text>

  <text x="450" y="130" text-anchor="middle" fill="#E6EDF3" fill-opacity="0.92" font-family="${SANS}" font-size="16" font-weight="600">
    ${role}${location ? `  ·  ${location}` : ''}
  </text>

  ${
    status
      ? `<g>
    <rect x="${pillX}" y="156" width="${pillWidth}" height="34" rx="17" fill="${primary}" fill-opacity="0.14" stroke="${primary}" stroke-opacity="0.55" stroke-width="1.2" />
    <circle cx="${pillX + 20}" cy="173" r="4" fill="${accent}" />
    <text x="${pillX + pillWidth / 2 + 6}" y="173.5" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="${MONO}" font-size="12" font-weight="600">
      ${status}
    </text>
  </g>`
      : ''
  }
</svg>`;
}

function makePillButtonSvg(
  label: string,
  primary: string,
  accent: string,
  surface: string
): string {
  const safeLabel = escapeXml(label);
  const width = Math.max(128, Math.round(label.length * 8.2 + 48));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="38" viewBox="0 0 ${width} 38" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="pill-stroke" x1="0" y1="0" x2="${width}" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.85" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.75" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="${width - 2}" height="36" rx="18" fill="${surface}" stroke="url(#pill-stroke)" stroke-width="1.4" />
  <rect x="2" y="2" width="${width - 4}" height="17" rx="16" fill="#FFFFFF" fill-opacity="0.05" />
  <circle cx="18" cy="19" r="3.5" fill="${accent}" />
  <text x="${width / 2 + 5}" y="19.5" text-anchor="middle" dominant-baseline="central" fill="#E6EDF3" font-family="${MONO}" font-size="12.5" font-weight="600">
    ${safeLabel}
  </text>
</svg>`;
}

function makeFactsSvg(profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const education =
    resolveDropdownValue(profile.educationPreset, profile.educationCustom) || 'Software Engineering';
  const focus = profile.focusArea.trim() || profile.skills.slice(0, 3).join(', ') || 'Web & Systems';
  const loc = profile.location.trim() || 'Remote / Worldwide';

  const items = [
    { tag: 'FOCUS', val: focus },
    { tag: 'EDUCATION', val: education },
    { tag: 'BASED IN', val: loc },
  ];

  const colW = 286;
  const gap = 21;

  const cards = items
    .map((item, idx) => {
      const x = idx * (colW + gap);
      const safeVal = escapeXml(item.val.length > 32 ? `${item.val.slice(0, 31)}…` : item.val);
      return `<g transform="translate(${x} 0)">
    <rect x="0.75" y="0.75" width="${colW - 1.5}" height="74.5" rx="14" fill="${surface}" stroke="${primary}" stroke-opacity="0.28" stroke-width="1.2" />
    <rect x="1" y="1" width="${colW - 2}" height="32" rx="13" fill="#FFFFFF" fill-opacity="0.03" />
    <text x="18" y="27" fill="${idx === 1 ? accent : primary}" font-family="${MONO}" font-size="10.5" font-weight="700" letter-spacing="1.2">
      ${item.tag}
    </text>
    <text x="18" y="53" fill="#E6EDF3" font-family="${SANS}" font-size="13.5" font-weight="600">
      ${safeVal}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="76" viewBox="0 0 900 76" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <rect width="900" height="76" rx="16" fill="${bannerBg}" fill-opacity="0" />
  ${cards}
</svg>`;
}

function makeAboutSvg(profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const role = resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer';
  const fallbackBio = `Hi! I'm ${profile.name.trim() || profile.username.trim() || 'a developer'}, a ${role} focused on building fast, reliable, and user-friendly software.`;
  const lines = wrapText(profile.bio.trim() || fallbackBio, 96, 4);
  const height = Math.max(122, 74 + lines.length * 24);

  const textLines = lines
    .map(
      (line, idx) =>
        `<text x="28" y="${66 + idx * 24}" fill="#C9D1D9" font-family="${SANS}" font-size="14.5" font-weight="400">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="about-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${surface}" />
      <stop offset="100%" stop-color="${bannerBg}" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="898" height="${height - 2}" rx="18" fill="url(#about-bg)" stroke="${primary}" stroke-opacity="0.3" stroke-width="1.3" />
  <rect x="1" y="1" width="5" height="${height - 2}" rx="2.5" fill="${accent}" fill-opacity="0.85" />
  <text x="28" y="34" fill="${primary}" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    ABOUT ME
  </text>
  ${textLines}
</svg>`;
}

function makeStatsSvg(profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const metrics = [
    { label: 'PUBLIC REPOS', value: String(profile.publicRepos || profile.projects.length || 0) },
    { label: 'TOTAL STARS', value: String(profile.totalStars || 0) },
    { label: 'FOLLOWERS', value: String(profile.followers || 0) },
    { label: 'CORE SKILLS', value: String(profile.skills.length) },
  ];

  const cardW = 205;
  const gap = 16;
  const startX = 16;

  const boxes = metrics
    .map((m, i) => {
      const x = startX + i * (cardW + gap);
      const highlight = i % 2 === 0 ? primary : accent;
      return `<g transform="translate(${x} 20)">
    <rect width="${cardW}" height="74" rx="12" fill="#FFFFFF" fill-opacity="0.035" stroke="#FFFFFF" stroke-opacity="0.09" />
    <text x="18" y="27" fill="#8B949E" font-family="${MONO}" font-size="10.5" font-weight="700" letter-spacing="1.1">
      ${m.label}
    </text>
    <text x="18" y="57" fill="${highlight}" font-family="${SANS}" font-size="24" font-weight="800">
      ${escapeXml(m.value)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="114" viewBox="0 0 900 114" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stats-bg" x1="0" y1="0" x2="900" y2="114" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${bannerBg}" />
      <stop offset="100%" stop-color="${surface}" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="898" height="112" rx="18" fill="url(#stats-bg)" stroke="${primary}" stroke-opacity="0.28" stroke-width="1.3" />
  ${boxes}
</svg>`;
}

function makeTechStackSvg(profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const skills = profile.skills.length > 0 ? profile.skills : ['TypeScript', 'React', 'Node.js'];

  const padX = 28;
  const maxWidth = 900 - padX * 2;
  const pillH = 32;
  const gapX = 10;
  const gapY = 10;

  interface PlacedPill {
    label: string;
    x: number;
    y: number;
    w: number;
    useAccent: boolean;
  }

  const placed: PlacedPill[] = [];
  let cursorX = padX;
  let cursorY = 56;

  skills.forEach((skill, idx) => {
    const w = Math.max(76, Math.round(skill.length * 7.8 + 30));
    if (cursorX + w > padX + maxWidth && cursorX > padX) {
      cursorX = padX;
      cursorY += pillH + gapY;
    }
    placed.push({
      label: skill,
      x: cursorX,
      y: cursorY,
      w,
      useAccent: idx % 3 === 1,
    });
    cursorX += w + gapX;
  });

  const height = cursorY + pillH + 26;

  const pillNodes = placed
    .map((p) => {
      const stroke = p.useAccent ? accent : primary;
      return `<g transform="translate(${p.x} ${p.y})">
    <rect width="${p.w}" height="${pillH}" rx="10" fill="${stroke}" fill-opacity="0.12" stroke="${stroke}" stroke-opacity="0.45" stroke-width="1.1" />
    <text x="${p.w / 2}" y="${pillH / 2 + 0.5}" text-anchor="middle" dominant-baseline="central" fill="#E6EDF3" font-family="${MONO}" font-size="12" font-weight="600">
      ${escapeXml(p.label)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stack-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${surface}" />
      <stop offset="100%" stop-color="${bannerBg}" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="898" height="${height - 2}" rx="18" fill="url(#stack-bg)" stroke="${primary}" stroke-opacity="0.28" stroke-width="1.3" />
  <text x="28" y="34" fill="${primary}" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    TECH STACK &amp; TOOLS
  </text>
  ${pillNodes}
</svg>`;
}

function makeProjectCardSvg(project: ProjectItem, profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const title = escapeXml((project.name.trim() || 'Featured Project').slice(0, 32));
  const stack = escapeXml((project.stack.trim() || 'Open Source').slice(0, 36));
  const descLines = wrapText(
    project.description.trim() || 'Built and maintained on GitHub.',
    50,
    2
  );
  const starsBadge =
    typeof project.stars === 'number' && project.stars > 0 ? `★ ${project.stars}` : 'VIEW REPO →';

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="22" y="${74 + idx * 20}" fill="#9CA3AF" font-family="${SANS}" font-size="13">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="436" height="148" viewBox="0 0 436 148" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="proj-bg" x1="0" y1="0" x2="436" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${surface}" />
      <stop offset="100%" stop-color="${bannerBg}" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="434" height="146" rx="16" fill="url(#proj-bg)" stroke="${primary}" stroke-opacity="0.32" stroke-width="1.3" />
  <rect x="1" y="1" width="434" height="44" rx="15" fill="#FFFFFF" fill-opacity="0.025" />

  <circle cx="26" cy="29" r="4.5" fill="${accent}" />
  <text x="40" y="34" fill="#FFFFFF" font-family="${SANS}" font-size="16" font-weight="700">
    ${title}
  </text>

  ${descSvg}

  <line x1="22" y1="112" x2="414" y2="112" stroke="#FFFFFF" stroke-opacity="0.08" />
  <text x="22" y="132" fill="${primary}" font-family="${MONO}" font-size="11.5" font-weight="600">
    ${stack}
  </text>
  <text x="414" y="132" text-anchor="end" fill="${accent}" font-family="${MONO}" font-size="11.5" font-weight="700">
    ${escapeXml(starsBadge)}
  </text>
</svg>`;
}

function makeJourneySvg(profile: ProfileData): string {
  const { primary, accent, surface, bannerBg } = profile.theme;
  const items = profile.journey.filter((j) => j.title.trim() || j.organization.trim()).slice(0, 4);
  const rowH = 68;
  const height = 66 + items.length * rowH;

  const rows = items
    .map((item, idx) => {
      const y = 56 + idx * rowH;
      const heading = escapeXml(
        [item.title.trim(), item.organization.trim()].filter(Boolean).join(' · ').slice(0, 62)
      );
      const period = escapeXml(item.period.trim().slice(0, 22));
      const detail = escapeXml(item.detail.trim().slice(0, 92));
      return `<g transform="translate(0 ${y})">
    <circle cx="34" cy="14" r="5" fill="${idx === 0 ? accent : primary}" />
    ${
      idx < items.length - 1
        ? `<line x1="34" y1="22" x2="34" y2="${rowH + 6}" stroke="${primary}" stroke-opacity="0.3" stroke-width="1.5" />`
        : ''
    }
    <text x="54" y="18" fill="#FFFFFF" font-family="${SANS}" font-size="14.5" font-weight="700">
      ${heading}
    </text>
    ${
      period
        ? `<text x="872" y="18" text-anchor="end" fill="${accent}" font-family="${MONO}" font-size="11.5" font-weight="600">${period}</text>`
        : ''
    }
    <text x="54" y="40" fill="#9CA3AF" font-family="${SANS}" font-size="13">
      ${detail || 'Building software, collaborating across teams, and shipping clean solutions.'}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="journey-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${surface}" />
      <stop offset="100%" stop-color="${bannerBg}" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="898" height="${height - 2}" rx="18" fill="url(#journey-bg)" stroke="${primary}" stroke-opacity="0.28" stroke-width="1.3" />
  <text x="28" y="34" fill="${primary}" font-family="${MONO}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    EXPERIENCE &amp; JOURNEY
  </text>
  ${rows}
</svg>`;
}

export function generateReadmeBundle(profile: ProfileData): GeneratedBundle {
  const assets: Record<string, string> = {};
  const blocks: string[] = [];

  blocks.push(`<!-- ${SILENT_ATTRIBUTION} -->`);

  if (profile.sections.banner) {
    assets['assets/banner.svg'] = makeBannerSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/banner.svg" alt="${escapeXml(
        profile.name || profile.username || 'Profile'
      )} Banner" width="100%" />\n</p>`
    );
  }

  const linkDefs: Array<{ file: string; label: string; href: string }> = [];
  if (profile.portfolio.trim()) {
    linkDefs.push({ file: 'assets/btn-portfolio.svg', label: 'Portfolio', href: profile.portfolio.trim() });
  }
  if (profile.linkedin.trim()) {
    linkDefs.push({ file: 'assets/btn-linkedin.svg', label: 'LinkedIn', href: profile.linkedin.trim() });
  }
  if (profile.email.trim()) {
    const emailHref = profile.email.trim().startsWith('mailto:')
      ? profile.email.trim()
      : `mailto:${profile.email.trim()}`;
    linkDefs.push({ file: 'assets/btn-email.svg', label: 'Email Me', href: emailHref });
  }
  if (profile.twitter.trim()) {
    linkDefs.push({ file: 'assets/btn-x.svg', label: 'X / Twitter', href: profile.twitter.trim() });
  }

  if (linkDefs.length > 0) {
    const pillsMarkup = linkDefs
      .map((item) => {
        assets[item.file] = makePillButtonSvg(
          item.label,
          profile.theme.primary,
          profile.theme.accent,
          profile.theme.surface
        );
        return `  <a href="${item.href}" target="_blank" rel="noopener noreferrer"><img src="./${item.file}" alt="${item.label}" height="38" /></a>`;
      })
      .join('&nbsp;&nbsp;\n');

    blocks.push(`<p align="center">\n${pillsMarkup}\n</p>`);
  }

  if (profile.sections.quickFacts) {
    assets['assets/facts.svg'] = makeFactsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/facts.svg" alt="Quick Facts" width="100%" />\n</p>`
    );
  }

  if (profile.sections.about) {
    assets['assets/about.svg'] = makeAboutSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/about.svg" alt="About Me" width="100%" />\n</p>`
    );
  }

  if (profile.sections.stats) {
    assets['assets/stats.svg'] = makeStatsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/stats.svg" alt="GitHub Snapshot" width="100%" />\n</p>`
    );
  }

  const validProjects = profile.projects
    .filter((p) => p.name.trim() || p.description.trim())
    .slice(0, 4);

  if (profile.sections.projects && validProjects.length > 0) {
    const cardLinks = validProjects.map((proj, idx) => {
      const filename = `assets/project-${idx + 1}.svg`;
      assets[filename] = makeProjectCardSvg(proj, profile);
      const href =
        proj.url.trim() ||
        proj.demoUrl.trim() ||
        (profile.username ? `https://github.com/${profile.username}` : '#');
      return `<a href="${href}" target="_blank" rel="noopener noreferrer"><img src="./${filename}" alt="${escapeXml(
        proj.name || `Project ${idx + 1}`
      )}" width="48.5%" /></a>`;
    });

    const rows: string[] = [];
    for (let i = 0; i < cardLinks.length; i += 2) {
      const pair = cardLinks.slice(i, i + 2).join('&nbsp;&nbsp;\n  ');
      rows.push(`<p align="center">\n  ${pair}\n</p>`);
    }

    blocks.push(`### Featured Projects\n\n${rows.join('\n\n')}`);
  }

  if (profile.sections.techStack && profile.skills.length > 0) {
    assets['assets/tech-stack.svg'] = makeTechStackSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/tech-stack.svg" alt="Tech Stack" width="100%" />\n</p>`
    );
  }

  const validJourney = profile.journey.filter((j) => j.title.trim() || j.organization.trim());
  if (profile.sections.journey && validJourney.length > 0) {
    assets['assets/journey.svg'] = makeJourneySvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/journey.svg" alt="Experience and Journey" width="100%" />\n</p>`
    );
  }

  return {
    readmeMarkdown: `${blocks.join('\n\n')}\n`,
    assets,
  };
}