import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, averageSessions, filterPeriod, monthlyFrames, sumErrors } from '../js/stats.js';

const mk = (startedAt, l1, errors = 0) => ({ startedAt, errors, phases: [{ phase: 1, trials: [
  { ear: 'L', freq: 1000, level: l1 }, { ear: 'L', freq: 1000, level: l1 - 2 }, { ear: 'R', freq: 1000, level: -20 }] }] });
const D = 86400000, NOW = Date.UTC(2026, 11, 8);

test('summarize promedia repeticiones por oído y frecuencia', () => {
  const s = summarize(mk(NOW, -40));
  assert.equal(s['1|L'][1000], -41); assert.equal(s['1|R'][1000], -20);
});
test('summarize ignora estímulos inválidos y sesiones parciales funcionan', () => {
  const s = { startedAt: NOW, errors: 1, phases: [{ phase: 2, trials: [
    { ear: 'L', freq: 1000, level: -30 }, { ear: 'L', freq: 1000, level: null, invalid: true }, { ear: 'L', freq: 2000, level: null, invalid: true }] }] };
  const sm = summarize(s);
  assert.deepEqual(Object.keys(sm), ['2|L']); assert.equal(sm['2|L'][1000], -30); assert.equal(2000 in sm['2|L'], false);
  const avg = averageSessions([s, mk(NOW, -40)]);
  assert.equal(avg['2|L'][1000], -30); assert.equal(avg['1|L'][1000], -41);
});
test('averageSessions promedia entre sesiones', () => {
  const a = averageSessions([mk(NOW, -40), mk(NOW, -30)]);
  assert.equal(a['1|L'][1000], -36);
});
test('filterPeriod respeta el período y 0 es siempre', () => {
  const ss = [mk(NOW - 400 * D, -40), mk(NOW - 60 * D, -40), mk(NOW - 5 * D, -40)];
  assert.equal(filterPeriod(ss, 30, NOW).length, 1);
  assert.equal(filterPeriod(ss, 90, NOW).length, 2);
  assert.equal(filterPeriod(ss, 365, NOW).length, 2);
  assert.equal(filterPeriod(ss, 0, NOW).length, 3);
});
test('monthlyFrames agrupa por mes en orden', () => {
  const fr = monthlyFrames([mk(Date.UTC(2026, 5, 10, 12), -40), mk(Date.UTC(2026, 3, 10, 12), -30), mk(Date.UTC(2026, 5, 20, 12), -20)]);
  assert.deepEqual(fr.map((f) => [f.month, f.count]), [['2026-04', 1], ['2026-06', 2]]);
});
test('sumErrors suma errores generales', () => {
  assert.equal(sumErrors([mk(NOW, -40, 2), mk(NOW, -40, 3)]), 5);
});
