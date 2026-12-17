// Grafik panggung cerita di <canvas>: jendela waktu bergeser halus, garis mengikuti gulir, hujan turun.
function createStage(canvas, data) {
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const range = { wt: [-1.1, -0.35], sm: [5, 68] };
  let target = { from: 1, to: 41, day: 1, key: 'wt', proj: false, raining: false };
  const view = { from: 1, to: 41, day: 1, lo: range.wt[0], hi: range.wt[1] };
  const drops = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.6 }));
  let visible = false, frame = 0;

  function draw() {
    const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const k = still ? 1 : 0.12, ease = (a, b) => a + (b - a) * k;
    view.from = ease(view.from, target.from); view.to = ease(view.to, target.to);
    view.day = ease(view.day, target.day);
    view.lo = ease(view.lo, range[target.key][0]); view.hi = ease(view.hi, range[target.key][1]);

    const L = 4, R = 40, T = 10, B = 24, base = H - B;
    const X = (d) => L + ((d - view.from) / (view.to - view.from)) * (W - L - R);
    const Y = (v) => T + (1 - (v - view.lo) / (view.hi - view.lo)) * (base - T);
    const values = data[target.key], n = values.length;
    const a = Math.max(1, Math.floor(view.from)), b = Math.min(n, Math.ceil(view.to));
    ctx.font = '12px Figtree, system-ui, sans-serif';
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W - R + 6, H); ctx.clip();

    if (target.raining && !still) {
      ctx.strokeStyle = 'rgba(190,230,255,.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
      drops.forEach((p) => {
        p.y = (p.y + p.v * 0.016) % 1;
        ctx.moveTo(p.x * W, p.y * base); ctx.lineTo(p.x * W - 3, p.y * base + 14);
      });
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,165,80,.25)';
    data.missing[target.key].forEach((d) => ctx.fillRect(X(d - 0.5), T, X(d + 0.5) - X(d - 0.5), base - T));
    // Batang hujan di dasar grafik
    ctx.fillStyle = 'rgba(150,205,255,.75)';
    const bw = Math.max(2, (X(2) - X(1)) * 0.55);
    for (let d = a; d <= b; d++) {
      const h = (data.rf[d - 1] / 0.14) * (base - T) * 0.3;
      if (h > 0.5) ctx.fillRect(X(d) - bw / 2, base - h, bw, h);
    }

    const head = Math.min(view.day, n), hi = Math.floor(head), t = head - hi;
    const headV = values[hi - 1] + (hi < n ? (values[hi] - values[hi - 1]) * t : 0);
    const path = (s, e) => {
      ctx.beginPath();
      for (let d = s; d <= e; d++) ctx[d === s ? 'moveTo' : 'lineTo'](X(d), Y(values[d - 1]));
    };
    path(a, b); ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (head >= a) {
      path(a, hi); ctx.lineTo(X(head), Y(headV));
      ctx.strokeStyle = '#8ff0e2'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineTo(X(head), base); ctx.lineTo(X(a), base); ctx.closePath();
      const g = ctx.createLinearGradient(0, T, 0, base);
      g.addColorStop(0, 'rgba(127,224,212,.35)'); g.addColorStop(1, 'rgba(127,224,212,0)');
      ctx.fillStyle = g; ctx.fill();
    }
    if (target.proj && head > n - 3) {
      ctx.beginPath(); ctx.moveTo(X(n), Y(values[n - 1]));
      data.forecast.forEach((v, i) => ctx.lineTo(X(n + i + 1), Y(v)));
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(143,240,226,.28)'; ctx.beginPath(); ctx.arc(X(head), Y(headV), 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(head), Y(headV), 5, 0, 7); ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1;
    const ticks = target.key === 'wt' ? [-0.4, -0.6, -0.8, -1.0] : [15, 30, 45, 60];
    ctx.textAlign = 'right';
    ticks.forEach((v) => {
      if (Y(v) < 0 || Y(v) > base) return;
      ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(W - R + 6, Y(v)); ctx.stroke();
      ctx.fillText(target.key === 'wt' ? v.toFixed(1) : `${v}%`, W, Y(v) + 4);
    });
    if (target.key === 'wt') {
      ctx.setLineDash([7, 5]); ctx.strokeStyle = '#ff8a75'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(L, Y(-0.4)); ctx.lineTo(W - R + 6, Y(-0.4)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffb3a5'; ctx.textAlign = 'left'; ctx.fillText('batas −0,4 m', L, Y(-0.4) - 6);
    }
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.textAlign = 'left'; ctx.fillText(`hari ${Math.round(view.from)}`, L, H - 6);
    ctx.textAlign = 'right'; ctx.fillText(`hari ${Math.round(view.to)}`, W - R, H - 6);
  }

  function loop() { draw(); frame = visible ? requestAnimationFrame(loop) : 0; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !frame) loop(); }).observe(canvas);
  return { set: (next) => { target = next; } };
}
