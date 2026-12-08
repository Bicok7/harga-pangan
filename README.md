# Harga Pangan per Provinsi

Dashboard untuk pedagang, pelaku UMKM kuliner, dan warga yang ingin tahu apakah harga beras, cabai, atau bawang di provinsinya sedang wajar, lebih mahal dari provinsi lain, atau baru saja melonjak.

![Ringkasan harga cabai rawit merah di Bali dengan peringatan kenaikan](docs/screenshots/ringkasan-desktop.png)

**Demo:** https://bicok7.github.io/harga-pangan/ (aktif setelah langkah [Deploy](#deploy) dijalankan)

> **Data bawaan adalah data contoh sintetis, bukan harga resmi.** Penjelasannya ada di bagian [Soal data](#soal-data).

## Fitur

- **Ringkasan per provinsi:** harga terakhir, perubahan 7 hari, posisi terhadap rata-rata nasional, dan grafik tren 30/90/180 hari.
- **Peringatan kenaikan harga:** status Waspada kalau harga terakhir naik melewati ambang (bawaan 10%) dibanding rata-rata 30 hari sebelumnya. Ambang dan panjang periode bisa diubah.
- **Perbandingan 38 provinsi:** tabel yang bisa diurutkan dan dicari, plus filter "hanya yang Waspada". Klik nama provinsi untuk membuka trennya.
- **Impor CSV:** data dari sumber lain bisa dimuat. Kolom dicocokkan otomatis kalau namanya dikenali. Baris yang rusak, bertanggal di masa depan, atau lebih dari 2 tahun sebelum data terbaru dilewati dan dilaporkan berikut nomor barisnya. Data mingguan atau yang bolong diberi hari kosong di antaranya, jadi "7 hari" tetap berarti 7 hari kalender. File diolah di browser dan tidak dikirim ke server.
- **Bisa dipasang dan dibuka offline (PWA).** Setelah kunjungan pertama, aplikasi dan data yang pernah dibuka tetap tampil tanpa sinyal.
- **Aksesibel:** grafik bisa dibaca dengan tombol panah, ada versi tabelnya, kontras warna memenuhi WCAG AA di tema terang maupun gelap, dan semua area klik minimal 44 px.
- **Tema terang dan gelap:** mengikuti setelan sistem, bisa diganti lewat tombol di bilah atas, dan pilihan diingat.

| Tema gelap | Antar provinsi (HP) | Impor CSV |
| --- | --- | --- |
| ![Ringkasan dalam tema gelap](docs/screenshots/ringkasan-desktop-gelap.png) | ![Perbandingan antar provinsi di layar HP dengan tab bar bawah](docs/screenshots/antar-provinsi-mobile.png) | ![Laporan hasil impor CSV](docs/screenshots/impor-desktop.png) |

## Desain

Gabungan dua panduan, dengan bentuk dibagi setengah-setengah:

- **Institutional Trust** untuk semua yang dipakai bekerja: panel filter, tabel, dan pesan bersudut tajam. Tema terang sebagai bawaan, teks minimal 16 px, area klik 44 px, label di atas setiap input, tombol utama solid, tombol sekunder bertepi (bukan ghost), dan garis pemisah tipis. Bayangan hanya untuk yang menimpa layar, seperti daftar pilihan dan tooltip.
- **Pristine iOS** untuk ringkasan: sudut membulat 16 px hanya di kartu angka kunci dan kartu grafik, judul besar tebal rata kiri, ruang lega, ikon outline seragam, tab bar di bawah layar HP, dan tema gelap yang mengikuti setelan sistem.

Bentuk kotak dibagi dua: kotak kerja (panel, tabel, pesan) bersudut tajam, kotak ringkasan (kartu angka dan grafik) membulat penuh 16 px. Kontrol seperti tombol, input, dan daftar pilihan hanya membulat di kiri atas dan kanan bawah. Warna: hijau `#007A37` sebagai warna utama (`#34A853` di tema gelap). Latar putih `#FFFFFF` dengan teks `#111111` di tema terang, latar hitam `#000000` dengan teks putih di tema gelap; kotak dipisah garis tipis, tanpa latar abu-abu. Tag dan pesan tidak memakai warna pudar: tag status yang perlu dilihat diisi penuh (hijau, oranye, merah dari palet Material Google, teks putih), tag lainnya polos bergaris; kotak pesan berlatar polos dengan garis tepi warna nadanya. Font [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), huruf buatan Tokotype untuk identitas kota Jakarta.

Angka kunci dikumpulkan dalam satu kartu yang dibagi garis, bukan lima kartu terpisah dengan ikon di pojoknya. Status data contoh tampil sebagai strip tipis di bawah bilah atas, seperti penanda "beta" di situs pemerintah.

Kalau kedua panduan bertabrakan, aksesibilitas yang menang. Contohnya: teks isi tetap 16 px (bukan 13-15 px seperti panduan iOS), dan bilah atas serta tab bar memakai latar solid. Dengan latar transparan plus blur, teks di belakang bilah masih terbaca dan mengganggu.

Komponen interaktif (daftar pilihan, kolom provinsi yang bisa diketik untuk menyaring, segmented control, tabel yang bisa diurutkan, switch, kolom angka dengan tombol tambah-kurang, area seret file, bagian buka-tutup, tooltip) memakai [React Aria Components](https://react-spectrum.adobe.com/react-aria/) dari Adobe. Perilaku keyboard, fokus, dan pembaca layarnya sudah ditangani pustaka; tampilannya ditulis sendiri di `src/styles.css`.

## Menjalankan di lokal

Butuh Node.js 20.19+ atau 22.12+.

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Perintah | Fungsi |
| --- | --- |
| `npm test` | Unit test (Vitest) |
| `npm run test:e2e` | Test end-to-end di Chromium, desktop dan HP (Playwright). Pertama kali, jalankan dulu `npx playwright install chromium` |
| `npm run build` | Build produksi ke `dist/` |
| `npm run data:sample` | Membuat ulang data contoh di `public/data/contoh/` |
| `npm run typecheck`, `npm run format:check` | Pemeriksaan statis (TypeScript, Prettier) |
| `SCREENSHOTS=1 npx playwright test screenshots` | Memperbarui gambar di `docs/screenshots/` |

Proyek ini sengaja tidak memakai Docker. Hasil build-nya cuma file statis, jadi `npm ci && npm run dev` sudah cukup.

## Cara kerja

```mermaid
flowchart LR
  A[public/data/contoh/*.json<br>data contoh per komoditas] -->|fetch saat komoditas dipilih| C
  B[File CSV pengguna] -->|PapaParse di browser| D[csvImport.ts<br>validasi + normalisasi] -->|IndexedDB| C
  C[App.tsx<br>state + pengaturan] --> E[stats.ts<br>rata-rata nasional, perubahan, peringatan]
  E --> F[Ringkasan]
  E --> G[Antar Provinsi]
  SW[Service worker] -. cache .-> A
```

Semua perhitungan ada di `src/lib/` sebagai fungsi murni tanpa React, sehingga bisa dites tanpa browser. Komponen di `src/pages/` hanya menampilkan hasilnya.

**Aturan peringatan.** Harga hari terakhir dibandingkan dengan rata-rata N hari *sebelumnya*. Hari terakhir sengaja tidak ikut dirata-rata, karena kalau ikut, lonjakan akan menaikkan pembandingnya sendiri dan terlihat lebih kecil dari aslinya. Kalau kurang dari separuh periode punya data, status yang keluar adalah "Data kurang", bukan tebakan.

## Keputusan dan trade-off

| Keputusan | Alasan | Harganya |
| --- | --- | --- |
| Grafik dibuat sendiri dengan SVG, bukan Recharts/Chart.js | Cuma butuh dua garis dan tooltip. Library grafik menambah 50-100 KB gzip | Fitur seperti zoom harus ditulis sendiri kalau nanti dibutuhkan |
| Hash routing (`#/provinsi`) | GitHub Pages tidak bisa diarahkan ke `index.html` untuk semua path, jadi refresh di `/provinsi` akan 404 | URL kurang rapi |
| Data contoh sintetis + impor CSV, bukan scraping | API Panel Harga Bapanas tidak terdokumentasi untuk publik. Mengambil datanya tanpa izin rawan melanggar ketentuan dan bisa putus sewaktu-waktu | Demo tidak menampilkan harga sungguhan |
| Data impor disimpan di IndexedDB, bukan localStorage | localStorage dibatasi sekitar 5 MB, sedangkan ekspor setahun penuh bisa lebih besar | Butuh library kecil (`idb-keyval`, kurang dari 1 KB) |
| Font Plus Jakarta Sans hanya subset Latin | Paket aslinya membawa 7 subset (Sirilik, Yunani, dll.) yang semuanya ikut ter-cache PWA | Karakter non-Latin jatuh ke font sistem |
| Naik ditandai merah, turun hijau | Pemakainya pembeli, dan bagi pembeli harga naik adalah kabar buruk. Ini kebalikan dari konvensi grafik saham | Bisa membingungkan orang yang terbiasa membaca grafik saham |
| Validasi form ditulis sendiri (`validationBehavior="aria"`) | Pesan validasi bawaan browser bahasanya ikut setelan browser dan gayanya tidak bisa diatur | Sedikit kode tambahan |
| Komponen dari React Aria, bukan ditulis sendiri atau shadcn/ui | Kolom provinsi dengan 38 pilihan butuh combobox yang bisa disaring dan tetap benar untuk pembaca layar; menulis sendiri rawan salah. React Aria tidak membawa gaya, jadi tampilan tetap mengikuti panduan desain | JS awal naik dari 81 KB menjadi 144 KB gzip. Halaman tabel dan impor dimuat terpisah supaya tidak ikut di unduhan pertama |

## Hasil pengujian

Unit test dan E2E terakhir dijalankan pada 8 Desember 2026 di Windows 11, Node 20.19, Chromium dari Playwright 1.65. Lighthouse diukur pada 30 November 2026.

| Jenis | Hasil |
| --- | --- |
| Unit test (Vitest) | 55 lulus, 0 gagal |
| End-to-end (Playwright, desktop 1280 px + Pixel 7) | 37 lulus, 0 gagal |
| Aksesibilitas (axe-core, WCAG 2.1 AA, 3 halaman x 2 ukuran layar x 2 tema) | 0 pelanggaran |
| Offline | Halaman dan grafik tetap tampil setelah jaringan diputus |
| Build untuk GitHub Pages (`/harga-pangan/`) | Semua file termuat dari subfolder, tanpa 404, dan tetap jalan offline |

Lighthouse 12, build produksi:

| Halaman | Perangkat | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- | --- |
| Ringkasan | HP | 96 | 100 | 100 | 100 |
| Antar Provinsi | HP | 94 | 100 | 100 | 100 |
| Data | HP | 95 | 100 | 100 | 100 |
| Semua halaman | Desktop | 100 | 100 | 100 | 100 |

Rincian per test ada di [docs/laporan-pengujian.md](docs/laporan-pengujian.md).

## Soal data

Data bawaan dibuat oleh `scripts/generate-sample.ts`: 10 komoditas, 38 provinsi, 180 hari sampai 27 November 2026. Harga dasarnya mendekati kisaran eceran 2026. Selisih antar wilayah dibuat sengaja (Papua sekitar 28% lebih mahal dari Jawa), pergerakannya berupa random walk dengan seed tetap, dan ada beberapa lonjakan di tiga minggu terakhir supaya fitur peringatan punya contoh. Sekitar 2% hari dikosongkan untuk meniru provinsi yang tidak melapor.

Untuk data asli, unduh dari [Panel Harga Badan Pangan Nasional](https://panelharga.badanpangan.go.id/) atau sumber lain, ubah ke format satu baris per harga (`tanggal, provinsi, komoditas, harga, satuan`), lalu impor lewat halaman **Data & Pengaturan**. Format ekspor resmi belum saya uji langsung, jadi kemungkinan masih perlu dirapikan di Excel dulu.

## Deploy

Gratis, lewat GitHub Pages:

1. Push repo ini ke GitHub dengan nama `harga-pangan`.
2. Buka **Settings → Pages**, lalu pilih **Source: GitHub Actions**.
3. Setiap push ke `main` akan menjalankan test lalu deploy. Workflow-nya ada di `.github/workflows/ci.yml`.

Situs statis di GitHub Pages tidak tertidur seperti free tier Render atau Railway, jadi demonya tidak pernah "loading lama" saat dibuka recruiter.

## Yang akan saya ubah kalau mengulang

- Menulis adapter khusus untuk format ekspor Panel Harga Bapanas setelah punya file contoh aslinya, supaya pengguna tidak perlu merapikan file di Excel.
- Menambah peta Indonesia (choropleth) di halaman Antar Provinsi. Tabel sudah cukup untuk membaca angka, tapi peta lebih cepat untuk melihat pola wilayah.
- Memindahkan pembuatan data contoh ke CI, supaya file JSON tidak perlu ikut di-commit.

## Struktur

```
src/
  lib/          logika murni: statistik, impor CSV, format angka, pengaturan
  pages/        Ringkasan, Antar Provinsi, Data & Pengaturan
  components/   grafik SVG, komponen form (React Aria), filter, tag status, header
scripts/        pembuat data contoh
tests/unit/     Vitest
tests/e2e/      Playwright: perilaku, aksesibilitas, offline, screenshot
```

## Catatan pengembangan di Windows

Kalau Vitest gagal dengan `Cannot read properties of undefined (reading 'config')`, cek huruf drive di terminal. Terminal VS Code kadang membuka folder sebagai `c:\...` (huruf kecil), sehingga Vitest termuat dua kali dengan path berbeda. Jalankan dari `C:\...` (huruf besar).

## Lisensi

MIT. Font [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) (OFL), ikon dari [Lucide](https://lucide.dev) (ISC).
