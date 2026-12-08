import { PHASES, EAR_NAME, CALIBRATION_DB, RATE_DB_S, START_DB } from './config.js';
import { AudioEngine } from './audio.js';
import { PhaseRun } from './session.js';
import { saveSession, deleteSession, allSessions, exportJson, importJson } from './store.js';
import { summarize, averageSessions, filterPeriod, monthlyFrames, sumErrors } from './stats.js';
import { renderChart, lerpData } from './chart.js';

const app = document.getElementById('app');
const audio = new AudioEngine();
const C = { blue: '#6fa3e8', violet: '#a98be0', cyan: '#7fd3dc', crimson: '#e07a8f' };
const PERIODS = [[0, 'Siempre'], [30, '30 días'], [90, '90 días'], [365, '1 año']];
const fmtDate = (ts) => new Date(ts).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
const nErr = (n) => `${n} ${n === 1 ? 'error' : 'errores'}`;
const monthLabel = (k) => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }); };
let timer = null, run = null, cleanup = () => {};

function show(html, onMount) {
  cleanup(); cleanup = () => {};
  clearInterval(timer);
  app.innerHTML = html;
  window.scrollTo(0, 0);
  if (onMount) onMount();
}
const on = (sel, fn) => app.querySelector(sel).addEventListener('click', fn);

/* ---------- Inicio ---------- */
async function home() {
  const n = (await allSessions()).length;
  show(`
    <div class="stack"><h1>Audiometría</h1>
      <p class="muted">Una prueba auditiva exploratoria. Sirve para comparar tus mediciones en el tiempo.</p></div>
    <div class="note">No es una prueba clínica ni reemplaza un estudio con un profesional. Usá siempre el mismo auricular, en un lugar silencioso, y con el volumen del dispositivo en la misma posición. Los resultados quedan solo en este dispositivo.</div>
    <div class="grow"></div>
    <div class="stack">
      <button class="primary" id="start">Empezar</button>
      <button id="hist">Historial${n ? ` (${n})` : ''}</button>
    </div>`, () => { on('#start', chooser); on('#hist', history); });
}

/* ---------- Elegir qué hacer ---------- */
function chooser() {
  show(`
    <div class="stack"><h2>¿Qué querés hacer?</h2><p class="muted">Podés hacer la sesión completa o una sola fase. Las fases sueltas también entran en el historial.</p></div>
    <div class="stack">
      <button class="primary" data-ph="1,2,3">Sesión completa<br><span class="sub">Las 3 fases, alrededor de 7 minutos</span></button>
      <button data-ph="1">Fase 1: ambos oídos</button>
      <button data-ph="2">Fase 2: solo oído izquierdo</button>
      <button data-ph="3">Fase 3: solo oído derecho</button>
    </div>
    <div class="grow"></div>
    <button class="link" id="back">Volver</button>`,
  () => {
    app.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => calibration(b.dataset.ph.split(',').map(Number))));
    on('#back', home);
  });
}

/* ---------- Calibración ---------- */
function calibration(queue) {
  let playing = false;
  show(`
    <div class="stack"><h2>Volumen</h2>
      <p>Poné el volumen del dispositivo bajo y tocá Reproducir. Subilo de a poco hasta oír el tono suave pero claro, sin esfuerzo.</p>
      <p class="muted">Después no lo toques más. Para comparar entre mediciones, dejalo siempre en la misma posición.</p></div>
    <div class="grow"></div>
    <div class="stack"><button id="play">Reproducir</button><button class="primary" id="ok">Listo</button><button class="link" id="back">Volver</button></div>`,
  () => {
    on('#play', async () => {
      await audio.init();
      playing = !playing;
      if (playing) audio.playReference(CALIBRATION_DB); else audio.stopAll();
      app.querySelector('#play').textContent = playing ? 'Detener' : 'Reproducir';
    });
    on('#ok', async () => { await audio.init(); audio.stopAll(); const meas = { startedAt: Date.now(), phases: [], errors: 0, cfg: { rate: RATE_DB_S, start: START_DB } }; intro(queue[0], meas, queue.slice(1)); });
    on('#back', () => { audio.stopAll(); chooser(); });
    cleanup = () => audio.stopAll();
  });
}

/* ---------- Fases ---------- */
const INTRO = {
  1: ['Ambos oídos', 'Vas a oír sonidos suaves que van subiendo, en un oído o en el otro. Tocá el botón del lado donde lo escuchás, apenas lo percibas. A veces pasa un rato sin sonido: esperá a oírlo antes de tocar.'],
  2: ['Solo oído izquierdo', 'Ahora los sonidos llegan solo al oído izquierdo. En el derecho vas a oír ruido: ignoralo. Tocá «Lo escuché» apenas percibas el tono.'],
  3: ['Solo oído derecho', 'Igual que antes, pero ahora los sonidos llegan solo al oído derecho y el ruido va en el izquierdo. Tocá «Lo escuché» apenas percibas el tono.'],
};
function intro(phaseId, meas, queue = []) {
  const [title, text] = INTRO[phaseId];
  show(`
    <div class="stack"><span class="muted">Fase ${phaseId}</span><h2>${title}</h2><p>${text}</p></div>
    <div class="grow"></div>
    <div class="stack"><button class="primary" id="go">Empezar fase</button><button class="link" id="quit">Salir</button></div>`,
  () => { on('#go', () => phase(phaseId, meas, queue)); on('#quit', home); });
}

function phase(phaseId, meas, queue = []) {
  const p = PHASES.find((x) => x.id === phaseId);
  run = new PhaseRun({ phaseId, audio, now: () => audio.now() });
  const pads = phaseId === 1
    ? `<button class="pad L" data-side="L">Izquierdo</button><button class="pad R" data-side="R">Derecho</button>`
    : `<button class="pad A" data-side="ANY">Lo escuché</button>`;
  show(`<div class="stack test grow">
      <div class="progress"><i id="bar"></i></div>
      <div class="pads">${pads}</div>
      <button class="link" id="quit">Salir sin guardar</button></div>`,
  () => {
    const bar = app.querySelector('#bar');
    const press = (side) => run.press(side);
    app.querySelectorAll('.pad').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.side); }));
    const key = (e) => {
      if (e.repeat) return;
      if (phaseId === 1 && e.key === 'ArrowLeft') press('L');
      else if (phaseId === 1 && e.key === 'ArrowRight') press('R');
      else if (phaseId !== 1 && (e.key === ' ' || e.key === 'Enter')) press('ANY');
    };
    const vis = () => { if (document.hidden) run.restartTrial(); };
    document.addEventListener('keydown', key); document.addEventListener('visibilitychange', vis);
    on('#quit', () => { run.abort(); home(); });
    run.start();
    timer = setInterval(() => {
      const st = run.tick();
      bar.style.width = `${(Math.max(0, run.index) / run.total) * 100}%`;
      if (st === 'done') {
        meas.phases.push({ phase: phaseId, trials: run.results, errors: run.errors });
        meas.errors += run.errors;
        queue.length ? intro(queue[0], meas, queue.slice(1)) : finish(meas);
      }
    }, 30);
    cleanup = () => { document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis); run && run.abort(); };
  });
}

async function finish(meas) {
  meas.id = `m-${meas.startedAt}`;
  await saveSession(meas);
  results(meas);
}

/* ---------- Resultados ---------- */
// Solo se dibujan las fases que se hicieron en esta medición.
function earSeries(summary, avg, ear) {
  const noisePhase = ear === 'L' ? 2 : 3;
  const s = [];
  for (const [ph, color] of [[1, C.blue], [noisePhase, C.violet]]) {
    const key = `${ph}|${ear}`;
    if (!summary[key]) continue;
    if (avg && avg[key]) s.push({ color, dashed: true, data: avg[key] });
    s.push({ color, data: summary[key] });
  }
  return s;
}
const legend = (items) => `<div class="legend">${items.map(([c, t, d]) => `<span><i class="${d ? 'd' : ''}" style="border-color:${c}"></i>${t}</span>`).join('')}</div>`;
const earCard = (ear, id) => `<div class="card"><div class="bar" style="background:${ear === 'L' ? C.cyan : C.crimson}"></div><h3>Oído ${EAR_NAME[ear].toLowerCase()}</h3><svg class="chart" id="${id}" role="img" aria-label="Gráfico del oído ${EAR_NAME[ear].toLowerCase()}"></svg></div>`;

async function results(meas) {
  const all = (await allSessions()).filter((s) => s.id !== meas.id);
  let days = 0;
  show(`
    <div class="stack"><h1>Resultados</h1>
      <div class="card stat"><span>Errores generales</span><strong>${meas.errors}</strong></div></div>
    ${earCard('L', 'cL')}${earCard('R', 'cR')}
    <div class="stack">
      <div class="muted">Promedio de mediciones anteriores</div>
      <div class="seg" id="seg">${PERIODS.map(([d, t]) => `<button aria-pressed="${d === 0}" data-d="${d}">${t}</button>`).join('')}</div>
      <p class="muted" id="avgnote"></p>
      ${legend([[C.blue, 'Ambos oídos'], [C.violet, 'Un oído con ruido en el otro'], ['#9aa0aa', 'Discontinua: promedio anterior', true]])}
      <p class="muted">Más arriba es oír más bajito. Los valores son relativos a tu auricular y a tu volumen: sirven para comparar con tus otras mediciones, no son dB clínicos.</p>
    </div>
    <div class="stack"><button class="primary" id="hist">Ver historial y tendencias</button><button class="link" id="home">Inicio</button><button class="link" id="del">Borrar esta medición</button></div>`,
  () => {
    const summary = summarize(meas);
    const draw = () => {
      const sel = filterPeriod(all, days);
      const avg = sel.length ? averageSessions(sel) : null;
      app.querySelector('#avgnote').textContent = sel.length ? `${sel.length} ${sel.length === 1 ? 'medición' : 'mediciones'} en el promedio.` : 'Todavía no hay mediciones anteriores en este período.';
      for (const ear of ['L', 'R']) {
        const ser = earSeries(summary, avg, ear);
        app.querySelector(`#c${ear}`).closest('.card').hidden = !ser.length;
        renderChart(app.querySelector(`#c${ear}`), ser);
      }
    };
    app.querySelectorAll('#seg button').forEach((b) => b.addEventListener('click', () => {
      days = +b.dataset.d; app.querySelectorAll('#seg button').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw();
    }));
    draw();
    on('#hist', history); on('#home', home);
    on('#del', async (e) => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tocá de nuevo para borrarla'; return; }
      await deleteSession(meas.id); home();
    });
  });
}

/* ---------- Historial y tendencias ---------- */
async function history() {
  let sessions = await allSessions();
  let days = 0, pos = 0, playing = false, raf = 0, last = 0, tph = 1;
  show(`
    <div class="stack"><h1>Historial</h1><p class="muted" id="count"></p></div>
    <div class="stack"><div class="seg" id="seg">${PERIODS.map(([d, t]) => `<button aria-pressed="${d === 0}" data-d="${d}">${t}</button>`).join('')}</div>
      <p class="muted">Promedio del período elegido.</p></div>
    ${earCard('L', 'hL')}${earCard('R', 'hR')}
    <div class="stack" id="trend"><h2>Tendencia</h2>
      <p class="muted">Cómo fue cambiando el promedio mes a mes.</p>
      <div class="seg" id="tseg">${[[1, 'Fase 1'], [2, 'Fase 2'], [3, 'Fase 3']].map(([d, t]) => `<button aria-pressed="${d === 1}" data-p="${d}">${t}</button>`).join('')}</div>
      ${earCard('L', 'tL')}${earCard('R', 'tR')}
      <div class="row" style="align-items:center"><button class="small" id="play" style="flex:0 0 96px">Reproducir</button><input type="range" id="scrub" min="0" max="0" step="0.01" value="0" aria-label="Mes"></div>
      <p class="muted" id="tlabel"></p></div>
    <div class="stack"><h3>Mediciones</h3><div class="list" id="list"></div></div>
    <div class="row"><button class="small" id="exp">Guardar respaldo</button><button class="small" id="imp">Cargar respaldo</button></div>
    <input type="file" id="file" accept="application/json" hidden>
    <button class="link" id="home">Inicio</button>`,
  () => {
    const q = (s) => app.querySelector(s);
    const drawAvg = () => {
      const sel = filterPeriod(sessions, days);
      q('#count').textContent = `${sel.length} ${sel.length === 1 ? 'medición' : 'mediciones'} · ${nErr(sumErrors(sel))} ${sumErrors(sel) === 1 ? 'general' : 'generales'} en total`;
      const avg = sel.length ? averageSessions(sel) : {};
      for (const ear of ['L', 'R']) renderChart(q(`#h${ear}`), [
        { color: C.blue, data: avg[`1|${ear}`] || {} }, { color: C.violet, data: avg[`${ear === 'L' ? 2 : 3}|${ear}`] || {} }]);
    };
    const tears = () => PHASES.find((p) => p.id === tph).ears;
    const frames = () => monthlyFrames(sessions.filter((s) => s.phases.some((p) => p.phase === tph)));
    const drawTrend = () => {
      const fr = frames();
      q('#trend').hidden = !sessions.length;
      for (const ear of ['L', 'R']) q(`#t${ear}`).closest('.card').hidden = !tears().includes(ear) || !fr.length;
      if (!fr.length) { q('#tlabel').textContent = 'Todavía no hay mediciones de esta fase.'; q('#scrub').max = 0; return; }
      q('#scrub').max = Math.max(0, fr.length - 1);
      const i = Math.min(Math.floor(pos), fr.length - 1), j = Math.min(i + 1, fr.length - 1), t = pos - i;
      const color = tph === 1 ? C.blue : C.violet;
      for (const ear of tears()) {
        const a = fr[i].avg[`${tph}|${ear}`] || {}, b = fr[j].avg[`${tph}|${ear}`] || {};
        const ghost = fr[0].avg[`${tph}|${ear}`] || {};
        renderChart(q(`#t${ear}`), [{ color, dashed: true, data: ghost }, { color, data: lerpData(a, b, t) }]);
      }
      const near = fr[Math.round(pos)] || fr[0];
      q('#tlabel').textContent = `${monthLabel(near.month)} · ${near.count} ${near.count === 1 ? 'medición' : 'mediciones'}. La línea discontinua es el primer mes.`;
      q('#scrub').value = pos;
    };
    const drawList = () => {
      q('#list').innerHTML = sessions.slice().reverse().map((s) => `<div class="item"><div class="top"><span>${fmtDate(s.startedAt)} <span class="muted">· ${nErr(s.errors)}</span></span><button class="link" data-id="${s.id}">Borrar medición</button></div><div class="phases">${s.phases.map((p) => `<button class="link" data-id="${s.id}" data-ph="${p.phase}">Borrar fase ${p.phase}</button>`).join('')}</div></div>`).join('') || '<p class="muted">Todavía no hay mediciones.</p>';
      q('#list').querySelectorAll('button').forEach((b) => b.addEventListener('click', async () => {
        if (!b.dataset.armed) { b.dataset.armed = 1; b.dataset.label = b.textContent; b.textContent = 'Tocá de nuevo para borrar'; return; }
        const s = sessions.find((x) => x.id === b.dataset.id);
        const ph = +b.dataset.ph;
        if (!ph || s.phases.length <= 1) await deleteSession(s.id);
        else {
          const gone = s.phases.find((p) => p.phase === ph);
          s.phases = s.phases.filter((p) => p.phase !== ph);
          s.errors = Math.max(0, s.errors - (gone.errors || 0));
          await saveSession(s);
        }
        sessions = await allSessions(); drawAll();
      }));
    };
    const drawAll = () => { drawAvg(); drawTrend(); drawList(); };
    q('#seg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      days = +b.dataset.d; q('#seg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawAvg();
    }));
    const step = (ts) => {
      const n = frames().length - 1;
      pos = Math.min(n, pos + ((ts - last) / 1000) * 0.7); last = ts;
      drawTrend();
      if (pos >= n) { playing = false; q('#play').textContent = 'Reproducir'; return; }
      raf = requestAnimationFrame(step);
    };
    q('#play').addEventListener('click', () => {
      if (playing) { playing = false; cancelAnimationFrame(raf); q('#play').textContent = 'Reproducir'; return; }
      if (pos >= frames().length - 1) pos = 0;
      playing = true; q('#play').textContent = 'Pausar'; last = performance.now(); raf = requestAnimationFrame(step);
    });
    q('#tseg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      tph = +b.dataset.p; pos = 0; playing = false; cancelAnimationFrame(raf); q('#play').textContent = 'Reproducir';
      q('#tseg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawTrend();
    }));
    q('#scrub').addEventListener('input', (e) => { pos = +e.target.value; drawTrend(); });
    q('#exp').addEventListener('click', async () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await exportJson()], { type: 'application/json' }));
      a.download = `audiometria-respaldo-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    });
    q('#imp').addEventListener('click', () => q('#file').click());
    q('#file').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const n = await importJson(await f.text()); sessions = await allSessions(); drawAll(); q('#count').textContent = `Se cargaron ${n} mediciones.`; }
      catch { q('#count').textContent = 'El archivo no es un respaldo válido.'; }
    });
    on('#home', home);
    drawAll();
    cleanup = () => cancelAnimationFrame(raf);
  });
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
home();
