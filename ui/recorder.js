// Runs beside the screen: gathers the sound of the cassette player, half a second at a time, without missing a sample.
registerProcessor('caseta', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 24000; this.b = new Float32Array(this.n * 2); this.i = 0; }
  process([s]) {
    const l = s?.[0], r = s?.[1] || l, m = l ? l.length : 128; for (let k = 0; k < m; k++) { this.b[this.i++] = l ? l[k] : 0; this.b[this.i++] = l ? r[k] : 0; if (this.i === this.b.length) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(this.n * 2); this.i = 0; } } return true;
  }
});
