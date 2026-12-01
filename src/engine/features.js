// Audio feature sampler: turns pre-computed 60fps FFT JSON into smooth per-frame metrics.
import { clamp, lerp } from './util.js';

export class Features {
  constructor(data) {
    this.data = data;
    this.fps = data.meta.fps;
    this.duration = data.meta.duration;
    this.bpm = data.bpm;
    this.t0 = data.grid.t0;
    this.period = data.grid.period;
    this.barSec = this.period * 4;
    this.nBands = data.meta.spectrumBands;
    this.nFrames = data.rms.length;
  }

  _lerpArr(arr, fi) {
    const i0 = Math.max(0, Math.min(this.nFrames - 1, Math.floor(fi)));
    const i1 = Math.min(this.nFrames - 1, i0 + 1);
    const frac = clamp(fi - i0);
    return lerp(arr[i0], arr[i1], frac);
  }

  sample(t) {
    const fi = t * this.fps;
    const i0 = Math.max(0, Math.min(this.nFrames - 1, Math.round(fi)));
    const beatFloat = (t - this.t0) / this.period;
    const beatIdx = Math.floor(beatFloat);
    const beatFrac = beatFloat - beatIdx;
    const beatInBar = ((beatIdx % 4) + 4) % 4;
    const barNum = Math.floor(beatIdx / 4) + 1;
    const beatPulse = Math.max(0, 1 - beatFrac * 2.8);

    const low = this._lerpArr(this.data.low, fi);
    const mid = this._lerpArr(this.data.mid, fi);
    const high = this._lerpArr(this.data.high, fi);
    const rms = this._lerpArr(this.data.rms, fi);

    const specOff = i0 * this.nBands;
    const specArr = this.data.spectrum;

    return {
      t,
      bpm: this.bpm,
      period: this.period,
      barSec: this.barSec,
      beatFloat,
      beatIdx,
      beatFrac,
      beatInBar,
      barNum,
      beatPulse,
      low,
      mid,
      high,
      rms,
      band: (b) => (specArr[specOff + Math.max(0, Math.min(this.nBands - 1, b))] || 0) / 255,
      nBands: this.nBands,
    };
  }
}
