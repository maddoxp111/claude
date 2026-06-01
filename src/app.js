// Browser controller: wires the algorithm modules to a canvas and the controls.
// No framework, no build step — just ES modules the browser loads directly.

import { Grid, N, E, S, W } from './grid.js';
import { GENERATORS } from './maze.js';
import { SOLVERS } from './pathfind.js';
import { mulberry32 } from './rng.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const els = {
  generator: document.getElementById('generator'),
  solver: document.getElementById('solver'),
  density: document.getElementById('density'),
  densityVal: document.getElementById('densityVal'),
  speed: document.getElementById('speed'),
  speedVal: document.getElementById('speedVal'),
  generate: document.getElementById('generate'),
  solve: document.getElementById('solve'),
  stop: document.getElementById('stop'),
  status: document.getElementById('status'),
  visited: document.getElementById('visited'),
  pathlen: document.getElementById('pathlen'),
};

const COLOR = {
  bg: '#0a0d13',
  wall: '#36405a',
  active: '#fbbf24',
  frontier: 'rgba(79, 140, 255, 0.28)',
  path: '#34d399',
  start: '#22c55e',
  goal: '#f43f5e',
};

// ---- application state --------------------------------------------------

const state = {
  grid: null,
  cell: 24, // logical px per cell
  cols: 0,
  rows: 0,
  start: [0, 0],
  goal: [0, 0],
  phase: 'empty', // empty | generating | ready | solving | solved
  iterator: null, // active generation/solve generator
  highlight: [], // cells to flash this frame
  visitedRank: null, // Int32Array: exploration order per cell (-1 = unvisited)
  visitedMax: 0,
  path: [],
  raf: 0,
};

// ---- setup --------------------------------------------------------------

for (const [key, { label }] of Object.entries(GENERATORS)) {
  els.generator.append(new Option(label, key));
}
for (const [key, { label }] of Object.entries(SOLVERS)) {
  els.solver.append(new Option(label, key));
}

function fitGrid() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssWidth = canvas.clientWidth || 640;
  const cssHeight = Math.round(cssWidth * 0.66);
  state.cell = Number(els.density.value);
  state.cols = Math.max(2, Math.floor(cssWidth / state.cell));
  state.rows = Math.max(2, Math.floor(cssHeight / state.cell));

  // Size the backing store for crispness, then scale the context to CSS px.
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.height = cssHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function newGrid() {
  fitGrid();
  state.grid = new Grid(state.cols, state.rows);
  state.start = [0, 0];
  state.goal = [state.cols - 1, state.rows - 1];
  state.visitedRank = null;
  state.path = [];
  state.highlight = [];
}

// ---- rendering ----------------------------------------------------------

function originOffset() {
  // Centre the grid within the canvas if it doesn't divide evenly.
  const w = state.cols * state.cell;
  const h = state.rows * state.cell;
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.height / Math.min(window.devicePixelRatio || 1, 2);
  return [Math.floor((cssWidth - w) / 2), Math.floor((cssHeight - h) / 2)];
}

function render() {
  const { grid, cell } = state;
  const [ox, oy] = originOffset();
  const cssWidth = canvas.clientWidth;
  const cssHeight = canvas.height / Math.min(window.devicePixelRatio || 1, 2);

  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, cssWidth, cssHeight);
  if (!grid) return;

  // 1. Visited heat-map (during/after solving).
  if (state.visitedRank && state.visitedMax > 0) {
    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        const rank = state.visitedRank[grid.index(x, y)];
        if (rank < 0) continue;
        const t = rank / state.visitedMax;
        // sweep hue from indigo -> cyan as exploration progresses
        const hue = 222 + t * 70;
        ctx.fillStyle = `hsla(${hue}, 85%, 58%, 0.32)`;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }
  }

  // 2. Transient highlights (generation frontier / current cell).
  for (const [hx, hy, kind] of state.highlight) {
    ctx.fillStyle = kind === 'frontier' ? COLOR.frontier : COLOR.active;
    ctx.fillRect(ox + hx * cell, oy + hy * cell, cell, cell);
  }

  // 3. The solved path.
  if (state.path.length > 1) {
    ctx.strokeStyle = COLOR.path;
    ctx.lineWidth = Math.max(2, cell * 0.18);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.path.forEach(([x, y], i) => {
      const cx = ox + x * cell + cell / 2;
      const cy = oy + y * cell + cell / 2;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
  }

  // 4. Walls.
  ctx.strokeStyle = COLOR.wall;
  ctx.lineWidth = Math.max(1, cell * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (grid.hasWall(x, y, N)) line(px, py, px + cell, py);
      if (grid.hasWall(x, y, W)) line(px, py, px, py + cell);
      if (x === grid.cols - 1 && grid.hasWall(x, y, E))
        line(px + cell, py, px + cell, py + cell);
      if (y === grid.rows - 1 && grid.hasWall(x, y, S))
        line(px, py + cell, px + cell, py + cell);
    }
  }
  ctx.stroke();

  // 5. Start / goal markers.
  marker(state.start, COLOR.start, ox, oy);
  marker(state.goal, COLOR.goal, ox, oy);
}

function line(x1, y1, x2, y2) {
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

function marker([x, y], color, ox, oy) {
  const cell = state.cell;
  const cx = ox + x * cell + cell / 2;
  const cy = oy + y * cell + cell / 2;
  const r = Math.max(3, cell * 0.3);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
}

// ---- animation driver ---------------------------------------------------

function stepsPerFrame() {
  // Map the 1..100 speed slider to an exponential steps-per-frame curve.
  const v = Number(els.speed.value);
  return Math.max(1, Math.round(Math.pow(v / 100, 2.2) * 240));
}

function cancelLoop() {
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = 0;
  state.iterator = null;
}

function runGeneration() {
  cancelLoop();
  newGrid();
  state.phase = 'generating';
  state.visitedRank = null;
  state.path = [];
  setControls();

  const seed = (Math.random() * 2 ** 32) >>> 0;
  const { fn } = GENERATORS[els.generator.value];
  state.iterator = fn(state.grid, mulberry32(seed));

  const tick = () => {
    const budget = stepsPerFrame();
    let done = false;
    state.highlight = [];
    for (let i = 0; i < budget; i++) {
      const next = state.iterator.next();
      if (next.done) {
        done = true;
        break;
      }
      if (i === budget - 1) snapshotHighlights(next.value);
    }
    render();
    if (done) {
      state.phase = 'ready';
      state.highlight = [];
      render();
      setControls();
      return;
    }
    state.raf = requestAnimationFrame(tick);
  };
  tick();
}

function snapshotHighlights(value) {
  if (!value) return;
  const hi = [];
  if (Array.isArray(value.frontier)) {
    for (const [x, y] of value.frontier) hi.push([x, y, 'frontier']);
  }
  if (value.current) hi.push([value.current[0], value.current[1], 'active']);
  state.highlight = hi;
}

function runSolve() {
  if (state.phase !== 'ready' && state.phase !== 'solved') return;
  cancelLoop();
  state.phase = 'solving';
  state.path = [];
  state.visitedRank = new Int32Array(state.cols * state.rows).fill(-1);
  state.visitedMax = 0;
  state.highlight = [];
  setControls();

  const { fn } = SOLVERS[els.solver.value];
  state.iterator = fn(state.grid, state.start, state.goal);
  let result = null;

  const tick = () => {
    const budget = stepsPerFrame();
    let done = false;
    for (let i = 0; i < budget; i++) {
      const next = state.iterator.next();
      if (next.done) {
        result = next.value;
        done = true;
        break;
      }
      const [x, y] = next.value.visit;
      const idx = state.grid.index(x, y);
      if (state.visitedRank[idx] < 0) {
        state.visitedRank[idx] = state.visitedMax++;
      }
      state.highlight = [[x, y, 'active']];
    }
    els.visited.textContent = state.visitedMax;
    render();
    if (done) {
      state.path = result ? result.path : [];
      state.highlight = [];
      state.phase = 'solved';
      els.pathlen.textContent = state.path.length;
      els.status.textContent = result && result.found ? 'Solved' : 'No path';
      render();
      setControls();
      return;
    }
    state.raf = requestAnimationFrame(tick);
  };
  tick();
}

function stop() {
  cancelLoop();
  if (state.phase === 'generating') state.phase = 'empty';
  else if (state.phase === 'solving') state.phase = 'ready';
  state.highlight = [];
  render();
  setControls();
}

// ---- UI glue ------------------------------------------------------------

function setControls() {
  const busy = state.phase === 'generating' || state.phase === 'solving';
  els.generate.disabled = busy;
  els.solve.disabled = busy || !(state.phase === 'ready' || state.phase === 'solved');
  els.stop.disabled = !busy;
  els.density.disabled = busy;
  const labels = {
    empty: 'Ready to generate',
    generating: 'Generating…',
    ready: 'Maze ready — solve it',
    solving: 'Searching…',
    solved: els.status.textContent === 'No path' ? 'No path' : 'Solved',
  };
  if (state.phase !== 'solved') els.status.textContent = labels[state.phase];
  els.densityVal.textContent = `${state.cell}px`;
  els.speedVal.textContent = `${els.speed.value}%`;
}

// Move start (left) or goal (right) by clicking a cell; re-solve if already solved.
function cellFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const [ox, oy] = originOffset();
  const x = Math.floor((ev.clientX - rect.left - ox) / state.cell);
  const y = Math.floor((ev.clientY - rect.top - oy) / state.cell);
  if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return null;
  return [x, y];
}

function handlePlace(ev, isGoal) {
  if (state.phase !== 'ready' && state.phase !== 'solved') return;
  const cell = cellFromEvent(ev);
  if (!cell) return;
  if (isGoal) state.goal = cell;
  else state.start = cell;
  if (state.phase === 'solved') runSolve();
  else render();
}

canvas.addEventListener('click', (e) => handlePlace(e, false));
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  handlePlace(e, true);
});

els.generate.addEventListener('click', runGeneration);
els.solve.addEventListener('click', runSolve);
els.stop.addEventListener('click', stop);
els.speed.addEventListener('input', setControls);
els.density.addEventListener('input', () => {
  if (state.phase === 'generating' || state.phase === 'solving') return;
  newGrid();
  state.phase = 'empty';
  state.visitedRank = null;
  els.visited.textContent = '0';
  els.pathlen.textContent = '0';
  render();
  setControls();
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === 'g' || e.key === 'G') runGeneration();
  if (e.key === 's' || e.key === 'S') runSolve();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (state.phase === 'generating' || state.phase === 'solving') return;
    const hadMaze = state.phase === 'ready' || state.phase === 'solved';
    newGrid();
    state.phase = 'empty';
    if (hadMaze) runGeneration();
    else render();
    setControls();
  }, 150);
});

// ---- boot ---------------------------------------------------------------

newGrid();
render();
setControls();
runGeneration();
