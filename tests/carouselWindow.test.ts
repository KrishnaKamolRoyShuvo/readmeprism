import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWindowIndices,
  shuffleTemplates,
} from '../src/components/TemplateCoverflowCarousel';
import { STUDIO_TEMPLATES } from '../src/lib/studioTemplates';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('shuffleTemplates preserves all 54 unique template IDs and shuffles order deterministically', () => {
  const originalIds = STUDIO_TEMPLATES.map((t) => t.id);
  const shuffledA = shuffleTemplates(STUDIO_TEMPLATES, makeSeededRng(42));
  const shuffledB = shuffleTemplates(STUDIO_TEMPLATES, makeSeededRng(99));

  assert.equal(shuffledA.length, 54);
  assert.equal(new Set(shuffledA.map((t) => t.id)).size, 54);
  assert.deepEqual([...shuffledA.map((t) => t.id)].sort(), [...originalIds].sort());

  // Input array must not be mutated
  assert.deepEqual(STUDIO_TEMPLATES.map((t) => t.id), originalIds);

  // Order should genuinely differ from original and between seeds
  assert.notDeepEqual(shuffledA.map((t) => t.id), originalIds);
  assert.notDeepEqual(shuffledA.map((t) => t.id), shuffledB.map((t) => t.id));
});

test('getWindowIndices always returns strictly 5 unique wrapped slots including negative centers', () => {
  const testCenters = [-109, -54, -2, -1, 0, 1, 2, 27, 53, 54, 108];

  for (const center of testCenters) {
    const slots = getWindowIndices(center, 54, 2);
    assert.equal(slots.length, 5, `Expected 5 slots for center=${center}`);
    assert.deepEqual(
      slots.map((s) => s.offset),
      [-2, -1, 0, 1, 2],
      `Expected offsets -2..2 for center=${center}`
    );

    const uniqueDeck = new Set(slots.map((s) => s.deckIndex));
    assert.equal(uniqueDeck.size, 5, `Duplicate wrapped deck index for center=${center}`);

    for (const s of slots) {
      assert.ok(s.deckIndex >= 0 && s.deckIndex < 54, `Out of bounds index ${s.deckIndex}`);
    }
  }

  // Spot check wrap boundary around 0
  assert.deepEqual(
    getWindowIndices(0, 54, 2).map((s) => s.deckIndex),
    [52, 53, 0, 1, 2]
  );
  // Spot check negative drag center
  assert.deepEqual(
    getWindowIndices(-1, 54, 2).map((s) => s.deckIndex),
    [51, 52, 53, 0, 1]
  );
});
