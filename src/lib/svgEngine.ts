import {
  FONT_PRESETS,
  resolveDropdownValue,
  type BorderStyle,
  type CornerRadiusStyle,
  type ProfileData,
  type ProjectItem,
} from './types';

export interface GeneratedBundle {
  readmeMarkdown: string;
  assets: Record<string, string>;
}

const SILENT_ATTRIBUTION =
  'Crafted with ReadmePrism (https://krishnakamolroyshuvo.github.io/readmeprism/) by Krishna Kamol Roy Shuvo';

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

interface ResolvedTokens {
  sans: string;
  mono: string;
  isLight: boolean;
  bg: string;
  surface: string;
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  dividerColor: string;
  radiusLg: number;
  radiusMd: number;
  pillRadius: number;
  borderStyle: BorderStyle;
  animated: boolean;
}

function getTokens(profile: ProfileData): ResolvedTokens {
  const font = FONT_PRESETS.find((f) => f.id === profile.design.fontId) ?? FONT_PRESETS[0];
  const isLight = profile.design.surfaceMode === 'light';

  const radiusMap: Record<CornerRadiusStyle, { lg: number; md: number; pill: number }> = {
    sharp: { lg: 4, md: 4, pill: 4 },
    rounded: { lg: 18, md: 12, pill: 18 },
    pill: { lg: 28, md: 18, pill: 19 },
  };
  const rad = radiusMap[profile.design.radius];

  const darkHexLooksLight = /^#(f|e|d)/i.test(profile.theme.bannerBg.trim());
  const bg = isLight
    ? darkHexLooksLight
      ? profile.theme.bannerBg
      : '#F6F8FA'
    : darkHexLooksLight
      ? '#090D16'
      : profile.theme.bannerBg;

  const surface = isLight
    ? /^#(f|e)/i.test(profile.theme.surface.trim())
      ? profile.theme.surface
      : '#FFFFFF'
    : /^#(f|e)/i.test(profile.theme.surface.trim())
      ? '#0F172A'
      : profile.theme.surface;

  return {
    sans: font.sans,
    mono: font.mono,
    isLight,
    bg,
    surface,
    titleColor: isLight ? '#1F2328' : '#FFFFFF',
    bodyColor: isLight ? '#32383F' : '#C9D1D9',
    mutedColor: isLight ? '#656D76' : '#8B949E',
    dividerColor: isLight ? 'rgba(31, 35, 40, 0.10)' : 'rgba(255, 255, 255, 0.08)',
    radiusLg: rad.lg,
    radiusMd: rad.md,
    pillRadius: rad.pill,
    borderStyle: profile.design.borderStyle,
    animated: profile.design.animated,
  };
}

function renderCardFrame(
  w: number,
  h: number,
  radius: number,
  fill: string,
  primary: string,
  tokens: ResolvedTokens,
  gradId?: string
): string {
  const { borderStyle, isLight } = tokens;

  if (borderStyle === 'brutalist') {
    const shadowColor = isLight ? '#1F2328' : primary;
    return `
  <rect x="6" y="6" width="${w - 7}" height="${h - 7}" rx="${radius}" fill="${shadowColor}" fill-opacity="${
      isLight ? '0.88' : '0.45'
    }" />
  <rect x="1" y="1" width="${w - 7}" height="${h - 7}" rx="${radius}" fill="${fill}" stroke="${
      isLight ? '#1F2328' : primary
    }" stroke-width="2.2" />`;
  }

  if (borderStyle === 'none') {
    return `<rect x="0" y="0" width="${w}" height="${h}" rx="${radius}" fill="${fill}" />`;
  }

  if (borderStyle === 'gradient' && gradId) {
    return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${radius}" fill="${fill}" stroke="url(#${gradId})" stroke-width="1.5" />`;
  }

  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${radius}" fill="${fill}" stroke="${primary}" stroke-opacity="${
    isLight ? '0.32' : '0.28'
  }" stroke-width="1.2" />`;
}

function makeBannerSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const { texture, headerAlign, templateId } = profile.design;

  const name = escapeXml(profile.name.trim() || profile.username.trim() || 'Developer Name');
  const role = escapeXml(
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer'
  );
  const status = escapeXml(resolveDropdownValue(profile.statusPreset, profile.statusCustom));
  const location = escapeXml(profile.location.trim());
  const handle = escapeXml((profile.username.trim() || 'developer').toLowerCase());

  const isTerminal = templateId === 'terminal-hacker';
  const isHud = templateId === 'cyberpunk-neon' || templateId === 'cad-blueprint';
  const isLeft = headerAlign === 'left' || isTerminal;
  const textX = isLeft ? 44 : 450;
  const textAnchor = isLeft ? 'start' : 'middle';

  const pillWidth = Math.min(430, Math.max(175, status.length * 7.2 + 46));
  const pillX = isLeft ? 44 : (900 - pillWidth) / 2;

  const patternStroke = t.isLight ? '#1F2328' : '#FFFFFF';
  const patternOpacity = t.isLight ? '0.055' : '0.045';

  let textureDefs = '';
  let textureOverlay = '';

  if (texture === 'grid') {
    textureDefs = `<pattern id="rp-tex" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${patternStroke}" stroke-opacity="${patternOpacity}" stroke-width="1" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'dots') {
    textureDefs = `<pattern id="rp-tex" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.2" fill="${patternStroke}" fill-opacity="${
        t.isLight ? '0.11' : '0.09'
      }" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'scanlines') {
    textureDefs = `<pattern id="rp-tex" width="6" height="6" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="6" y2="0" stroke="${primary}" stroke-opacity="0.11" stroke-width="1.5" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'orbs') {
    textureDefs = `<radialGradient id="orb-l" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(145 55) scale(240 145)">
      <stop offset="0%" stop-color="${primary}" stop-opacity="${t.isLight ? '0.18' : '0.32'}" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="orb-r" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(765 185) scale(250 150)">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${t.isLight ? '0.16' : '0.26'}" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#orb-l)" />
    <rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#orb-r)" />`;
  }

  // Template-specific signature decorative elements + SMIL animations
  let signatureArt = '';

  if (isTerminal) {
    // Terminal window bar + blinking CLI cursor
    const cursorX = Math.min(820, 44 + name.length * 22 + 12);
    signatureArt = `
  <line x1="2" y1="36" x2="898" y2="36" stroke="${primary}" stroke-opacity="0.25" />
  <circle cx="24" cy="19" r="5" fill="#EF4444" fill-opacity="0.85" />
  <circle cx="42" cy="19" r="5" fill="#F59E0B" fill-opacity="0.85" />
  <circle cx="60" cy="19" r="5" fill="#22C55E" fill-opacity="0.85" />
  <text x="82" y="23" fill="${t.mutedColor}" font-family="${t.mono}" font-size="11.5">zsh — ~/${handle}</text>
  <rect x="${cursorX}" y="72" width="14" height="32" rx="2" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0;1" dur="1.05s" repeatCount="indefinite" />'
        : ''
    }
  </rect>`;
  } else if (isHud) {
    // Technical HUD corner brackets + scanning line
    signatureArt = `
  <path d="M 18 42 L 18 18 L 42 18 M 858 18 L 882 18 L 882 42 M 18 198 L 18 222 L 42 222 M 858 222 L 882 222 L 882 198" stroke="${accent}" stroke-width="2" fill="none" />
  <text x="866" y="34" text-anchor="end" fill="${primary}" font-family="${t.mono}" font-size="10.5" letter-spacing="1.4">SYS.READY // ${handle.toUpperCase()}</text>`;
  } else {
    // Floating 3D Refractive Prism Emblem (right side when left-aligned, subtle balanced shards when centered)
    const prismGroup = isLeft
      ? `<g transform="translate(712, 46)">
    ${
      t.animated
        ? '<animateTransform attributeName="transform" type="translate" values="712 46; 712 38; 712 46" dur="4.8s" repeatCount="indefinite" />'
        : ''
    }
    <circle cx="68" cy="72" r="64" fill="${primary}" fill-opacity="${t.isLight ? '0.09' : '0.14'}" />
    <polygon points="18,118 64,22 66,80" fill="${primary}" fill-opacity="0.88" />
    <polygon points="22,123 68,87 120,123" fill="${primary}" fill-opacity="0.52" />
    <polygon points="70,23 72,80 123,116" fill="${accent}" fill-opacity="0.72" />
    <polygon points="98,20 124,44 98,44" fill="#FFFFFF" fill-opacity="${t.isLight ? '0.75' : '0.35'}" />
  </g>`
      : `<g opacity="0.55">
    <polygon points="74,56 96,38 92,68" fill="${primary}" fill-opacity="0.45">
      ${
        t.animated
          ? '<animateTransform attributeName="transform" type="translate" values="0 0; 0 -6; 0 0" dur="4.4s" repeatCount="indefinite" />'
          : ''
      }
    </polygon>
    <polygon points="814,174 838,152 832,186" fill="${accent}" fill-opacity="0.45">
      ${
        t.animated
          ? '<animateTransform attributeName="transform" type="translate" values="0 0; 0 6; 0 0" dur="5.1s" repeatCount="indefinite" />'
          : ''
      }
    </polygon>
  </g>`;

    signatureArt = prismGroup;
  }

  // Sweeping light sheen across the banner
  const sheenSvg = t.animated
    ? `<g clip-path="url(#banner-clip)" opacity="${t.isLight ? '0.35' : '0.18'}">
    <rect x="-180" y="0" width="120" height="240" fill="url(#sheen-grad)" transform="skewX(-20)">
      <animate attributeName="x" from="-180" to="1060" dur="5.6s" repeatCount="indefinite" />
    </rect>
  </g>`
    : '';

  const titleY = isTerminal ? 102 : 92;
  const roleY = isTerminal ? 136 : 130;
  const pillY = isTerminal ? 162 : 156;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="240" viewBox="0 0 900 240" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="bg-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bg}" />
      <stop offset="55%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="title-grad" x1="160" y1="60" x2="720" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.titleColor}" />
      <stop offset="55%" stop-color="${primary}" />
      <stop offset="100%" stop-color="${accent}" />
    </linearGradient>
    <linearGradient id="border-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.7" />
      <stop offset="50%" stop-color="${accent}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0.7" />
    </linearGradient>
    <linearGradient id="sheen-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.65" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>
    <clipPath id="banner-clip">
      <rect x="2" y="2" width="896" height="236" rx="${t.radiusLg}" />
    </clipPath>
    ${textureDefs}
  </defs>

  ${renderCardFrame(900, 240, t.radiusLg, 'url(#bg-grad)', primary, t, 'border-grad')}
  ${textureOverlay}
  ${signatureArt}
  ${sheenSvg}

  <text x="${textX}" y="${titleY}" text-anchor="${textAnchor}" fill="url(#title-grad)" font-family="${t.sans}" font-size="38" font-weight="800" letter-spacing="-0.5">
    ${isTerminal ? `&gt; ${name}` : name}
  </text>

  <text x="${textX}" y="${roleY}" text-anchor="${textAnchor}" fill="${t.bodyColor}" font-family="${t.sans}" font-size="16" font-weight="600">
    ${role}${location ? `  ·  ${location}` : ''}
  </text>

  ${
    status
      ? `<g>
    <rect x="${pillX}" y="${pillY}" width="${pillWidth}" height="34" rx="${t.pillRadius}" fill="${primary}" fill-opacity="${
          t.isLight ? '0.12' : '0.16'
        }" stroke="${primary}" stroke-opacity="0.58" stroke-width="1.2" />
    <circle cx="${pillX + 20}" cy="${pillY + 17}" r="4" fill="${accent}">
      ${
        t.animated
          ? '<animate attributeName="r" values="3.4;5.2;3.4" dur="2.2s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;0.45;1" dur="2.2s" repeatCount="indefinite" />'
          : ''
      }
    </circle>
    <text x="${pillX + pillWidth / 2 + 6}" y="${pillY + 17.5}" text-anchor="middle" dominant-baseline="central" fill="${
          t.titleColor
        }" font-family="${t.mono}" font-size="12" font-weight="600">
      ${status}
    </text>
  </g>`
      : ''
  }
</svg>`;
}

function makePillButtonSvg(label: string, profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const safeLabel = escapeXml(label);
  const width = Math.max(128, Math.round(label.length * 8.2 + 48));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="38" viewBox="0 0 ${width} 38" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="pill-stroke" x1="0" y1="0" x2="${width}" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.88" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.78" />
    </linearGradient>
  </defs>
  ${renderCardFrame(width, 38, t.pillRadius, t.surface, primary, t, 'pill-stroke')}
  <circle cx="18" cy="19" r="3.5" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0.4;1" dur="2.6s" repeatCount="indefinite" />'
        : ''
    }
  </circle>
  <text x="${width / 2 + 5}" y="19.5" text-anchor="middle" dominant-baseline="central" fill="${
    t.titleColor
  }" font-family="${t.mono}" font-size="12.5" font-weight="600">
    ${safeLabel}
  </text>
</svg>`;
}

function makeFactsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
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
      const badgeColor = idx === 1 ? accent : primary;
      return `<g transform="translate(${x} 0)">
    ${renderCardFrame(colW, 76, t.radiusMd, t.surface, primary, t)}
    <rect x="18" y="1" width="44" height="3" rx="1.5" fill="${badgeColor}" />
    <text x="18" y="28" fill="${badgeColor}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.2">
      ${item.tag}
    </text>
    <text x="18" y="54" fill="${t.titleColor}" font-family="${t.sans}" font-size="13.5" font-weight="600">
      ${safeVal}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="78" viewBox="0 0 900 78" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  ${cards}
</svg>`;
}

function makeAboutSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const role = resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer';
  const fallbackBio = `Hi! I'm ${profile.name.trim() || profile.username.trim() || 'a developer'}, a ${role} focused on building fast, reliable, and user-friendly software.`;
  const lines = wrapText(profile.bio.trim() || fallbackBio, 96, 4);
  const height = Math.max(122, 74 + lines.length * 24);

  const textLines = lines
    .map(
      (line, idx) =>
        `<text x="28" y="${66 + idx * 24}" fill="${t.bodyColor}" font-family="${t.sans}" font-size="14.5" font-weight="400">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="about-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="about-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.5" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderCardFrame(900, height, t.radiusLg, 'url(#about-bg)', primary, t, 'about-border')}
  <rect x="1" y="1" width="5" height="${height - 4}" rx="2.5" fill="${accent}" fill-opacity="0.9" />
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    ABOUT ME
  </text>
  ${textLines}
</svg>`;
}

function makeStatsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const metrics = [
    { label: 'PUBLIC REPOS', value: String(profile.publicRepos || profile.projects.length || 0) },
    { label: 'TOTAL STARS', value: String(profile.totalStars || 0) },
    { label: 'FOLLOWERS', value: String(profile.followers || 0) },
    { label: 'CORE SKILLS', value: String(profile.skills.length) },
  ];

  const cardW = 204;
  const gap = 16;
  const startX = 16;

  const boxes = metrics
    .map((m, i) => {
      const x = startX + i * (cardW + gap);
      const highlight = i % 2 === 0 ? primary : accent;
      return `<g transform="translate(${x} 19)">
    <rect width="${cardW}" height="74" rx="${t.radiusMd}" fill="${
        t.isLight ? '#000000' : '#FFFFFF'
      }" fill-opacity="${t.isLight ? '0.03' : '0.04'}" stroke="${t.dividerColor}" />
    <rect x="18" y="69" width="42" height="3" rx="1.5" fill="${highlight}" fill-opacity="0.85" />
    <text x="18" y="27" fill="${t.mutedColor}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.1">
      ${m.label}
    </text>
    <text x="18" y="56" fill="${highlight}" font-family="${t.sans}" font-size="24" font-weight="800">
      ${escapeXml(m.value)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="114" viewBox="0 0 900 114" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stats-bg" x1="0" y1="0" x2="900" y2="114" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bg}" />
      <stop offset="100%" stop-color="${t.surface}" />
    </linearGradient>
    <linearGradient id="stats-border" x1="0" y1="0" x2="900" y2="114" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderCardFrame(900, 114, t.radiusLg, 'url(#stats-bg)', primary, t, 'stats-border')}
  ${boxes}
</svg>`;
}

function makeTechStackSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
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

  const height = cursorY + pillH + 28;
  const badgeRadius = Math.min(16, t.radiusMd);

  const pillNodes = placed
    .map((p) => {
      const stroke = p.useAccent ? accent : primary;
      return `<g transform="translate(${p.x} ${p.y})">
    <rect width="${p.w}" height="${pillH}" rx="${badgeRadius}" fill="${stroke}" fill-opacity="${
        t.isLight ? '0.10' : '0.13'
      }" stroke="${stroke}" stroke-opacity="0.48" stroke-width="1.1" />
    <text x="${p.w / 2}" y="${pillH / 2 + 0.5}" text-anchor="middle" dominant-baseline="central" fill="${
        t.titleColor
      }" font-family="${t.mono}" font-size="12" font-weight="600">
      ${escapeXml(p.label)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stack-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="stack-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderCardFrame(900, height, t.radiusLg, 'url(#stack-bg)', primary, t, 'stack-border')}
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    TECH STACK &amp; TOOLS
  </text>
  ${pillNodes}
</svg>`;
}

function makeProjectCardSvg(project: ProjectItem, profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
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
        `<text x="22" y="${72 + idx * 20}" fill="${t.mutedColor}" font-family="${t.sans}" font-size="13">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="436" height="148" viewBox="0 0 436 148" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="proj-bg" x1="0" y1="0" x2="436" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="proj-border" x1="0" y1="0" x2="436" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.48" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderCardFrame(436, 148, t.radiusLg, 'url(#proj-bg)', primary, t, 'proj-border')}

  <circle cx="26" cy="29" r="4.5" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0.35;1" dur="2.8s" repeatCount="indefinite" />'
        : ''
    }
  </circle>
  <text x="40" y="34" fill="${t.titleColor}" font-family="${t.sans}" font-size="16" font-weight="700">
    ${title}
  </text>

  ${descSvg}

  <line x1="22" y1="110" x2="412" y2="110" stroke="${t.dividerColor}" />
  <text x="22" y="130" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="600">
    ${stack}
  </text>
  <text x="412" y="130" text-anchor="end" fill="${accent}" font-family="${t.mono}" font-size="11.5" font-weight="700">
    ${escapeXml(starsBadge)}
  </text>
</svg>`;
}

function makeJourneySvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const items = profile.journey.filter((j) => j.title.trim() || j.organization.trim()).slice(0, 4);
  const rowH = 68;
  const height = 68 + items.length * rowH;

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
    <text x="54" y="18" fill="${t.titleColor}" font-family="${t.sans}" font-size="14.5" font-weight="700">
      ${heading}
    </text>
    ${
      period
        ? `<text x="870" y="18" text-anchor="end" fill="${accent}" font-family="${t.mono}" font-size="11.5" font-weight="600">${period}</text>`
        : ''
    }
    <text x="54" y="40" fill="${t.mutedColor}" font-family="${t.sans}" font-size="13">
      ${detail || 'Building software, collaborating across teams, and shipping clean solutions.'}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="journey-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="journey-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderCardFrame(900, height, t.radiusLg, 'url(#journey-bg)', primary, t, 'journey-border')}
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    EXPERIENCE &amp; JOURNEY
  </text>
  ${rows}
</svg>`;
}

export function generateReadmeBundle(profile: ProfileData): GeneratedBundle {
  const assets: Record<string, string> = {};
  const blocks: string[] = [];
  const align = profile.design.headerAlign;

  blocks.push(`<!-- ${SILENT_ATTRIBUTION} -->`);

  // 1. Hero Banner (Animated SVG OR Custom GIF URL)
  if (profile.sections.banner) {
    const useCustomGif =
      profile.design.bannerMedia === 'custom-gif' &&
      /^https?:\/\/.+/i.test(profile.design.customBannerGifUrl.trim());

    if (useCustomGif) {
      const safeGifUrl = escapeXml(profile.design.customBannerGifUrl.trim());
      blocks.push(
        `<p align="${align}">\n  <img src="${safeGifUrl}" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )} Banner" width="100%" />\n</p>`
      );
    } else {
      assets['assets/banner.svg'] = makeBannerSvg(profile);
      blocks.push(
        `<p align="${align}">\n  <img src="./assets/banner.svg" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )} Banner" width="100%" />\n</p>`
      );
    }
  }

  // 2. Clickable Pill Buttons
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
        assets[item.file] = makePillButtonSvg(item.label, profile);
        return `  <a href="${item.href}" target="_blank" rel="noopener noreferrer"><img src="./${item.file}" alt="${item.label}" height="38" /></a>`;
      })
      .join('&nbsp;&nbsp;\n');

    blocks.push(`<p align="${align}">\n${pillsMarkup}\n</p>`);
  }

  // 3. Quick Facts
  if (profile.sections.quickFacts) {
    assets['assets/facts.svg'] = makeFactsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/facts.svg" alt="Quick Facts" width="100%" />\n</p>`
    );
  }

  // 4. About Card
  if (profile.sections.about) {
    assets['assets/about.svg'] = makeAboutSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/about.svg" alt="About Me" width="100%" />\n</p>`
    );
  }

  // 5. GitHub Stats Snapshot
  if (profile.sections.stats) {
    assets['assets/stats.svg'] = makeStatsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/stats.svg" alt="GitHub Snapshot" width="100%" />\n</p>`
    );
  }

  // 6. Featured Projects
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

  // 7. Tech Stack
  if (profile.sections.techStack && profile.skills.length > 0) {
    assets['assets/tech-stack.svg'] = makeTechStackSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/tech-stack.svg" alt="Tech Stack" width="100%" />\n</p>`
    );
  }

  // 8. Experience / Journey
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