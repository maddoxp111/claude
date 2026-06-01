import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid, N, E, S, W, ALL } from '../src/grid.js';

test('new grid is fully walled', () => {
  const g = new Grid(4, 3);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      for (const dir of [N, E, S, W]) assert.equal(g.hasWall(x, y, dir), true);
    }
  }
  assert.equal(g.edgeCount(), 0);
});

test('removing a wall is symmetric across the shared edge', () => {
  const g = new Grid(3, 3);
  g.removeWall(1, 1, E);
  assert.equal(g.hasWall(1, 1, E), false);
  assert.equal(g.hasWall(2, 1, W), false, 'neighbour wall must also drop');
  // Other walls untouched.
  assert.equal(g.hasWall(1, 1, N), true);
});

test('passages reflect removed walls', () => {
  const g = new Grid(3, 1);
  g.removeWall(0, 0, E);
  const fromZero = [...g.passages(0, 0)];
  assert.deepEqual(fromZero, [[1, 0]]);
  const fromOne = [...g.passages(1, 0)].sort();
  assert.deepEqual(fromOne, [[0, 0]]);
});

test('clearWalls opens every internal edge; edgeCount counts them', () => {
  const g = new Grid(3, 3);
  g.clearWalls();
  // A fully-open 3x3 grid has 2*3 + 3*2 ... horizontal edges: 2 per row * 3 rows = 6,
  // vertical edges: 3 per col-gap * ... => 3 cols * 2 gaps = 6. Total 12.
  assert.equal(g.edgeCount(), 12);
  g.fill();
  assert.equal(g.edgeCount(), 0);
});

test('rejects degenerate dimensions', () => {
  assert.throws(() => new Grid(0, 5), RangeError);
  assert.throws(() => new Grid(5, -1), RangeError);
});

test('ALL mask is the union of the four directions', () => {
  assert.equal(ALL, N | E | S | W);
});
