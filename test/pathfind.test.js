import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../src/grid.js';
import { GENERATORS, build } from '../src/maze.js';
import { SOLVERS, solve, bfs, astar, dijkstra, greedy } from '../src/pathfind.js';
import { mulberry32 } from '../src/rng.js';

function isContiguous(grid, path) {
  for (let i = 1; i < path.length; i++) {
    const [px, py] = path[i - 1];
    const reachable = [...grid.passages(px, py)];
    const [cx, cy] = path[i];
    if (!reachable.some(([x, y]) => x === cx && y === cy)) return false;
  }
  return true;
}

test('every solver finds the unique path through a perfect maze', () => {
  for (const [key, { fn }] of Object.entries(GENERATORS)) {
    for (let seed = 1; seed <= 4; seed++) {
      const grid = new Grid(15, 15);
      build(fn, grid, mulberry32(seed));
      const start = [0, 0];
      const goal = [14, 14];
      for (const [name, solver] of Object.entries(SOLVERS)) {
        const { path, found } = solve(solver.fn, grid, start, goal);
        assert.ok(found, `${name} on ${key} seed ${seed}: no path found`);
        assert.deepEqual(path[0], start, `${name}: path must start at start`);
        assert.deepEqual(path.at(-1), goal, `${name}: path must end at goal`);
        assert.ok(
          isContiguous(grid, path),
          `${name} on ${key} seed ${seed}: path crosses a wall`
        );
      }
    }
  }
});

test('BFS, Dijkstra and A* agree on the optimal path length', () => {
  // In a perfect maze the path is unique, so all optimal searches must match.
  for (let seed = 1; seed <= 8; seed++) {
    const grid = new Grid(20, 20);
    build(GENERATORS.prim.fn, grid, mulberry32(seed));
    const start = [0, 0];
    const goal = [19, 19];
    const lb = solve(bfs, grid, start, goal).path.length;
    const ld = solve(dijkstra, grid, start, goal).path.length;
    const la = solve(astar, grid, start, goal).path.length;
    assert.equal(lb, ld, `seed ${seed}: BFS vs Dijkstra length`);
    assert.equal(lb, la, `seed ${seed}: BFS vs A* length`);
  }
});

test('on an open grid the shortest path equals the Manhattan distance', () => {
  const grid = new Grid(12, 8);
  grid.clearWalls(); // no internal walls: a wide-open room
  const start = [0, 0];
  const goal = [11, 7];
  const optimal = 11 + 7 + 1; // cells visited along a shortest monotone path
  for (const solver of [bfs, dijkstra, astar]) {
    const { path } = solve(solver, grid, start, goal);
    assert.equal(path.length, optimal);
  }
});

test('A* expands no more cells than Dijkstra on an open grid', () => {
  const grid = new Grid(30, 30);
  grid.clearWalls();
  const start = [0, 0];
  const goal = [29, 29];
  const da = solve(astar, grid, start, goal).order.length;
  const dd = solve(dijkstra, grid, start, goal).order.length;
  assert.ok(da <= dd, `A* (${da}) should not explore more than Dijkstra (${dd})`);
});

test('greedy finds a valid contiguous path even if not always shortest', () => {
  const grid = new Grid(18, 18);
  build(GENERATORS.kruskal.fn, grid, mulberry32(7));
  const { path, found } = solve(greedy, grid, [0, 0], [17, 17]);
  assert.ok(found);
  assert.ok(isContiguous(grid, path));
});

test('reports no path when start is walled off in a fresh grid', () => {
  const grid = new Grid(5, 5); // all walls up, nothing carved
  const { found, path } = solve(bfs, grid, [0, 0], [4, 4]);
  assert.equal(found, false);
  assert.deepEqual(path, []);
});
