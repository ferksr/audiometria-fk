import test from 'node:test';
import assert from 'node:assert/strict';
import { PhaseRun, buildTrials } from '../js/session.js';
import { FREQS, START_DB, RATE_DB_S, DELAY_MIN_S, DELAY_MAX_S } from '../js/config.js';

const mkAudio = () => ({ calls: [], playTone(a) { this.calls.push(['tone', a]); }, stopTone() { this.calls.push(['stop']); }, setNoise(e) { this.calls.push(['noise', e]); }, stopAll() { this.calls.push(['all']); } });
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function setup(phaseId, rand = seeded()) {
  let t = 0; const audio = mkAudio();
  const run = new PhaseRun({ phaseId, audio, now: () => t, rand });
  return { run, audio, adv: (s) => { t += s; run.tick(); }, get t() { return t; } };
}
// avanza hasta que empiece la rampa del estímulo actual
function toRamp(h) { while (h.run.state !== 'ramp') h.adv(0.05); }
function toTrial(h) { while (h.run.state === 'gap' || h.run.state === 'idle') h.adv(0.05); }

test('fase 1: 40 estímulos, 20 por oído, 2 por frecuencia', () => {
  const tr = buildTrials(1, seeded(7));
  assert.equal(tr.length, 40);
  for (const ear of ['L', 'R']) {
    const e = tr.filter((x) => x.ear === ear);
    assert.equal(e.length, 20);
    for (const f of FREQS) assert.equal(e.filter((x) => x.freq === f).length, 2);
  }
});
test('el orden es al azar (distinto con otra semilla)', () => {
  assert.notDeepEqual(buildTrials(1, seeded(1)), buildTrials(1, seeded(2)));
});
test('fases 2 y 3: 20 estímulos solo del oído que corresponde, ruido en el otro', () => {
  for (const [ph, ear, noise] of [[2, 'L', 'R'], [3, 'R', 'L']]) {
    const h = setup(ph); h.run.start();
    assert.ok(h.run.trials.every((x) => x.ear === ear) && h.run.total === 20);
    assert.deepEqual(h.audio.calls[0], ['noise', noise]);
  }
});
test('acierto registra el nivel según el tiempo de rampa', () => {
  const h = setup(1); h.run.start(); toRamp(h);
  const side = h.run.cur.ear; h.adv(5);
  const lvl = START_DB + RATE_DB_S * (h.t - h.run.cur.rampStart);
  assert.equal(h.run.press(side), 'hit');
  assert.ok(Math.abs(h.run.results[0].level - lvl) < 1e-9);
  assert.equal(h.run.errors, 0);
});
test('tocar antes del delay es error general y no cierra el estímulo', () => {
  const h = setup(1); h.run.start(); toTrial(h);
  assert.equal(h.run.state, 'delay');
  assert.equal(h.run.press('L'), 'early');
  assert.equal(h.run.errors, 1); assert.equal(h.run.results.length, 0); assert.equal(h.run.state, 'delay');
});
test('lado equivocado es error general, descarta el estímulo y pasa al siguiente', () => {
  const h = setup(1); h.run.start(); toRamp(h);
  const first = h.run.index, wrong = h.run.cur.ear === 'L' ? 'R' : 'L'; h.adv(1);
  assert.equal(h.run.press(wrong), 'wrong');
  assert.equal(h.run.errors, 1); assert.equal(h.run.state, 'gap');
  assert.equal(h.run.results.length, 1); assert.equal(h.run.results[0].invalid, true); assert.equal(h.run.results[0].level, null);
  toTrial(h); assert.equal(h.run.index, first + 1);
});
test('sin respuesta llega al tope (0 dB) y se marca', () => {
  const h = setup(2); h.run.start(); toRamp(h);
  h.adv(-START_DB / RATE_DB_S + 0.1);
  assert.equal(h.run.results[0].level, 0); assert.equal(h.run.results[0].noResp, true);
});
test('el delay está dentro del rango configurado', () => {
  const h = setup(1, seeded(3)); h.run.start();
  for (let i = 0; i < 6; i++) {
    toTrial(h); const d = h.run.cur.rampStart - h.run.cur.t0;
    assert.ok(d >= DELAY_MIN_S && d <= DELAY_MAX_S, `delay ${d}`);
    toRamp(h); h.run.press(h.run.cur.ear);
  }
});
test('la fase completa termina y apaga el audio', () => {
  const h = setup(2); h.run.start();
  let guard = 0;
  while (h.run.state !== 'done' && guard++ < 20000) { if (h.run.state === 'ramp') h.run.press('ANY'); h.adv(0.05); }
  assert.equal(h.run.state, 'done'); assert.equal(h.run.results.length, 20);
  assert.deepEqual(h.audio.calls.at(-1), ['all']);
});
test('restartTrial repite el estímulo sin guardar resultado', () => {
  const h = setup(1); h.run.start(); toRamp(h);
  const before = h.run.index; h.run.restartTrial();
  assert.equal(h.run.results.length, 0); toTrial(h); assert.equal(h.run.index, before);
});
