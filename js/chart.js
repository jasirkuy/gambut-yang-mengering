// Grafik garis SVG sederhana, tanpa pustaka.
function drawChart(el, { values, missing = [], from = 1, to = values.length, threshold, digits = 2, projection = [], unit = '' }) {
  const W = Math.max(el.clientWidth, 280);
  const H = Math.round(Math.min(Math.max(W * 0.55, 220), 420));
  const L = 48, R = 10, T = 12, B = 30;
  const end = to + projection.length;
  const shown = values.slice(from - 1, to).concat(projection, threshold === undefined ? [] : [threshold]);
  let lo = Math.min(...shown), hi = Math.max(...shown);
  const pad = (hi - lo || 1) * 0.08;
  lo -= pad; hi += pad;
  const X = (d) => L + ((d - from) / Math.max(end - from, 1)) * (W - L - R);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const out = [];
  const step = (W - L - R) / Math.max(end - from, 1);

  missing.filter((d) => d >= from && d <= to).forEach((d) =>
    out.push(`<rect x="${X(d) - step / 2}" y="${T}" width="${Math.max(step, 2)}" height="${H - T - B}" fill="#f6d5bd"/>`));
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    out.push(`<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e1d8"/>`,
      `<text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(digits)}</text>`);
  }
  for (let i = 0; i <= 4; i++) {
    const d = Math.round(from + ((end - from) * i) / 4);
    out.push(`<text x="${X(d)}" y="${H - 10}" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">hari ${d}</text>`);
  }
  if (threshold !== undefined) {
    out.push(`<line x1="${L}" x2="${W - R}" y1="${Y(threshold)}" y2="${Y(threshold)}" stroke="#b3261e" stroke-dasharray="6 4"/>`,
      `<text x="${W - R}" y="${Y(threshold) + 14}" text-anchor="end" style="fill:#b3261e">batas ${threshold} m</text>`);
  }
  const line = [];
  for (let d = from; d <= to; d++) line.push(`${X(d)},${Y(values[d - 1])}`);
  out.push(`<defs><linearGradient id="${el.id}-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1f6f78" stop-opacity=".28"/><stop offset="1" stop-color="#1f6f78" stop-opacity="0"/></linearGradient></defs>`,
    `<polygon class="area" points="${X(from)},${H - B} ${line.join(' ')} ${X(to)},${H - B}" fill="url(#${el.id}-g)"/>`,
    `<polyline class="line" pathLength="1" points="${line.join(' ')}" fill="none" stroke="#1f6f78" stroke-width="2.2" stroke-linejoin="round"/>`);
  for (let d = from; d <= to; d++) {
    const miss = missing.includes(d);
    if (!miss && to - from > 40) continue;
    out.push(`<circle cx="${X(d)}" cy="${Y(values[d - 1])}" r="${miss ? 4 : 2.5}" fill="${miss ? '#d9661f' : '#1f6f78'}"><title>Hari ${d}: ${values[d - 1].toFixed(digits)} ${unit}${miss ? ' (imputasi)' : ''}</title></circle>`);
  }
  if (projection.length) {
    const pts = [values[to - 1], ...projection].map((v, k) => `${X(to + k)},${Y(v)}`);
    out.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="#6b3fa0" stroke-width="3" stroke-dasharray="4 3"/>`);
  }
  out.push(`<g class="hover" visibility="hidden"><line y1="${T}" y2="${H - B}" stroke="#8a8178"/><circle r="4" fill="#211a15"/><text y="${T + 4}" style="fill:#211a15;font-weight:600;paint-order:stroke;stroke:#fbf9f5;stroke-width:5"></text></g>`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik deret waktu" font-size="11" fill="#667069">${out.join('')}</svg>`;

  const svg = el.firstChild, g = svg.querySelector('.hover');
  svg.onpointerleave = () => g.setAttribute('visibility', 'hidden');
  svg.onpointermove = svg.onpointerdown = (e) => {
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const d = Math.min(to, Math.max(from, Math.round(from + ((px - L) / (W - L - R)) * (end - from))));
    const [ln, dot, label] = g.children;
    ln.setAttribute('x1', X(d)); ln.setAttribute('x2', X(d));
    dot.setAttribute('cx', X(d)); dot.setAttribute('cy', Y(values[d - 1]));
    const right = X(d) > W / 2;
    label.setAttribute('x', X(d) + (right ? -8 : 8));
    label.setAttribute('text-anchor', right ? 'end' : 'start');
    label.textContent = `Hari ${d}: ${values[d - 1].toFixed(digits)}`;
    g.setAttribute('visibility', 'visible');
  };
}
