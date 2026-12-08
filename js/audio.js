import { dbToGain } from './config.js';

// Salida estéreo con canales aislados: el tono y el ruido entran por entradas distintas del merger.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.tone = null;
    this.noiseNode = null;
  }

  async init() {
    if (!this.ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iOS: suena con el switch de silencio
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.merger = this.ctx.createChannelMerger(2);
      this.merger.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  now() { return this.ctx.currentTime; }
  _ch(ear) { return ear === 'L' ? 0 : 1; }

  playTone({ ear, freq, delay, startDb, rateDb, maxDb }) {
    this.stopTone();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    const rampStart = t + delay;
    const secs = (maxDb - startDb) / rateDb;
    g.gain.setValueAtTime(dbToGain(startDb), rampStart);
    g.gain.exponentialRampToValueAtTime(dbToGain(maxDb), rampStart + secs); // dB/s constante
    g.gain.setValueAtTime(0, rampStart + secs + 0.02);
    osc.connect(g);
    g.connect(this.merger, 0, this._ch(ear));
    osc.start(t);
    this.tone = { osc, g };
  }

  stopTone() {
    if (!this.tone) return;
    const { osc, g } = this.tone;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.03);
    osc.stop(t + 0.05);
    this.tone = null;
  }

  setNoise(ear, db) {
    if (this.noiseNode) { try { this.noiseNode.src.stop(); } catch (e) { /* ya parado */ } this.noiseNode = null; }
    if (!ear) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = dbToGain(db);
    src.connect(g);
    g.connect(this.merger, 0, this._ch(ear));
    src.start();
    this.noiseNode = { src, g };
  }

  // Tono continuo de referencia para calibrar el volumen del dispositivo.
  playReference(db, freq = 1000) {
    this.stopAll();
    const osc = this.ctx.createOscillator();
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = dbToGain(db);
    osc.connect(g);
    g.connect(this.merger, 0, 0);
    g.connect(this.merger, 0, 1);
    osc.start();
    this.ref = osc;
  }

  stopAll() {
    this.stopTone();
    this.setNoise(null);
    if (this.ref) { try { this.ref.stop(); } catch (e) { /* ya parado */ } this.ref = null; }
  }
}
