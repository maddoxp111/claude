import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MinHeap } from '../src/heap.js';
import { mulberry32, randInt } from '../src/rng.js';

test('pops items in non-decreasing priority order', () => {
  const heap = new MinHeap();
  const priorities = [5, 3, 8, 1, 9, 2, 7, 4, 6, 0];
  priorities.forEach((p) => heap.push(`item-${p}`, p));
  const out = [];
  while (!heap.isEmpty()) out.push(heap.pop());
  assert.deepEqual(
    out,
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => `item-${p}`)
  );
});

test('empty heap behaves sanely', () => {
  const heap = new MinHeap();
  assert.equal(heap.size, 0);
  assert.equal(heap.isEmpty(), true);
  assert.equal(heap.pop(), undefined);
});

test('maintains heap property under randomized interleaved ops', () => {
  const rng = mulberry32(12345);
  const heap = new MinHeap();
  const reference = [];
  for (let op = 0; op < 5000; op++) {
    if (heap.isEmpty() || rng() < 0.6) {
      const p = randInt(rng, 1000);
      heap.push(p, p);
      reference.push(p);
    } else {
      reference.sort((a, b) => a - b);
      const expected = reference.shift();
      assert.equal(heap.pop(), expected);
    }
  }
  reference.sort((a, b) => a - b);
  const drained = [];
  while (!heap.isEmpty()) drained.push(heap.pop());
  assert.deepEqual(drained, reference);
});
