export class RollingBuffer {
  constructor(capacity) {
    if (!Number.isFinite(capacity) || capacity <= 0) {
      throw new Error("RollingBuffer capacity must be > 0");
    }
    this._cap = Math.floor(capacity);
    this._arr = new Array(this._cap);
    this._start = 0;
    this._size = 0;
  }

  capacity() {
    return this._cap;
  }

  size() {
    return this._size;
  }

  push(x) {
    const idx = (this._start + this._size) % this._cap;
    this._arr[idx] = x;
    if (this._size < this._cap) {
      this._size += 1;
    } else {
      // overwrite oldest
      this._start = (this._start + 1) % this._cap;
    }
  }

  clear() {
    this._arr = new Array(this._cap);
    this._start = 0;
    this._size = 0;
  }

  latest(n) {
    const take = Math.min(Math.max(0, n), this._size);
    const out = new Array(take);
    for (let i = 0; i < take; i += 1) {
      const srcIdx = (this._start + (this._size - take + i)) % this._cap;
      out[i] = this._arr[srcIdx];
    }
    return out;
  }
}

