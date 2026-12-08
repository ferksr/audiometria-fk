import { FREQS, PHASES } from './config.js';

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Sesión -> { "fase|oído": { freq: nivelMedio } }
export function summarize(session) {
  const out = {};
  for (const ph of session.phases) {
    for (const ear of PHASES.find((p) => p.id === ph.phase).ears) {
      const key = `${ph.phase}|${ear}`;
      out[key] = {};
      for (const f of FREQS) {
        const v = ph.trials.filter((t) => t.ear === ear && t.freq === f && !t.invalid && t.level != null).map((t) => t.level);
        if (v.length) out[key][f] = mean(v);
      }
    }
  }
  return out;
}

// Promedio de varias sesiones (media de las medias por sesión).
export function averageSessions(sessions) {
  const acc = {};
  for (const s of sessions) {
    const sm = summarize(s);
    for (const [key, byF] of Object.entries(sm)) {
      acc[key] ??= {};
      for (const [f, v] of Object.entries(byF)) (acc[key][f] ??= []).push(v);
    }
  }
  const out = {};
  for (const [key, byF] of Object.entries(acc)) {
    out[key] = {};
    for (const [f, vs] of Object.entries(byF)) out[key][f] = mean(vs);
  }
  return out;
}

export function filterPeriod(sessions, days, now = Date.now()) {
  if (!days) return sessions;
  const from = now - days * 86400000;
  return sessions.filter((s) => s.startedAt >= from);
}

export function monthKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Un cuadro por mes con sesiones, en orden cronológico.
export function monthlyFrames(sessions) {
  const by = {};
  for (const s of sessions) (by[monthKey(s.startedAt)] ??= []).push(s);
  return Object.keys(by).sort().map((k) => ({ month: k, count: by[k].length, avg: averageSessions(by[k]) }));
}

export const sumErrors = (sessions) => sessions.reduce((a, s) => a + (s.errors || 0), 0);
