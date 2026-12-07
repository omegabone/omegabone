'use strict';
/*
 * The sound engine. It holds every stem, mixes them, and changes speed and pitch
 * independently. Speed change keeps the pitch; pitch change keeps the speed.
 * Runs inside the browser's audio thread. Also loadable in node for testing.
 */
class StretchEngine {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.N = 2048;        // frame length
    this.Hs = 1024;       // output hop (half a frame)
    this.delta = 512;     // how far to look for the best-matching frame
    this.dec = 4;         // matching uses every 4th sample
    this.win = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.N);
    this.stems = [];      // {L, R, gain}
    this.len = 0;
    this.pos = 0;         // where in the song the next frame is taken from
    this.nat = -1;        // where the previous frame would naturally continue
    this.speed = 1;       // stretch speed = tempo / pitch ratio
    this.ratio = 1;       // pitch ratio
    this.loopOn = false; this.loopA = 0; this.loopB = 0;
    this.olaL = new Float32Array(this.N); this.olaR = new Float32Array(this.N);
    this.fL = new Float32Array(this.N); this.fR = new Float32Array(this.N);
    this.cap = 1 << 15;
    this.qL = new Float32Array(this.cap); this.qR = new Float32Array(this.cap);
    this.qn = 0; this.rp = 1;
    this.tmpl = new Float32Array(this.N / this.dec);
    this.region = new Float32Array(this.N + 2 * this.delta);
    this.g = 0; this.gTarget = 0;   // play/pause fade
    this.ended = false;
  }

  load(stems, len) {
    this.stems = stems.map((s) => ({ L: s.L, R: s.R || s.L, gain: 1 }));
    this.len = len;
    this.seek(0);
    this.olaL.fill(0); this.olaR.fill(0);
    this.qn = 0; this.rp = 1;
    this.ended = false;
  }

  seek(p) {
    this.pos = Math.max(0, Math.min(this.len, p));
    this.nat = -1;
    this.ended = false;
  }

  setGains(g) { for (let i = 0; i < this.stems.length; i++) this.stems[i].gain = g[i] ?? 1; }

  mixFrame(start) {
    const N = this.N, fL = this.fL, fR = this.fR;
    fL.fill(0); fR.fill(0);
    const a = Math.max(0, -start), b = Math.min(N, this.len - start);
    for (const s of this.stems) {
      const g = s.gain;
      if (g === 0) continue;
      const L = s.L, R = s.R;
      for (let i = a; i < b; i++) { fL[i] += g * L[start + i]; fR[i] += g * R[start + i]; }
    }
  }

  // Mono mix of `count` samples from `start`, taking every `step`-th sample.
  mono(out, start, count, step) {
    out.fill(0, 0, count);
    for (const s of this.stems) {
      const g = s.gain;
      if (g === 0) continue;
      const L = s.L, R = s.R, len = this.len;
      for (let j = 0; j < count; j++) {
        const idx = start + j * step;
        if (idx >= 0 && idx < len) out[j] += g * (L[idx] + R[idx]);
      }
    }
  }

  // Find the frame near p that lines up best with where the last frame was heading.
  search(p, nat) {
    const dec = this.dec, M = this.N / dec, D = this.delta;
    const tmpl = this.tmpl, region = this.region;
    this.mono(tmpl, nat, M, dec);
    let te = 0;
    for (let j = 0; j < M; j++) te += tmpl[j] * tmpl[j];
    if (te < 1e-8) return p;
    const lo = p - D;
    this.mono(region, lo, this.N + 2 * D, 1);
    let best = -Infinity, bestD = D;
    for (let d = 0; d <= 2 * D; d++) {
      let c = 0, e = 0;
      for (let j = 0, k = d; j < M; j++, k += dec) { const v = region[k]; c += v * tmpl[j]; e += v * v; }
      const score = c / Math.sqrt(e + 1e-9);
      if (score > best) { best = score; bestD = d; }
    }
    return lo + bestD;
  }

  // Make the next Hs samples of time-stretched sound.
  step() {
    const N = this.N, Hs = this.Hs;
    const p = Math.round(this.pos);
    let sel;
    if (this.nat < 0) sel = p;
    else if (Math.abs(p - this.nat) <= 1) sel = this.nat;   // normal speed: exact copy
    else sel = this.search(p, this.nat);
    this.mixFrame(sel);
    const win = this.win, olaL = this.olaL, olaR = this.olaR, fL = this.fL, fR = this.fR;
    for (let i = 0; i < N; i++) { olaL[i] += fL[i] * win[i]; olaR[i] += fR[i] * win[i]; }
    if (this.qn + Hs > this.cap) {
      const k = Math.max(0, Math.floor(this.rp) - 1);
      this.qL.copyWithin(0, k, this.qn); this.qR.copyWithin(0, k, this.qn);
      this.qn -= k; this.rp -= k;
    }
    this.qL.set(olaL.subarray(0, Hs), this.qn); this.qR.set(olaR.subarray(0, Hs), this.qn);
    this.qn += Hs;
    olaL.copyWithin(0, Hs); olaL.fill(0, N - Hs);
    olaR.copyWithin(0, Hs); olaR.fill(0, N - Hs);
    this.nat = sel + Hs;
    this.pos += Hs * this.speed;
    if (this.loopOn && this.loopB > this.loopA + Hs) {
      if (this.pos >= this.loopB) {
        this.pos = this.loopA + ((this.pos - this.loopB) % (this.loopB - this.loopA));
        this.nat = -1;
      }
    } else if (this.pos >= this.len) {
      this.ended = true;
    }
  }

  // Fill n output samples. Returns false once the song has run out.
  render(outL, outR, n) {
    const qL = this.qL, qR = this.qR, ratio = this.ratio;
    for (let i = 0; i < n; i++) {
      if (this.g !== this.gTarget) {
        this.g += this.gTarget > this.g ? 1 / 256 : -1 / 256;
        if (Math.abs(this.g - this.gTarget) < 1 / 256) this.g = this.gTarget;
      }
      if (this.g === 0) { outL[i] = 0; outR[i] = 0; continue; }
      while (Math.floor(this.rp) + 2 >= this.qn) {
        if (this.ended) { this.g = 0; this.gTarget = 0; outL.fill(0, i, n); outR.fill(0, i, n); return false; }
        this.step();
      }
      const i0 = Math.floor(this.rp), t = this.rp - i0;
      let s;
      if (t === 0) { outL[i] = qL[i0] * this.g; outR[i] = qR[i0] * this.g; }
      else {
        let a = qL[i0 - 1], b = qL[i0], c = qL[i0 + 1], d = qL[i0 + 2];
        s = ((((0.5 * (d - a) + 1.5 * (b - c)) * t + (a - 2.5 * b + 2 * c - 0.5 * d)) * t + 0.5 * (c - a)) * t + b);
        outL[i] = s * this.g;
        a = qR[i0 - 1]; b = qR[i0]; c = qR[i0 + 1]; d = qR[i0 + 2];
        s = ((((0.5 * (d - a) + 1.5 * (b - c)) * t + (a - 2.5 * b + 2 * c - 0.5 * d)) * t + 0.5 * (c - a)) * t + b);
        outR[i] = s * this.g;
      }
      this.rp += ratio;
    }
    return true;
  }

  // The place in the song that is being heard right now.
  heard() {
    const waiting = Math.max(0, this.qn - this.rp) + this.Hs;
    let p = this.pos - waiting * this.speed;
    if (this.loopOn && this.loopB > this.loopA && p < this.loopA && this.pos >= this.loopA && this.pos - this.loopA < waiting * this.speed + 1) {
      p += this.loopB - this.loopA;
    }
    return Math.max(0, Math.min(this.len, p));
  }
}

if (typeof registerProcessor === 'function') {
  class EngineProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.e = new StretchEngine(sampleRate);
      this.tick = 0;
      this.port.onmessage = (ev) => {
        const m = ev.data, e = this.e;
        if (m.type === 'load') { e.load(m.stems, m.len); e.gTarget = 0; e.g = 0; this.port.postMessage({ type: 'loaded' }); }
        else if (m.type === 'params') { e.speed = m.speed; e.ratio = m.ratio; }
        else if (m.type === 'gains') e.setGains(m.gains);
        else if (m.type === 'play') { if (e.ended || e.pos >= e.len) e.seek(0); e.gTarget = 1; }
        else if (m.type === 'pause') e.gTarget = 0;
        else if (m.type === 'seek') e.seek(m.pos);
        else if (m.type === 'loop') { e.loopOn = m.on; e.loopA = m.a; e.loopB = m.b; }
      };
    }
    process(inputs, outputs) {
      const out = outputs[0], e = this.e;
      if (!e.len) return true;
      const alive = e.render(out[0], out[1] || out[0], out[0].length);
      if (!alive) this.port.postMessage({ type: 'ended' });
      if (++this.tick % 6 === 0) this.port.postMessage({ type: 'pos', pos: e.heard(), playing: e.gTarget === 1 });
      return true;
    }
  }
  registerProcessor('engine', EngineProcessor);
}
if (typeof module !== 'undefined') module.exports = { StretchEngine };
