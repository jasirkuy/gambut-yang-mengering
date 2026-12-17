# Gambut yang Mengering — Peringatan Dini Kebakaran Lahan Gambut

UAS Sistem Informasi Kehutanan · Muhammad Jasir Nashiruddin (H243600309) · TRPL, Politeknik Pertanian Negeri Samarinda

**Konsep (digit NIM 9):** Cerita Data (scrollytelling), narasi bergulir dari periode basah ke kering.

- Aplikasi: https://gambut-yang-mengering.vercel.app
- Repositori: https://github.com/jasirkuy/gambut-yang-mengering

## Cara menjalankan
HTML, CSS, dan JavaScript murni, tanpa proses build.

    python3 -m http.server 8000

Buka http://localhost:8000. Berkas tidak bisa dibuka langsung dengan klik ganda karena CSV dimuat dengan `fetch`.

## Struktur
| Berkas | Isi |
|---|---|
| `index.html` | Cerita, risiko, data |
| `metodologi.html` | Metodologi dan keterbatasan |
| `js/core.js` | Parsing, imputasi, evaluasi, proyeksi, klasifikasi |
| `js/chart.js` | Grafik SVG bagian data |
| `js/stage.js` | Grafik canvas untuk cerita |
| `js/app.js` | Tampilan dan interaksi |
| `data/sabangau_sample.csv` | Dataset |

## Ringkasan
### Imputasi terbaik
Evaluasi: 10% nilai diketahui disembunyikan acak, 50 ulangan, seed 42.

| Variabel | Metode terbaik | RMSE | MAPE |
|---|---|---|---|
| Suhu | Rata-rata bergerak | 1,28 °C | 2,86% |
| Muka air tanah | Interpolasi linier | 0,0326 m | 1,93% |
| Kelembapan tanah | Interpolasi linier | 2,33 | 2,53% |
| Curah hujan | Rata-rata bergerak | 0,0173 | tidak bermakna (nilai mendekati nol) |

### Proyeksi
Simple exponential smoothing (α = 0,8), h = 4. RMSE uji mundur 0,067 m, dibanding 0,091 m untuk regresi linier 7 titik.

### Aturan klasifikasi risiko
| Muka air tanah (WT) | Kelas dasar |
|---|---|
| WT ≥ −0,4 m | Rendah |
| −0,7 ≤ WT < −0,4 | Sedang |
| −1,0 ≤ WT < −0,7 | Tinggi |
| WT < −1,0 | Ekstrem |

Kelembapan tanah < 45% menaikkan satu kelas. Hujan 3 hari ≥ 0,05 menurunkan satu kelas, tetapi tidak di bawah Sedang selama WT < −0,4 m.

### Keterbatasan
Bukan alat peringatan resmi. Ambang selain −0,4 m belum divalidasi. Data satu lokasi tanpa tanggal. Proyeksi datar. Sebagian data (muka air datar di −1,04 m, kelembapan hari 184–189) mungkin gangguan sensor.

## Tangkapan layar
![desktop-awal](screenshots/desktop-awal.png)
![desktop-cerita2](screenshots/desktop-cerita2.png)
![desktop-cerita6](screenshots/desktop-cerita6.png)
![desktop-jelajah](screenshots/desktop-jelajah.png)
![desktop-risiko](screenshots/desktop-risiko.png)
![desktop-data](screenshots/desktop-data.png)
![mobile-awal](screenshots/mobile-awal.png)
![mobile-cerita2](screenshots/mobile-cerita2.png)

## Sumber dan pustaka
- Dataset lahan gambut Sabangau (dibagikan dosen)
- Mahdiyasa dkk. (2025), Ecological Informatics, doi:10.1016/j.ecoinf.2025.103532
- Taufik dkk. (2022), Agricultural and Forest Meteorology
- https://github.com/mellygsln/peatfr (dipelajari, kode tidak disalin)
- Syam'ani (2025), Pemrosesan Citra Penginderaan Jauh Berbasis Python dan GEE, Vol. 1, ULM Press
- PP No. 57 Tahun 2016
- Tanpa pustaka JavaScript pihak ketiga; huruf Bricolage Grotesque dan Figtree dari Google Fonts. Disusun dengan bantuan AI (Claude).
