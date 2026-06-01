# 🧭 Maze Lab

An interactive **maze generation & pathfinding visualizer** that runs entirely in
the browser. Generate a maze with one of four algorithms, then watch a
pathfinder solve it cell by cell — with a live heat-map of everywhere it looked.

No build step. No dependencies. No framework. Just ES modules a browser loads
directly, and a small algorithm core that's covered by tests.

## Run it

```bash
npm run serve      # serves on http://localhost:8080
```

…or just open `index.html` in any modern browser. (The bundled `server.js` only
exists to send ES modules with the right MIME type; it has zero dependencies.)

## Use it

- **Generate** builds a fresh maze with the selected algorithm.
- **Solve** runs the selected pathfinder, animating every cell it visits and
  then drawing the shortest path it found.
- **Left-click** moves the <span>🟢 start</span>; **right-click** moves the
  <span>🔴 goal</span>. If the maze is already solved, it re-solves instantly.
- **Cell size** and **Speed** sliders tune resolution and animation rate.
- Keyboard: <kbd>G</kbd> generate, <kbd>S</kbd> solve.

## What's inside

### Generation algorithms

| Algorithm | Character |
| --- | --- |
| **Recursive Backtracker** (randomized DFS) | long, winding corridors |
| **Randomized Prim's** | bushy, lots of short branches |
| **Randomized Kruskal's** (union–find) | uniform, no directional bias |
| **Recursive Division** | clean rectilinear chambers |

The first three carve passages out of a solid grid; recursive division starts
from an open room and adds walls. All four produce a **perfect maze** — a
spanning tree in which every cell is reachable and exactly one path connects any
two cells.

### Pathfinding algorithms

| Algorithm | Optimal? | Notes |
| --- | --- | --- |
| **A\*** (Manhattan heuristic) | ✅ | funnels toward the goal; explores the least |
| **Dijkstra** | ✅ | uniform-cost; A\* with a zero heuristic |
| **Breadth-First Search** | ✅ | explores in expanding rings |
| **Greedy Best-First** | ❌ | fast and direct, but can miss the shortest path |

## Architecture

Each module does one job and has no knowledge of the DOM, so the logic is
testable in plain Node:

```
src/
  rng.js        seedable PRNG (mulberry32) — makes generation reproducible
  grid.js       the maze model: cells, walls, passages
  heap.js       binary min-heap powering Dijkstra & A*
  maze.js       four generators (generators that yield animation frames)
  pathfind.js   four solvers (generators that yield visited cells)
  app.js        the only browser-aware file: canvas rendering + controls
```

Both the generators and solvers are JavaScript **generator functions**: they
`yield` a snapshot per step so the UI can animate them, and the solvers
`return` their `{ path, order, found }` result. The exact same code runs
unanimated in the test suite.

## Tests

The algorithm core is verified — not just "it runs", but that it's *correct*:

```bash
npm test
```

The suite (Node's built-in runner, no dependencies) checks, among other things:

- every generator yields a **perfect maze** (fully connected, exactly `V−1`
  passages) across many sizes and seeds;
- the min-heap preserves the heap property under thousands of randomized ops;
- BFS, Dijkstra and A\* always agree on the **shortest-path length**;
- on an open grid the shortest path equals the Manhattan distance, and A\*
  never explores more cells than Dijkstra;
- a walled-off goal correctly reports "no path".

## License

MIT
