// A binary min-heap priority queue. Dijkstra and A* need to repeatedly pull the
// lowest-priority frontier node; a heap makes that O(log n) instead of O(n).

export class MinHeap {
  constructor() {
    /** @type {{item: any, priority: number}[]} */
    this.data = [];
  }

  get size() {
    return this.data.length;
  }

  isEmpty() {
    return this.data.length === 0;
  }

  push(item, priority) {
    const node = { item, priority };
    this.data.push(node);
    this._siftUp(this.data.length - 1);
  }

  pop() {
    const data = this.data;
    if (data.length === 0) return undefined;
    const top = data[0];
    const last = data.pop();
    if (data.length > 0) {
      data[0] = last;
      this._siftDown(0);
    }
    return top.item;
  }

  _siftUp(i) {
    const data = this.data;
    const node = data[i];
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (data[parent].priority <= node.priority) break;
      data[i] = data[parent];
      i = parent;
    }
    data[i] = node;
  }

  _siftDown(i) {
    const data = this.data;
    const n = data.length;
    const node = data[i];
    while (true) {
      const left = 2 * i + 1;
      const right = left + 1;
      let smallest = i;
      let smallestP = node.priority;
      if (left < n && data[left].priority < smallestP) {
        smallest = left;
        smallestP = data[left].priority;
      }
      if (right < n && data[right].priority < smallestP) {
        smallest = right;
      }
      if (smallest === i) break;
      data[i] = data[smallest];
      i = smallest;
    }
    data[i] = node;
  }
}
