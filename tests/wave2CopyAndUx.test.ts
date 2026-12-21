import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_TEMPLATES } from '../src/lib/studioTemplates';

const BANNED_TAGLINE_WORDS = [
  'caustic',
  'keplerian',
  'supercharge',
  'seamless',
  'flagship',
  'telemetry',
];

const BANNED_LEGACY_TITLES = new Set([
  'Mecha Systems',
  'Shield Cells',
  'Pet Attributes',
  'Reef Builds',
  'Reactor Output',
  'Active Targets',
  'Save File',
  'Inventory',
  'Box Office',
  'Atelier Craft',
]);

test('T17: all 39 templates have plain taglines ending with "Good for:" and zero banned buzzwords', () => {
  assert.equal(STUDIO_TEMPLATES.length, 39);
  for (const tpl of STUDIO_TEMPLATES) {
    assert.ok(
      tpl.tagline.includes('Good for:'),
      `Template "${tpl.id}" tagline missing "Good for:": ${tpl.tagline}`
    );
    const lower = tpl.tagline.toLowerCase();
    for (const banned of BANNED_TAGLINE_WORDS) {
      assert.ok(
        !lower.includes(banned),
        `Template "${tpl.id}" tagline contains banned buzzword "${banned}": ${tpl.tagline}`
      );
    }
  }
});

test('T13: templates do not use opaque legacy theme-only section titles', () => {
  for (const tpl of STUDIO_TEMPLATES) {
    const widgets = tpl.document.rows.flatMap((r) => r.slots);
    for (const w of widgets) {
      if (!w.title) continue;
      assert.ok(
        !BANNED_LEGACY_TITLES.has(w.title),
        `Template "${tpl.id}" widget "${w.id}" still uses legacy title "${w.title}"`
      );
    }
  }
});
