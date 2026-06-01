// Pathfinding algorithms over a carved maze. Each is a generator that yields
// every cell as it is visited (for animation) and *returns* a result object
// `{ path, order, found }` — read it from the final `it.next().value`, or via
// `const result = yield* algo(...)` when composing.
//
// In a perfect maze every passage has weight 1, so BFS, Dijkstra and A* all find
// the same shortest path; they differ in how many cells they explore to find it.

import { MinHeap } from './heap.js';

const manhattan = (x, y, goal) => Math.abs(x - goal[0]) + Math.abs(y - goal[1]);

function reconstruct(grid, prev, start, goal) {
  const startIdx = grid.index(start[0], start[1]);
  let i = grid.index(goal[0], goal[1]);
  if (i !== startIdx && prev[i] === -1) return [];
  const path = [];
  while (i !== -1) {
    path.push([i % grid.cols, Math.floor(i / grid.cols)]);
    if (i === startIdx) break;
    i = prev[i];
  }
  return path.reverse();
}

/** Breadth-first search. Explores in rings; optimal for unit weights. */
export function* bfs(grid, start, goal) {
  const n = grid.cols * grid.rows;
  const prev = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const order = [];
  const queue = [start];
  let head = 0;
  seen[grid.index(start[0], start[1])] = 1;

  while (head < queue.length) {
    const [x, y] = queue[head++];
    order.push([x, y]);
    yield { visit: [x, y] };
    if (x === goal[0] && y === goal[1]) {
      return { path: reconstruct(grid, prev, start, goal), order, found: true };
    }
    for (const [nx, ny] of grid.passages(x, y)) {
      const ni = grid.index(nx, ny);
      if (seen[ni]) continue;
      seen[ni] = 1;
      prev[ni] = grid.index(x, y);
      queue.push([nx, ny]);
    }
  }
  return { path: [], order, found: false };
}

// Shared core for Dijkstra (h = 0) and A* (h = Manhattan). With a min-heap
// keyed on g + h, A* funnels its search toward the goal and visits far fewer
// cells while still returning a provably shortest path.
function* bestFirst(grid, start, goal, h) {
  const n = grid.cols * grid.rows;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const order = [];
  const heap = new MinHeap();

  const si = grid.index(start[0], start[1]);
  dist[si] = 0;
  heap.push(start, h(start[0], start[1]));

  while (!heap.isEmpty()) {
    const [x, y] = heap.pop();
    const i = grid.index(x, y);
    if (done[i]) continue;
    done[i] = 1;
    order.push([x, y]);
    yield { visit: [x, y] };
    if (x === goal[0] && y === goal[1]) break;

    for (const [nx, ny] of grid.passages(x, y)) {
      const ni = grid.index(nx, ny);
      const nd = dist[i] + 1;
      if (nd < dist[ni]) {
        dist[ni] = nd;
        prev[ni] = i;
        heap.push([nx, ny], nd + h(nx, ny));
      }
    }
  }
  const found = done[grid.index(goal[0], goal[1])] === 1;
  return { path: found ? reconstruct(grid, prev, start, goal) : [], order, found };
}

/** Dijkstra's algorithm (uniform-cost search). */
export function* dijkstra(grid, start, goal) {
  return yield* bestFirst(grid, start, goal, () => 0);
}

/** A* search with the Manhattan-distance heuristic (admissible on a grid). */
export function* astar(grid, start, goal) {
  return yield* bestFirst(grid, start, goal, (x, y) => manhattan(x, y, goal));
}

/**
 * Greedy best-first search. Always heads toward the goal by heuristic alone.
 * Fast and often direct, but NOT guaranteed to find the shortest path.
 */
export function* greedy(grid, start, goal) {
  const n = grid.cols * grid.rows;
  const prev = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const order = [];
  const heap = new MinHeap();

  seen[grid.index(start[0], start[1])] = 1;
  heap.push(start, manhattan(start[0], start[1], goal));
  let found = false;

  while (!heap.isEmpty()) {
    const [x, y] = heap.pop();
    order.push([x, y]);
    yield { visit: [x, y] };
    if (x === goal[0] && y === goal[1]) {
      found = true;
      break;
    }
    for (const [nx, ny] of grid.passages(x, y)) {
      const ni = grid.index(nx, ny);
      if (seen[ni]) continue;
      seen[ni] = 1;
      prev[ni] = grid.index(x, y);
      heap.push([nx, ny], manhattan(nx, ny, goal));
    }
  }
  return { path: found ? reconstruct(grid, prev, start, goal) : [], order, found };
}

export const SOLVERS = {
  astar: { label: 'A* Search', fn: astar },
  dijkstra: { label: "Dijkstra's", fn: dijkstra },
  bfs: { label: 'Breadth-First Search', fn: bfs },
  greedy: { label: 'Greedy Best-First', fn: greedy },
};

/** Run a solver to completion and return its result object. */
export function solve(solverFn, grid, start, goal) {
  const it = solverFn(grid, start, goal);
  let step = it.next();
  while (!step.done) step = it.next();
  return step.value;
}
