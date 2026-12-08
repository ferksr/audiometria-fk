import {
  FREQS, REPS_PER_FREQ, START_DB, RATE_DB_S, DELAY_MIN_S, DELAY_MAX_S, GAP_S, NOISE_DB, PHASES,
} from './config.js';

export function shuffle(arr, rand = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildTrials(phaseId, rand = Math.random) {
  const phase = PHASES.find((p) => p.id === phaseId);
  const trials = [];
  for (const ear of phase.ears) {
    for (let r = 0; r < REPS_PER_FREQ; r++) for (const freq of FREQS) trials.push({ ear, freq });
  }
  return shuffle(trials, rand);
}

// Una corrida de fase. Se maneja con start(), press(side) y tick(); no usa timers propios.
// audio: { playTone, stopTone, setNoise, stopAll }. now(): segundos.
export class PhaseRun {
  constructor({ phaseId, audio, now, rand = Math.random }) {
    this.phase = PHASES.find((p) => p.id === phaseId);
    this.audio = audio;
    this.now = now;
    this.rand = rand;
    this.trials = buildTrials(phaseId, rand);
    this.results = [];
    this.errors = 0; // errores generales, no pertenecen a una nota
    this.index = -1;
    this.state = 'idle'; // idle | gap | delay | ramp | done
    this.cur = null;
  }

  get total() { return this.trials.length; }

  start() {
    this.audio.setNoise(this.phase.noise, NOISE_DB);
    this._gap(0.6);
  }

  _gap(seconds = GAP_S) {
    this.state = 'gap';
    this.gapEnd = this.now() + seconds;
  }

  _begin() {
    this.index += 1;
    if (this.index >= this.trials.length) {
      this.state = 'done';
      this.audio.stopAll();
      return;
    }
    const t = this.trials[this.index];
    const delay = DELAY_MIN_S + this.rand() * (DELAY_MAX_S - DELAY_MIN_S);
    const t0 = this.now();
    this.cur = { ...t, t0, rampStart: t0 + delay };
    this.state = 'delay';
    this.audio.playTone({ ear: t.ear, freq: t.freq, delay, startDb: START_DB, rateDb: RATE_DB_S, maxDb: 0 });
  }

  levelNow() {
    if (this.state !== 'ramp' && this.state !== 'delay') return null;
    return Math.min(0, START_DB + RATE_DB_S * (this.now() - this.cur.rampStart));
  }

  tick() {
    const t = this.now();
    if (this.state === 'gap' && t >= this.gapEnd) this._begin();
    if (this.state === 'delay' && t >= this.cur.rampStart) this.state = 'ramp';
    if (this.state === 'ramp' && START_DB + RATE_DB_S * (t - this.cur.rampStart) >= 0) {
      this._finish(0, true);
    }
    return this.state;
  }

  _finish(level, noResp, invalid = false) {
    this.audio.stopTone();
    this.results.push({ ear: this.cur.ear, freq: this.cur.freq, level, noResp, ...(invalid ? { invalid: true } : {}) });
    this.cur = null;
    this._gap();
  }

  // side: 'L' | 'R' | 'ANY' (fases 2 y 3 tienen un solo botón)
  press(side) {
    this.tick();
    if (this.state === 'delay') { this.errors += 1; return 'early'; }
    if (this.state !== 'ramp') {
      if (this.state === 'gap') { this.errors += 1; return 'early'; }
      return 'ignored';
    }
    if (side !== 'ANY' && side !== this.cur.ear) {
      this.errors += 1;
      this._finish(null, false, true); // se descarta el estímulo y se pasa al siguiente
      return 'wrong';
    }
    const level = Math.min(0, START_DB + RATE_DB_S * (this.now() - this.cur.rampStart));
    this._finish(level, false);
    return 'hit';
  }

  // Si la app queda en segundo plano, el estímulo en curso se repite.
  restartTrial() {
    if (this.state === 'delay' || this.state === 'ramp') {
      this.audio.stopTone();
      this.index -= 1;
      this.cur = null;
      this._gap(1.5);
    }
  }

  abort() { this.audio.stopAll(); this.state = 'done'; }
}
