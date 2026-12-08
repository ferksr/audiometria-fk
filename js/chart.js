const W = 360, H = 230, M = { l: 38, r: 14, t: 14, b: 34 };
const X0 = Math.log(125), X1 = Math.log(8000);
const x = (f) => M.l + ((Math.log(f) - X0) / (X1 - X0)) * (W - M.l - M.r);
const y = (s) => M.t + (1 - s / 60) * (H - M.t - M.b); // s = sensibilidad relativa, 0..60
const FT = [[125, '125'], [250, '250'], [500, '500'], [1000, '1k'], [2000, '2k'], [4000, '4k'], [8000, '8k']];
const NS = 'http://www.w3.org/2000/svg';

// series: [{ color, dashed, faint, data: { freq: nivelDb } }]  (nivel 0 = tope, -60 = muy sensible)
export function renderChart(svg, series) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let h = '';
  for (const s of [0, 20, 40, 60]) {
    h += `<line x1="${M.l}" x2="${W - M.r}" y1="${y(s)}" y2="${y(s)}" class="grid"/>`;
    h += `<text x="${M.l - 8}" y="${y(s) + 4}" class="tick" text-anchor="end">${s}</text>`;
  }
  for (const [f, label] of FT) h += `<text x="${x(f)}" y="${H - 14}" class="tick" text-anchor="middle">${label}</text>`;
  h += `<text x="${M.l - 8}" y="${H - 14}" class="axis" text-anchor="end">Hz</text>`;
  for (const s of series) {
    const pts = Object.entries(s.data).map(([f, lv]) => [x(+f), y(Math.max(0, Math.min(60, -lv)))]).sort((a, b) => a[0] - b[0]);
    if (!pts.length) continue;
    const op = s.faint ? 0.35 : 1;
    h += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${s.dashed ? 'stroke-dasharray="5 5"' : ''} opacity="${op}"/>`;
    if (!s.dashed) for (const p of pts) h += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${s.color}" opacity="${op}"/>`;
  }
  svg.innerHTML = h;
}

export function lerpData(a, b, t) {
  const out = {};
  for (const f of Object.keys(a)) out[f] = f in b ? a[f] + (b[f] - a[f]) * t : a[f];
  return out;
}
