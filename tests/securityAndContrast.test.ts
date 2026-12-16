import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeMarkdownLinkUrl,
  sanitizeHexColor,
  sanitizeHref,
  sanitizePalette,
  sanitizeSvgXml,
} from '../src/lib/sanitize';
import {
  contrastRatio,
  ensureContrastColor,
  pickReadableInk,
} from '../src/lib/colorContrast';
import type { StudioPalette } from '../src/lib/layoutTypes';

test('sanitizeHref blocks dangerous schemes and normalizes safe web/mailto/hash URLs', () => {
  assert.equal(sanitizeHref('javascript:alert(1)'), '');
  assert.equal(sanitizeHref('  JaVaScRiPt:alert(1) '), '');
  assert.equal(sanitizeHref('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeHref('//evil.example.com/phish'), '');
  assert.equal(sanitizeHref('https://example.com/path\u0000\n'), 'https://example.com/path');

  assert.equal(sanitizeHref('example.dev/portfolio'), 'https://example.dev/portfolio');
  assert.equal(sanitizeHref('mailto:dev@example.com'), 'mailto:dev@example.com');
  assert.equal(
    sanitizeHref('mailto:dev@example.com', { allowMailto: false }),
    ''
  );
  assert.equal(sanitizeHref('#section-2', { allowHash: true }), '#section-2');
  assert.equal(sanitizeHref('#bad"click', { allowHash: true }), '');
});

test('escapeMarkdownLinkUrl percent-encodes parentheses and spaces', () => {
  const escaped = escapeMarkdownLinkUrl('https://example.com/my (cv).pdf');
  assert.equal(escaped, 'https://example.com/my%20%28cv%29.pdf');
  assert.equal(escapeMarkdownLinkUrl('javascript:alert(1)'), '');
});

test('sanitizeHexColor and sanitizePalette expand shorthand and clamp gradient angles', () => {
  assert.equal(sanitizeHexColor('#0af', '#000000'), '#00AAFF');
  assert.equal(sanitizeHexColor('#fff" onload="alert(1)', '#112233'), '#112233');

  const fallback: StudioPalette = {
    canvasBg: '#0D1117',
    cardBg: '#161B22',
    border: '#30363D',
    text: '#E6EDF3',
    muted: '#8B949E',
    primary: '#6366F1',
    accent: '#10B981',
    badgeLabelBg: '#1F2328',
    accentMode: 'gradient',
    gradientAngle: 135,
  };

  const sanitized = sanitizePalette(
    {
      primary: '#f0a',
      accent: 'not-a-color',
      gradientAngle: 999,
      accentMode: 'single',
    },
    fallback
  );

  assert.equal(sanitized.primary, '#FF00AA');
  assert.equal(sanitized.accent, '#10B981');
  assert.equal(sanitized.gradientAngle, 360);
  assert.equal(sanitized.accentMode, 'single');
});

test('sanitizeSvgXml strips executable tags and handlers while preserving valid SVG', () => {
  const dirty =
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><foreignObject><div>x</div></foreignObject><rect width="10" height="10" onclick="evil()" fill="#6366F1"/></svg>';
  const clean = sanitizeSvgXml(dirty);

  assert.equal(/<script/i.test(clean), false);
  assert.equal(/<foreignObject/i.test(clean), false);
  assert.equal(/onload=/i.test(clean), false);
  assert.equal(/onclick=/i.test(clean), false);
  assert.equal(clean.includes('<rect'), true);
});

test('WCAG contrast helpers maintain >= 4.5:1 legibility on dark and light surfaces', () => {
  assert.ok(contrastRatio('#000000', '#FFFFFF') >= 20.9);
  assert.equal(pickReadableInk('#FACC15'), '#0B0E14');
  assert.equal(pickReadableInk('#0D1117'), '#FFFFFF');

  const adjustedDark = ensureContrastColor('#1E293B', '#0D1117', 4.5);
  assert.ok(contrastRatio(adjustedDark, '#0D1117') >= 4.5);

  const adjustedLight = ensureContrastColor('#E5E7EB', '#FFFFFF', 4.5);
  assert.ok(contrastRatio(adjustedLight, '#FFFFFF') >= 4.5);
});
