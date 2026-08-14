/* ==========================================================================
   heap.js — Binary Min-Heap (priority queue)
   Used by Dijkstra to always pop the closest unvisited node in O(log n).
   ========================================================================== */

class MinHeap {
  constructor() {
    this.items = []; // { id, priority }
  }

  get size() { return this.items.length; }
  isEmpty() { return this.items.length === 0; }

  push(id, priority) {
    this.items.push({ id, priority });
    this._bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.isEmpty()) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._bubbleDown(0);
    }
    return top;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.items[parent].priority <= this.items[i].priority) break;
      [this.items[parent], this.items[i]] = [this.items[i], this.items[parent]];
      i = parent;
    }
  }

  _bubbleDown(i) {
    const n = this.items.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.items[l].priority < this.items[smallest].priority) smallest = l;
      if (r < n && this.items[r].priority < this.items[smallest].priority) smallest = r;
      if (smallest === i) break;
      [this.items[smallest], this.items[i]] = [this.items[i], this.items[smallest]];
      i = smallest;
    }
  }
}

window.MinHeap = MinHeap;
