const $ = (id) => document.getElementById(id);
const fmt = (v, d) => v.toFixed(d).replace('.', ',');

async function main() {
  const res = await fetch('data/sabangau_sample.csv');
  if (!res.ok) throw new Error('Dataset gagal dimuat');
  const rows = parseCSV(await res.text());
  const n = rows.length;

  const raw = {}, missing = {}, evals = {}, best = {}, full = {};
  for (const v of VARS) {
    raw[v.key] = rows.map((r) => r[v.key]);
    missing[v.key] = rows.filter((r) => r[v.key] === null).map((r) => r.day);
    evals[v.key] = evaluate(raw[v.key]);
    best[v.key] = evals[v.key].reduce((a, b) => (b.rmse < a.rmse ? b : a)).key;
    full[v.key] = METHODS.find((m) => m.key === best[v.key]).fn(raw[v.key]);
  }
  const classes = full.wt.map((w, i) => classify(w, full.sm[i], rain3(full.rf, i)));
  const fc = ses(full.wt);
  // Kelembapan dan hujan untuk hari proyeksi diasumsikan: SM tetap, tanpa hujan.
  const fcClass = fc.map((w) => classify(w, full.sm[n - 1], 0));

  const stripes = classes.map((c, i) => `<i style="background:${CLASSES[c].color}" title="Hari ${i + 1}: ${CLASSES[c].name}"></i>`).join('');
  $('hero-strip').innerHTML = stripes;
  $('strip').innerHTML = stripes;

  // ---------- Cerita ----------
  const wt = (d) => `${fmt(full.wt[d - 1], 2)} m`;
  const share = (a, b, k) => classes.slice(a - 1, b).filter((c) => c >= k).length;
  // from-to = jendela grafik, a-b = hari yang dilalui saat digulir
  const story = [
    { from: 1, to: 41, a: 1, b: 41, title: 'Sejak awal sudah di bawah batas',
      text: `Hari pertama muka air ${wt(1)}, lebih dalam dari batas −0,4 m pada PP 57/2016. Tidak satu hari pun dalam data ini berada di atas batas itu.` },
    { from: 1, to: 92, a: 41, b: 92, title: 'Air terus turun',
      text: `Hujan jarang, dan air turun sampai ${wt(75)} pada hari ke-75. Ada ${share(42, 92, 2)} hari antara hari 42 dan 92 yang masuk kelas Tinggi.` },
    { from: 70, to: 112, a: 86, b: 93, title: 'Hujan lebat hari ke-93',
      text: `Inilah hujan tertinggi di seluruh data. Muka air naik dari ${wt(92)} menjadi ${wt(93)} hanya dalam sehari.` },
    { from: 100, to: 130, a: 105, b: 118, title: 'Sensor terputus',
      text: 'Hari 114–116 tidak ada data air, kelembapan, dan hujan (pita jingga). Nilainya diisi dengan imputasi.' },
    { from: 100, to: 170, a: 118, b: 170, title: 'Kemarau panjang',
      text: `Sejak sekitar hari ke-131 air di bawah −1,0 m dan nyaris datar. Garis sedatar ini bisa berarti sensor mencapai batas bacanya, jadi perlu dicek di lapangan.` },
    { key: 'sm', from: 150, to: n, a: 171, b: 187, title: 'Tanah mendadak sangat kering',
      text: `Pada hari 184–189 kelembapan jatuh sampai ${fmt(Math.min(...full.sm), 1)}%, lalu pulih. Lonjakan setajam ini patut dicurigai sebagai gangguan sensor. Datanya tidak dihapus.` },
    { from: 150, to: n + 4, a: 187, b: n, proj: true, title: 'Empat hari ke depan',
      text: `Muka air diproyeksikan bertahan di ${fmt(fc[0], 2)} m. Tanpa hujan, risikonya ${CLASSES[fcClass[3]].name}. ${CLASSES[fcClass[3]].action}` },
  ];
  $('steps').innerHTML = story.map((s) => `<article class="step"><div><h3>${s.title}</h3><p>${s.text}</p></div></article>`).join('');
  const steps = [...document.querySelectorAll('.step')];
  const stage = createStage($('story-canvas'), { wt: full.wt, sm: full.sm, rf: full.rf, missing, forecast: fc });
  const skies = ['#0f4a47', '#0f3b3d', '#5a4a1f', '#6b3413', '#571a14'];

  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    $('progress').style.width = `${(scrollY / max) * 100}%`;
    let i = 0;
    steps.forEach((el, k) => { if (el.getBoundingClientRect().top <= innerHeight * 0.4) i = k; });
    const s = story[i], box = steps[i].getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.4 - box.top) / (box.height * 0.55)));
    const day = s.a + (s.b - s.a) * p, d = Math.round(day), c = classes[d - 1], rain = rain3(full.rf, d - 1);
    stage.set({ from: s.from, to: s.to, day, key: s.key || 'wt', proj: !!s.proj, raining: rain >= RULE.rainWet });
    $('st-day').textContent = d;
    $('st-badge').textContent = `Risiko ${CLASSES[c].name}`;
    $('st-badge').style.background = CLASSES[c].color;
    $('st-wt').textContent = wt(d);
    $('st-sm').textContent = `${fmt(full.sm[d - 1], 1)}%`;
    $('st-rf').textContent = fmt(rain, 3);
    $('st-caption').textContent = (s.key === 'sm' ? 'Kelembapan tanah' : 'Muka air tanah (m)') + '. Batang biru: curah hujan.' + (s.proj ? ' Garis kuning: proyeksi.' : '');
    $('cerita').style.backgroundColor = skies[rain >= RULE.rainWet ? 0 : c + 1];

    let on = null;
    ['cerita', 'jelajah', 'risiko', 'data'].forEach((id) => { if ($(id).getBoundingClientRect().top <= innerHeight * 0.5) on = id; });
    document.querySelectorAll('.pill a').forEach((a) => a.classList.toggle('on', a.hash === `#${on}`));
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Jelajah hari ----------
  function showDay() {
    const i = Number($('day-range').value) - 1, c = CLASSES[classes[i]];
    const items = VARS.map((v) => `<div><span>${v.label}${missing[v.key].includes(i + 1) ? ' (imputasi)' : ''}</span><b>${fmt(full[v.key][i], v.digits)} ${v.key === 'rf' ? '' : v.unit}</b></div>`).join('');
    $('day-detail').innerHTML = `<div><div class="big">Hari ${i + 1}</div><div class="nums">${items}</div></div>
      <div class="action" style="background:${c.color}"><b>Risiko ${c.name}</b><br>${c.action}</div>`;
  }
  $('day-range').max = n;
  $('day-range').oninput = showDay;
  $('strip').onclick = (e) => {
    const i = [...$('strip').children].indexOf(e.target);
    if (i >= 0) { $('day-range').value = i + 1; showDay(); }
  };
  showDay();

  // ---------- Proyeksi dan risiko ----------
  $('forecast').innerHTML = fc.map((w, k) => {
    const c = CLASSES[fcClass[k]];
    return `<div style="background:${c.color}"><span>Hari ${n + k + 1}</span><b>${c.name}</b><span>${fmt(w, 3)} m</span></div>`;
  }).join('');
  $('fc-note').textContent = `Simple exponential smoothing (α = 0,8). RMSE uji mundur 4 langkah ${fmt(backtest(full.wt, ses), 4)} m, lebih baik daripada regresi linier 7 titik (${fmt(backtest(full.wt, regression), 4)} m). Asumsi: kelembapan tetap dan tidak ada hujan.`;
  $('classes').innerHTML = CLASSES.map((c, k) => `<article style="border-top-color:${c.color}"><b>${c.name}</b><small>${classes.filter((x) => x === k).length} dari ${n} hari</small><p>${c.action}</p></article>`).join('');
  $('rules').innerHTML = [
    'Kelas dasar dari muka air tanah (WT): WT ≥ −0,4 m Rendah; −0,7 sampai di bawah −0,4 m Sedang; −1,0 sampai di bawah −0,7 m Tinggi; di bawah −1,0 m Ekstrem.',
    'Kelembapan tanah di bawah 45% menaikkan satu kelas.',
    'Total hujan 3 hari 0,05 atau lebih (satuan asli data) menurunkan satu kelas. Selama WT di bawah −0,4 m, kelas tidak turun di bawah Sedang.',
  ].map((t) => `<li>${t}</li>`).join('');

  // ---------- Data dan imputasi ----------
  const choice = { var: 'wt', method: best.wt, range: '1-192' };
  const seg = (id, items) => { $(id).innerHTML = items.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join(''); };
  seg('sel-var', VARS.map((v) => [v.key, v.label]));
  seg('sel-method', METHODS.map((m) => [m.key, m.label]));
  function drawData() {
    const v = VARS.find((x) => x.key === choice.var);
    const [from, to] = choice.range.split('-').map(Number);
    for (const key of ['var', 'method', 'range']) {
      [...$(`sel-${key}`).children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === choice[key]));
    }
    drawChart($('data-chart'), { values: METHODS.find((m) => m.key === choice.method).fn(raw[v.key]), missing: missing[v.key],
      from, to, digits: v.digits, unit: v.unit, threshold: v.key === 'wt' ? RULE.wtLimit : undefined });
  }
  for (const key of ['var', 'method', 'range']) {
    $(`sel-${key}`).onclick = (e) => {
      if (!e.target.dataset.v) return;
      choice[key] = e.target.dataset.v;
      if (key === 'var') choice.method = best[choice.var];
      drawData();
    };
  }
  drawData();

  $('eval').innerHTML = VARS.map((v) => {
    const max = Math.max(...evals[v.key].map((e) => e.rmse));
    return `<article><h4>${v.label}</h4>` + evals[v.key].map((e) => `<div class="row ${e.key === best[v.key] ? 'best' : ''}">
      <div><span>${e.key === best[v.key] ? '✓ ' : ''}${e.label}</span></div><div><span>RMSE ${fmt(e.rmse, 4)}</span><span>MAPE ${fmt(e.mape, 1)}%</span></div>
      <div class="bar" style="width:${(e.rmse / max) * 100}%"></div></div>`).join('') + '</article>';
  }).join('');

  $('table').innerHTML = `<tr><th>Hari</th>${VARS.map((v) => `<th>${v.label}</th>`).join('')}<th>Risiko</th></tr>` + rows.map((r, i) =>
    `<tr><td>${r.day}</td>${VARS.map((v) => `<td class="${r[v.key] === null ? 'filled' : ''}">${r[v.key] === null ? 'hilang → ' : ''}${fmt(full[v.key][i], v.digits)}</td>`).join('')}<td>${CLASSES[classes[i]].name}</td></tr>`).join('');

  $('btn-export').onclick = () => {
    const csv = ['hari,suhu,muka_air_tanah,kelembapan_tanah,curah_hujan,kelas_risiko',
      ...rows.map((r, i) => [r.day, ...VARS.map((v) => full[v.key][i]), CLASSES[classes[i]].name].join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'sabangau_imputasi.csv';
    a.click();
  };

  let lastWidth = innerWidth;
  addEventListener('resize', () => {
    onScroll();
    if (innerWidth !== lastWidth) { lastWidth = innerWidth; drawData(); }
  });
}

main().catch((err) => { $('lead').textContent = `Gagal memuat: ${err.message}. Jalankan lewat Live Server.`; });
