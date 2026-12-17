// Perhitungan inti: parsing, imputasi, evaluasi, proyeksi, klasifikasi.
// Tidak menyentuh DOM, sehingga bisa diuji dengan Node.
const VARS = [
  { key: 'temp', label: 'Suhu permukaan', unit: '°C', digits: 1 },
  { key: 'wt', label: 'Muka air tanah', unit: 'm', digits: 3 },
  { key: 'sm', label: 'Kelembapan tanah', unit: '%', digits: 1 },
  { key: 'rf', label: 'Curah hujan', unit: 'satuan asli', digits: 4 },
];

// CSV memakai koma desimal dan diapit tanda kutip, contoh: 1,"30,9","-0,43",...
function parseCSV(text) {
  return text.trim().split(/\r?\n/).slice(1).map((line) => {
    const cells = [];
    let cur = '', quoted = false;
    for (const ch of line) {
      if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) { cells.push(cur); cur = ''; }
      else cur += ch;
    }
    cells.push(cur);
    const num = (s) => (s === undefined || s.trim() === '' ? null : Number(s.replace(',', '.')));
    return { day: num(cells[0]), temp: num(cells[1]), wt: num(cells[2]), sm: num(cells[3]), rf: num(cells[4]) };
  });
}

const known = (y) => y.map((v, i) => [i, v]).filter(([, v]) => v !== null);

// 1) Interpolasi linier: garis lurus antara tetangga kiri dan kanan.
function linear(y) {
  const pts = known(y);
  return y.map((v, i) => {
    if (v !== null) return v;
    const r = pts.findIndex(([x]) => x > i);
    if (r === 0) return pts[0][1];
    if (r === -1) return pts[pts.length - 1][1];
    const [x0, y0] = pts[r - 1], [x1, y1] = pts[r];
    return y0 + ((y1 - y0) * (i - x0)) / (x1 - x0);
  });
}

// 2) Spline kubik natural, diselesaikan dengan algoritma Thomas.
function spline(y) {
  const pts = known(y), n = pts.length;
  const x = pts.map((p) => p[0]), a = pts.map((p) => p[1]);
  const h = x.slice(1).map((v, i) => v - x[i]);
  const l = Array(n).fill(1), mu = Array(n).fill(0), z = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const alpha = (3 / h[i]) * (a[i + 1] - a[i]) - (3 / h[i - 1]) * (a[i] - a[i - 1]);
    l[i] = 2 * (x[i + 1] - x[i - 1]) - h[i - 1] * mu[i - 1];
    mu[i] = h[i] / l[i];
    z[i] = (alpha - h[i - 1] * z[i - 1]) / l[i];
  }
  const b = Array(n), c = Array(n).fill(0), d = Array(n);
  for (let j = n - 2; j >= 0; j--) {
    c[j] = z[j] - mu[j] * c[j + 1];
    b[j] = (a[j + 1] - a[j]) / h[j] - (h[j] * (c[j + 1] + 2 * c[j])) / 3;
    d[j] = (c[j + 1] - c[j]) / (3 * h[j]);
  }
  const fallback = linear(y);
  return y.map((v, i) => {
    if (v !== null) return v;
    let j = n - 2;
    while (j > 0 && x[j] > i) j--;
    if (i < x[0] || i > x[n - 1]) return fallback[i];
    const t = i - x[j];
    return a[j] + b[j] * t + c[j] * t * t + d[j] * t * t * t;
  });
}

// 3) Rata-rata bergerak: rata-rata nilai diketahui dalam jendela ±w hari.
function movingAverage(y, w = 3) {
  const fallback = linear(y);
  return y.map((v, i) => {
    if (v !== null) return v;
    const near = y.slice(Math.max(0, i - w), i + w + 1).filter((u) => u !== null);
    return near.length ? near.reduce((s, u) => s + u, 0) / near.length : fallback[i];
  });
}

const METHODS = [
  { key: 'linear', label: 'Interpolasi linier', fn: linear },
  { key: 'spline', label: 'Spline kubik', fn: spline },
  { key: 'ma', label: 'Rata-rata bergerak (±3 hari)', fn: movingAverage },
];

// Pembangkit acak berbenih (mulberry32) agar hasil evaluasi selalu sama.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sembunyikan 10% nilai diketahui, imputasi, hitung galat. Diulang agar tidak bergantung satu undian.
function evaluate(y, trials = 50, seed = 42) {
  const rand = rng(seed);
  // Titik ujung tidak disembunyikan supaya tidak menjadi ekstrapolasi.
  const idx = known(y).map((p) => p[0]).slice(1, -1);
  const nHide = Math.round(known(y).length * 0.1);
  const acc = METHODS.map(() => ({ se: 0, n: 0, ape: 0, nApe: 0 }));
  for (let t = 0; t < trials; t++) {
    const pool = idx.slice();
    for (let i = 0; i < nHide; i++) {
      const j = i + Math.floor(rand() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const hidden = pool.slice(0, nHide);
    const masked = y.slice();
    hidden.forEach((i) => (masked[i] = null));
    METHODS.forEach((m, k) => {
      const est = m.fn(masked);
      hidden.forEach((i) => {
        acc[k].se += (est[i] - y[i]) ** 2;
        acc[k].n++;
        if (y[i] !== 0) { acc[k].ape += Math.abs((est[i] - y[i]) / y[i]); acc[k].nApe++; }
      });
    });
  }
  return METHODS.map((m, k) => ({
    key: m.key, label: m.label,
    rmse: Math.sqrt(acc[k].se / acc[k].n),
    mape: (100 * acc[k].ape) / acc[k].nApe,
  }));
}

// Proyeksi utama: simple exponential smoothing. Hasilnya datar untuk semua langkah.
function ses(y, h = 4, alpha = 0.8) {
  let level = y[0];
  for (const v of y) level = alpha * v + (1 - alpha) * level;
  return Array(h).fill(level);
}

// Pembanding: regresi linier N titik terakhir.
function regression(y, h = 4, N = 7) {
  const last = y.slice(-N);
  const mx = (N - 1) / 2, my = last.reduce((s, v) => s + v, 0) / N;
  let sxy = 0, sxx = 0;
  last.forEach((v, x) => { sxy += (x - mx) * (v - my); sxx += (x - mx) ** 2; });
  return Array.from({ length: h }, (_, k) => my + (sxy / sxx) * (N + k - mx));
}

// Uji mundur: proyeksikan dari setiap titik mulai hari ke-30, bandingkan dengan kenyataan.
function backtest(y, fn, h = 4) {
  let se = 0, n = 0;
  for (let i = 30; i + h <= y.length; i++) {
    fn(y.slice(0, i), h).forEach((p, k) => { se += (p - y[i + k]) ** 2; n++; });
  }
  return Math.sqrt(se / n);
}

const CLASSES = [
  { name: 'Rendah', color: '#2e7d4f', action: 'Pemantauan rutin; pastikan sekat kanal dan sensor berfungsi.' },
  { name: 'Sedang', color: '#b58900', action: 'Patroli berkala, cek sekat kanal, dan ingatkan warga agar tidak membakar lahan.' },
  { name: 'Tinggi', color: '#d9661f', action: 'Patroli harian, lakukan pembasahan kembali (rewetting), siagakan regu dan pompa.' },
  { name: 'Ekstrem', color: '#b3261e', action: 'Status siaga: pembasahan darurat, patroli intensif, koordinasi dengan BPBD/Manggala Agni.' },
];

const RULE = { wtLimit: -0.4, wtHigh: -0.7, wtExtreme: -1.0, smDry: 45, rainWet: 0.05 };

// Kelas dasar dari muka air tanah, lalu disesuaikan oleh kelembapan dan hujan.
function classify(wt, sm, rain3) {
  if (wt >= RULE.wtLimit) return sm < RULE.smDry ? 1 : 0;
  let c = wt >= RULE.wtHigh ? 1 : wt >= RULE.wtExtreme ? 2 : 3;
  if (sm < RULE.smDry) c++;
  if (rain3 >= RULE.rainWet) c--;
  return Math.min(3, Math.max(1, c));
}

// Jumlah hujan hari ke-i dan dua hari sebelumnya.
const rain3 = (rf, i) => rf.slice(Math.max(0, i - 2), i + 1).reduce((s, v) => s + v, 0);

if (typeof module !== 'undefined') {
  module.exports = { VARS, parseCSV, linear, spline, movingAverage, METHODS, evaluate, ses, regression, backtest, CLASSES, RULE, classify, rain3 };
}
