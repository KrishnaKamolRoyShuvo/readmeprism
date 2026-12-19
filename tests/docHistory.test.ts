import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRedo,
  canUndo,
  createDocHistory,
  pushDocHistory,
  redoDocHistory,
  undoDocHistory,
} from '../src/lib/docHistory';

test('docHistory handles push, undo, redo, branch truncation, and no-op dedupe', () => {
  let h = createDocHistory<{ name: string }>(30);
  let doc = { name: 'v0' };
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);

  // No-op snapshot is ignored
  h = pushDocHistory(h, doc, { name: 'v0' });
  assert.equal(h.past.length, 0);

  // Push two edits
  const v1 = { name: 'v1' };
  h = pushDocHistory(h, doc, v1);
  doc = v1;

  const v2 = { name: 'v2' };
  h = pushDocHistory(h, doc, v2);
  doc = v2;
  assert.equal(h.past.length, 2);

  // Undo twice
  const u1 = undoDocHistory(h, doc)!;
  assert.deepEqual(u1.snapshot, { name: 'v1' });
  h = u1.history;
  doc = u1.snapshot;
  assert.equal(canRedo(h), true);

  // New edit after undo clears redo branch
  const v1b = { name: 'v1b' };
  h = pushDocHistory(h, doc, v1b);
  doc = v1b;
  assert.equal(canRedo(h), false);
  assert.deepEqual(h.past, [{ name: 'v0' }, { name: 'v1' }]);

  // Undo + Redo round-trip
  const u2 = undoDocHistory(h, doc)!;
  assert.deepEqual(u2.snapshot, { name: 'v1' });
  const r1 = redoDocHistory(u2.history, u2.snapshot)!;
  assert.deepEqual(r1.snapshot, { name: 'v1b' });
});

test('docHistory caps past stack at 30 steps', () => {
  let h = createDocHistory<{ step: number }>(30);
  let doc = { step: 0 };
  for (let i = 1; i <= 40; i += 1) {
    const next = { step: i };
    h = pushDocHistory(h, doc, next);
    doc = next;
  }
  assert.equal(h.past.length, 30);
  assert.deepEqual(h.past[0], { step: 10 });
  assert.deepEqual(h.past[29], { step: 39 });
});
