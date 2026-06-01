import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../src/grid.js';
import { GENERATORS, build } from '../src/maze.js';
import { mulberry32 } from '../src/rng.js';

/** Count cells reachable from (0,0) by walking passages only. */
function reachableCount(grid) {
  const seen = new Uint8Array(grid.cols * grid.rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  let count = 0;
  while (stack.length) {
    const [x, y] = stack.pop();
    count++;
    for (const [nx, ny] of grid.passages(x, y)) {
      const ni = grid.index(nx, ny);
      if (!seen[ni]) {
        seen[ni] = 1;
        stack.push([nx, ny]);
      }
    }
  }
  return count;
}

const sizes = [
  [2, 2],
  [3, 5],
  [10, 10],
  [17, 9],
  [25, 25],
];

for (const [key, { fn }] of Object.entries(GENERATORS)) {
  test(`${key}: produces a perfect maze across sizes and seeds`, () => {
    for (const [cols, rows] of sizes) {
      for (let seed = 1; seed <= 6; seed++) {
        const grid = new Grid(cols, rows);
        build(fn, grid, mulberry32(seed));
        const cells = cols * rows;

        // 1. Every cell is reachable (fully connected).
        assert.equal(
          reachableCount(grid),
          cells,
          `${key} ${cols}x${rows} seed ${seed}: not fully connected`
        );

        // 2. A spanning tree over V cells has exactly V-1 edges (no loops).
        assert.equal(
          grid.edgeCount(),
          cells - 1,
          `${key} ${cols}x${rows} seed ${seed}: expected ${cells - 1} passages`
        );
      }
    }
  });
}

test('same seed yields identical mazes; different seeds differ', () => {
  const { fn } = GENERATORS['recursive-backtracker'];
  const a = new Grid(20, 20);
  const b = new Grid(20, 20);
  build(fn, a, mulberry32(99));
  build(fn, b, mulberry32(99));
  assert.deepEqual([...a.walls], [...b.walls], 'same seed must be reproducible');

  const c = new Grid(20, 20);
  build(fn, c, mulberry32(100));
  assert.notDeepEqual([...a.walls], [...c.walls], 'different seed should differ');
});
