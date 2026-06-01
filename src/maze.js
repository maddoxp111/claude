// Maze generation algorithms. Each is a generator that mutates the grid in place
// and yields a small snapshot of "active" cells so the UI can animate the build.
// Exhaust the generator and you have a finished maze. The first three produce a
// "perfect" maze (a spanning tree: every cell reachable, exactly one path
// between any two cells). Recursive division does too, from the other direction.

import { N, E, S, W, DIRS, DX, DY } from './grid.js';
import { randInt, pick, shuffle } from './rng.js';

/**
 * Recursive backtracker (randomized depth-first search). Carves long, winding
 * corridors with relatively few branches — the classic "river-y" maze look.
 */
export function* recursiveBacktracker(grid, rng) {
  grid.fill();
  const visited = new Uint8Array(grid.cols * grid.rows);
  const start = [randInt(rng, grid.cols), randInt(rng, grid.rows)];
  visited[grid.index(start[0], start[1])] = 1;
  const stack = [start];

  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const candidates = [];
    for (const [nx, ny, dir] of grid.neighbours(x, y)) {
      if (!visited[grid.index(nx, ny)]) candidates.push([nx, ny, dir]);
    }
    if (candidates.length === 0) {
      stack.pop();
      yield { current: [x, y], frontier: stack };
      continue;
    }
    const [nx, ny, dir] = pick(rng, candidates);
    grid.removeWall(x, y, dir);
    visited[grid.index(nx, ny)] = 1;
    stack.push([nx, ny]);
    yield { current: [nx, ny], frontier: stack };
  }
}

/**
 * Randomized Prim's algorithm. Grows the maze outward from a seed cell, always
 * carving into a random frontier cell — yields a uniform, bushy, branchy maze.
 */
export function* prim(grid, rng) {
  grid.fill();
  const inMaze = new Uint8Array(grid.cols * grid.rows);
  const frontier = [];

  const addFrontier = (x, y) => {
    for (const [nx, ny, dir] of grid.neighbours(x, y)) {
      if (!inMaze[grid.index(nx, ny)]) frontier.push([x, y, dir, nx, ny]);
    }
  };

  const sx = randInt(rng, grid.cols);
  const sy = randInt(rng, grid.rows);
  inMaze[grid.index(sx, sy)] = 1;
  addFrontier(sx, sy);

  while (frontier.length > 0) {
    const i = randInt(rng, frontier.length);
    const [x, y, dir, nx, ny] = frontier[i];
    // Swap-remove for O(1) deletion.
    frontier[i] = frontier[frontier.length - 1];
    frontier.pop();
    if (inMaze[grid.index(nx, ny)]) continue;

    grid.removeWall(x, y, dir);
    inMaze[grid.index(nx, ny)] = 1;
    addFrontier(nx, ny);
    yield { current: [nx, ny], frontier: frontier.map((f) => [f[3], f[4]]) };
  }
}

/**
 * Randomized Kruskal's algorithm. Considers every internal wall in random order
 * and removes it whenever it joins two not-yet-connected regions (union–find).
 */
export function* kruskal(grid, rng) {
  grid.fill();
  const n = grid.cols * grid.rows;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;

  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]]; // path halving
      a = parent[a];
    }
    return a;
  };

  const edges = [];
  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.cols; x++) {
      if (x + 1 < grid.cols) edges.push([x, y, E]);
      if (y + 1 < grid.rows) edges.push([x, y, S]);
    }
  }
  shuffle(rng, edges);

  for (const [x, y, dir] of edges) {
    const a = find(grid.index(x, y));
    const b = find(grid.index(x + DX[dir], y + DY[dir]));
    if (a === b) continue;
    parent[a] = b;
    grid.removeWall(x, y, dir);
    yield { current: [x, y], edge: [x, y, dir] };
  }
}

/**
 * Recursive division. Starts from a fully-open room and recursively splits it
 * with a wall that has a single gap — produces clean, rectilinear chambers.
 */
export function* recursiveDivision(grid, rng) {
  grid.clearWalls();
  yield* divide(grid, rng, 0, 0, grid.cols, grid.rows);
}

function* divide(grid, rng, x, y, w, h) {
  if (w < 2 && h < 2) return;

  // A horizontal wall needs at least two rows; a vertical wall, two columns.
  // Bias toward splitting the longer axis so chambers stay roughly square.
  let horizontal;
  if (h < 2) horizontal = false;
  else if (w < 2) horizontal = true;
  else if (w < h) horizontal = true;
  else if (h < w) horizontal = false;
  else horizontal = rng() < 0.5;

  if (horizontal) {
    const wy = y + randInt(rng, h - 1); // boundary below row wy
    const gap = x + randInt(rng, w);
    for (let i = x; i < x + w; i++) {
      if (i !== gap) grid.addWall(i, wy, S);
    }
    yield { current: [gap, wy] };
    yield* divide(grid, rng, x, y, w, wy - y + 1);
    yield* divide(grid, rng, x, wy + 1, w, y + h - (wy + 1));
  } else {
    const wx = x + randInt(rng, w - 1); // boundary right of column wx
    const gap = y + randInt(rng, h);
    for (let j = y; j < y + h; j++) {
      if (j !== gap) grid.addWall(wx, j, E);
    }
    yield { current: [wx, gap] };
    yield* divide(grid, rng, x, y, wx - x + 1, h);
    yield* divide(grid, rng, wx + 1, y, x + w - (wx + 1), h);
  }
}

export const GENERATORS = {
  'recursive-backtracker': { label: 'Recursive Backtracker', fn: recursiveBacktracker },
  prim: { label: "Randomized Prim's", fn: prim },
  kruskal: { label: "Randomized Kruskal's", fn: kruskal },
  'recursive-division': { label: 'Recursive Division', fn: recursiveDivision },
};

/** Run a generator to completion, ignoring animation frames. */
export function build(genFn, grid, rng) {
  const it = genFn(grid, rng);
  while (!it.next().done) {
    /* drain */
  }
  return grid;
}
