// The grid model. A maze is a grid of cells; every cell tracks which of its
// four walls are still standing. Generation algorithms carve passages by
// removing walls; solvers walk between cells that have no wall between them.

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
export const ALL = N | E | S | W;

export const DIRS = [N, E, S, W];

// The wall on the opposite side of a neighbour. Removing a wall always removes
// the matching wall on the adjacent cell so the passage is symmetric.
export const OPPOSITE = { [N]: S, [E]: W, [S]: N, [W]: E };

// Movement deltas for each direction.
export const DX = { [N]: 0, [E]: 1, [S]: 0, [W]: -1 };
export const DY = { [N]: -1, [E]: 0, [S]: 1, [W]: 0 };

export class Grid {
  /**
   * @param {number} cols number of columns
   * @param {number} rows number of rows
   */
  constructor(cols, rows) {
    if (cols < 1 || rows < 1) throw new RangeError('grid must be at least 1x1');
    this.cols = cols;
    this.rows = rows;
    // One byte per cell holding a bitmask of standing walls.
    this.walls = new Uint8Array(cols * rows).fill(ALL);
  }

  index(x, y) {
    return y * this.cols + x;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  hasWall(x, y, dir) {
    return (this.walls[this.index(x, y)] & dir) !== 0;
  }

  /** Remove the wall in `dir` from (x,y) and the matching wall on the neighbour. */
  removeWall(x, y, dir) {
    this.walls[this.index(x, y)] &= ~dir;
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    if (this.inBounds(nx, ny)) {
      this.walls[this.index(nx, ny)] &= ~OPPOSITE[dir];
    }
  }

  /** Add the wall in `dir` to (x,y) and the matching wall on the neighbour. */
  addWall(x, y, dir) {
    this.walls[this.index(x, y)] |= dir;
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    if (this.inBounds(nx, ny)) {
      this.walls[this.index(nx, ny)] |= OPPOSITE[dir];
    }
  }

  /** Reset to a fully-walled grid (every cell boxed in). */
  fill() {
    this.walls.fill(ALL);
  }

  /** Reset to a fully-open grid (no internal walls at all). */
  clearWalls() {
    this.walls.fill(0);
  }

  /** All in-bounds grid neighbours, regardless of walls. Yields [x, y, dir]. */
  *neighbours(x, y) {
    for (const dir of DIRS) {
      const nx = x + DX[dir];
      const ny = y + DY[dir];
      if (this.inBounds(nx, ny)) yield [nx, ny, dir];
    }
  }

  /** Neighbours reachable from (x,y) with no wall between. Yields [x, y]. */
  *passages(x, y) {
    for (const dir of DIRS) {
      if (this.hasWall(x, y, dir)) continue;
      const nx = x + DX[dir];
      const ny = y + DY[dir];
      if (this.inBounds(nx, ny)) yield [nx, ny];
    }
  }

  /**
   * Count distinct passages (removed internal walls) in the grid. A "perfect"
   * maze over V cells is a spanning tree and has exactly V - 1 passages.
   */
  edgeCount() {
    let count = 0;
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        // Only count East and South to avoid double-counting each passage.
        if (!this.hasWall(x, y, E) && this.inBounds(x + 1, y)) count++;
        if (!this.hasWall(x, y, S) && this.inBounds(x, y + 1)) count++;
      }
    }
    return count;
  }
}
