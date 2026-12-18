import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWidgetNode,
  dropRowOntoTarget,
  moveRowToTarget,
  type LayoutRow,
} from '../src/lib/layoutTypes';

function makeRows(): LayoutRow[] {
  return [
    { id: 'r1', layout: 'full', slots: [createWidgetNode('hero', { id: 'w-hero' })] },
    { id: 'r2', layout: 'full', slots: [createWidgetNode('stats', { id: 'w-stats' })] },
    { id: 'r3', layout: 'full', slots: [createWidgetNode('streak', { id: 'w-streak' })] },
    { id: 'r4', layout: 'full', slots: [createWidgetNode('contrib-heatmap', { id: 'w-heat' })] },
  ];
}

test('moveRowToTarget reorders rows above and below cleanly without duplicates', () => {
  const rows = makeRows();

  const movedBelow = moveRowToTarget(rows, 'r1', 'r4', 'below');
  assert.deepEqual(movedBelow.map((r) => r.id), ['r2', 'r3', 'r4', 'r1']);

  const movedAbove = moveRowToTarget(rows, 'r4', 'r1', 'above');
  assert.deepEqual(movedAbove.map((r) => r.id), ['r4', 'r1', 'r2', 'r3']);

  const selfNoop = moveRowToTarget(rows, 'r2', 'r2', 'above');
  assert.deepEqual(selfNoop.map((r) => r.id), ['r1', 'r2', 'r3', 'r4']);
});

test('dropRowOntoTarget pairs two compatible single-slot rows into a 50-50 split row', () => {
  const rows = makeRows();
  const result = dropRowOntoTarget(rows, 'r3', 'r2', 'pair');

  assert.equal(result.error, undefined);
  assert.equal(result.rows.length, 3);
  const paired = result.rows.find((r) => r.id === 'r2')!;
  assert.equal(paired.layout, '50-50');
  assert.deepEqual(paired.slots.map((s) => s.id), ['w-stats', 'w-streak']);
});

test('dropRowOntoTarget rejects pairing full-width-only widgets or already-paired rows', () => {
  const rows = makeRows();

  const heroPair = dropRowOntoTarget(rows, 'r1', 'r2', 'pair');
  assert.ok(heroPair.error);
  assert.equal(heroPair.rows.length, 4);

  const heatPair = dropRowOntoTarget(rows, 'r2', 'r4', 'pair');
  assert.ok(heatPair.error);
  assert.equal(heatPair.rows.length, 4);

  const pairedOnce = dropRowOntoTarget(rows, 'r3', 'r2', 'pair').rows;
  const triplePair = dropRowOntoTarget(pairedOnce, 'r4', 'r2', 'pair');
  assert.ok(triplePair.error);
  assert.equal(triplePair.rows.length, 3);
});
