# Laporan Pengujian: Harga Pangan per Provinsi

Tanggal: 29 November 2026, diperbarui 30 November 2026 setelah redesain kedua dan 8 Desember 2026 sebelum rilis
Lingkungan: Windows 11, Node 20.19.5, Chromium (Playwright 1.65), Lighthouse 12
Build: produksi (`npm run build`), disajikan dengan `vite preview`

## Ringkasan

| Pemeriksaan | Hasil |
| --- | --- |
| Typecheck (`tsc`, mode strict) | Lulus, 0 error |
| Unit test | 55 / 55 lulus |
| End-to-end | 37 / 37 lulus (13 dilewati: 12 pembuat screenshot dan 1 test offline yang sengaja hanya dijalankan di desktop) |
| Aksesibilitas axe, WCAG 2.1 AA | 0 pelanggaran di 3 halaman, desktop dan HP, tema terang dan gelap |
| Lighthouse HP | Performance 94-96, Accessibility 100, Best Practices 100, SEO 100 |
| Lighthouse desktop | 100 / 100 / 100 / 100 |
| Ukuran unduhan pertama | JS 144 KB gzip (halaman tabel 17 KB dan impor 10 KB dimuat terpisah), CSS 4,8 KB gzip, font 48 KB. Total precache PWA 654 KB |

## Unit test (Vitest)

| Modul | Fungsi | Jumlah | Yang diuji |
| --- | --- | --- | --- |
| stats | `lastValue` | 2 | Melewati hari kosong di ujung, seri kosong |
| | `nationalAverage` | 1 | Provinsi yang tidak lapor tidak ikut dirata-rata |
| | `percentChange` | 3 | Perbandingan 7 hari, mundur ke laporan terdekat, tidak ada pembanding |
| | `evaluateAlert` | 6 | Di atas ambang, tepat di ambang, di bawah ambang, hari terakhir tidak masuk baseline, data kurang, harga turun |
| | `compareProvinces` | 1 | Selisih terhadap rata-rata nasional |
| | `niceTicks` | 2 | Kelipatan rapi menutup rentang, semua nilai sama |
| csvImport | `parseRupiah` | 16 | `13.500`, `Rp 13.500`, `13.500,50`, `13,500.50`, spasi, dan 6 input yang harus ditolak |
| | `parseDate` | 9 | 3 format tanggal, dan penolakan untuk 31 Februari, bulan 13, format MM/DD |
| | `normalizeProvince` | 2 | Variasi penulisan (Jakarta, D.I. Yogyakarta), nama yang tidak dikenal |
| | `guessMapping` | 2 | Header bahasa Indonesia dan Inggris, kolom wajib yang belum dipetakan |
| | `buildSeries` | 6 | Seri sejajar per tanggal, baris ganda dirata-rata, baris rusak beserta nomor barisnya, provinsi tidak dikenal, data mingguan diberi hari kosong, tanggal di masa depan dan terlalu lama dilewati |
| format | | 4 | Rupiah, rupiah ringkas, persen bertanda, tanggal bahasa Indonesia |
| settings | `sanitize` | 1 | Angka di luar rentang dibatasi, nilai aneh dibuang |

## End-to-end (Playwright)

Setiap test dijalankan di dua ukuran: desktop 1280x900 dan Pixel 7 (412x915).

| Area | Skenario | Desktop | HP |
| --- | --- | --- | --- |
| Ringkasan | Label data contoh, kartu statistik, dan grafik tampil | Lulus | Lulus |
| | Peringatan muncul untuk cabai rawit merah di Bali (naik 21,8%) | Lulus | Lulus |
| | Tidak ada peringatan untuk provinsi yang stabil (Jawa Barat) | Lulus | Lulus |
| | Grafik bisa dibaca dengan keyboard (panah kiri, Home) | Lulus | Lulus |
| | Pilihan periode mengubah rentang grafik | Lulus | Lulus |
| | Pilihan komoditas dan provinsi tetap tersimpan setelah reload | Lulus | Lulus |
| Tema | Tema gelap bisa dipilih, bertahan setelah reload, dan lolos axe di 3 halaman | Lulus | Lulus |
| Tema | Tanpa pilihan manual, tema mengikuti setelan sistem | Lulus | Lulus |
| Antar provinsi | 38 baris, 12 berstatus Waspada | Lulus | Lulus |
| | Urut nama A-Z lalu Z-A | Lulus | Lulus |
| | Filter Waspada (12), cari "kalimantan" (3), pesan saat tidak ada hasil | Lulus | Lulus |
| | Klik nama provinsi membuka ringkasannya | Lulus | Lulus |
| Data | Impor CSV contoh: 17 dari 18 baris dipakai, 1 provinsi tidak dikenal, baris 19 dilaporkan, tetap tersimpan setelah reload, lalu kembali ke data contoh | Lulus | Lulus |
| | File yang bukan CSV data ditolak dengan pesan jelas | Lulus | Lulus |
| | Ambang 500 ditolak dengan pesan di bawah kolom, fokus pindah ke kolom itu, ambang 50 tersimpan dan dipakai di halaman lain | Lulus | Lulus |
| Tata letak | Tidak ada scroll horizontal di ketiga halaman | Lulus | Lulus |
| Aksesibilitas | axe WCAG 2.1 AA di ketiga halaman | Lulus | Lulus |
| PWA | Manifest lengkap (standalone, ikon 192 dan 512) | Lulus | Lulus |
| | Masih bisa dibuka dan grafik tampil setelah jaringan diputus | Lulus | Tidak dijalankan (sama) |

## Lighthouse

| Halaman | Perangkat | Perf | A11y | BP | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ringkasan | HP | 96 | 100 | 100 | 100 | 2,4 s | 0 |
| Antar Provinsi | HP | 94 | 100 | 100 | 100 | 2,7 s | 0 |
| Data | HP | 95 | 100 | 100 | 100 | 2,6 s | 0 |
| Ringkasan | Desktop | 100 | 100 | 100 | 100 | 0,5 s | 0 |
| Antar Provinsi | Desktop | 100 | 100 | 100 | 100 | 0,6 s | 0 |
| Data | Desktop | 100 | 100 | 100 | 100 | 0,6 s | 0 |

LCP HP diukur dengan simulasi jaringan 4G lambat bawaan Lighthouse. Skor performa HP turun 2-4 poin dibanding versi sebelumnya karena JS awal bertambah 63 KB gzip (React Aria Components).

## Bug yang ditemukan saat pengujian

| # | Gejala | Penyebab | Perbaikan | Ditemukan oleh |
| --- | --- | --- | --- | --- |
| 1 | Di HP seluruh halaman melebar, header cuma menutup separuh layar | Item grid punya `min-width: auto`, jadi tabel lebar menarik kolom grid | `grid-template-columns: minmax(0, 1fr)` | Screenshot HP, karena test overflow awalnya ikut lolos |
| 2 | Test overflow lolos padahal halaman melebar | Di emulasi HP, `window.innerWidth` ikut melebar mengikuti konten | Bandingkan dengan `page.viewportSize()` | Membandingkan screenshot dengan hasil test |
| 3 | Skor performa desktop 77, CLS 0,67 | Strip "data contoh" disisipkan di atas `<main>` setelah data dimuat | Strip dipindah ke dalam `<main>`, `main` diberi tinggi minimum | Lighthouse |
| 4 | Tabel yang bisa digulir tidak bisa dijangkau keyboard | Kontainer tabel tidak bisa difokus | `tabIndex={0}` dan `role="region"` dengan label | axe |
| 5 | Ambang 500 tidak tersimpan tanpa pesan yang jelas | Validasi bawaan browser memblokir submit dengan tooltip berbahasa sesuai browser | Validasi sendiri, pesan di bawah kolom, fokus pindah ke kolom yang salah | Test E2E |
| 6 | "Rata-rata" terbaca "Rata - rata" | `tabular-nums` di Inter juga melebarkan tanda hubung | `tabular-nums` hanya dipasang di sel angka | Review screenshot |
| 7 | Fluktuasi cabai di data contoh tidak wajar (naik 3x lipat) | Guncangan nasional dikalikan 4 di generator | Kalibrasi ulang volatilitas | Cek rentang harga setelah generate |
| 8 | SEO 91 | `robots.txt` tidak ada | Menambah `public/robots.txt` | Lighthouse |

## Batasan yang diketahui

- Data bawaan sintetis. Format ekspor resmi Panel Harga Bapanas belum diuji langsung.
- Pengujian hanya di Chromium. Firefox dan Safari belum dijalankan.
- Demo live belum aktif sampai repo di-push dan GitHub Pages dinyalakan.

## Redesain (gabungan Institutional Trust dan Pristine iOS)

| # | Temuan setelah redesain | Ditemukan oleh | Perbaikan |
| --- | --- | --- | --- |
| 1 | Ikon di kartu statistik ditaruh langsung di grup `<dl>`, sehingga struktur definition list tidak valid | axe (`definition-list`) | Ikon dipindah ke dalam `<dt>` |
| 2 | Area isian di bawah garis grafik terpotong jadi garis-garis putih di hari tanpa data, sehingga tampak seperti glitch | Review screenshot | Area dihapus; garis saja sudah cukup dan lebih jujur soal data yang kosong |
| 3 | Tab bar dan bilah atas transparan: teks di belakangnya tetap terbaca walau opasitas 94% | Review screenshot HP | Latar solid |
| 4 | Kartu kelima sendirian di grid dua kolom di HP | Review screenshot HP | Kartu terakhir melebar penuh kalau jumlahnya ganjil |
| 5 | `getByLabel('Provinsi')` di test juga cocok dengan tab bar "Antar Provinsi" | Test E2E | Selector dibuat `exact` |

Lighthouse setelah redesain: HP 98/100/100/100, desktop 100/100/100/100, CLS maksimal 0,049.

## Revisi menu atas

Menu atas sebelumnya berbentuk segmented control: tiga tombol di dalam wadah abu-abu, yang aktif terangkat dengan bayangan. Hasil review: terasa seperti kontrol filter, bukan navigasi. Sekarang menu berupa tautan teks biasa yang langsung menyusul logo, dan halaman aktif ditandai garis 2 px di tepi bawah bilah. Segmented control tetap dipakai untuk pilihan periode, karena di sana memang pilihan, bukan pindah halaman.

Setelah perubahan: 37 test E2E lulus (desktop dan HP), axe 0 pelanggaran di tema terang dan gelap, screenshot diperbarui.

## Redesain kedua: bentuk 50/50 dan komponen React Aria

Hasil review: tampilan masih terasa template karena semua kotak berbentuk kartu bundar 16 px, setiap angka punya kartu sendiri dengan ikon di kotak berwarna, dan pesan berupa blok berwarna penuh. Yang diubah:

- Bentuk dibagi dua. Sudut 6 px (Institutional) untuk tombol, input, panel filter, tabel, pesan, dan tag. Sudut 16 px (iOS) hanya untuk kartu angka kunci dan kartu grafik.
- Lima kartu statistik digabung menjadi satu kartu yang dibagi garis, tanpa ikon dekoratif.
- Pesan memakai latar putih dengan garis warna 5 px di kiri. Tag status bersudut 4 px tanpa titik.
- Tombol sekunder bertepi abu-abu, bukan latar biru muda.
- Logo berupa tiga batang naik tanpa kotak; favicon dan ikon PWA dibuat ulang dari bentuk yang sama.
- Strip "Data contoh" pindah ke bawah bilah atas dan selalu dirender dengan tinggi tetap, supaya tidak menggeser halaman (CLS 0 di semua halaman).
- Halaman Antar Provinsi mendapat kartu ringkasan: jumlah Waspada, rata-rata nasional, provinsi termahal dan termurah.
- Komponen dari React Aria Components 1.22: Select (komoditas, pemetaan kolom), ComboBox yang bisa diketik untuk 38 provinsi, ToggleButtonGroup dengan penanda pilihan yang bergeser (periode), Table dengan pengurutan, SearchField, Switch, NumberField dengan tombol tambah-kurang, DropZone dan FileTrigger untuk impor, Disclosure, dan Tooltip.

| # | Temuan setelah redesain kedua | Ditemukan oleh | Perbaikan |
| --- | --- | --- | --- |
| 1 | Bundle naik ke 205 KB gzip | `npm run build` | Teks bawaan React Aria untuk 33 bahasa lain dibuang (`@react-aria/optimize-locales-plugin`), halaman Antar Provinsi dan Data dimuat terpisah. Unduhan pertama 144 KB |
| 2 | Saat komoditas diganti, seluruh halaman berganti teks "Memuat data…", sehingga kolom provinsi hilang dan fokus keyboard terlempar ke awal halaman | Skrip screenshot gagal mengetik di kolom provinsi | Data lama tetap tampil selama data komoditas baru dimuat |
| 3 | Mengosongkan kolom provinsi membuat React Aria mengirim pilihan kosong; teks yang baru diketik langsung dikembalikan ke provinsi lama | Debug event fokus dan input | Teks kolom dikelola sendiri (`inputValue`), pilihan kosong diabaikan, teks kembali ke provinsi terpilih saat daftar ditutup |
| 4 | Daftar pilihan tertutup bilah atas | Test E2E HP | `z-index` popover di atas bilah atas dan tab bar |
| 5 | Di HP, daftar provinsi baru bisa diklik setelah sekitar 600 ms | Test E2E HP | Bukan bug: React Aria sengaja menunggu keyboard layar terbuka. Test menunggu daftar terlihat penuh sebelum mengklik |
| 6 | NumberField membulatkan 500 menjadi 100 tanpa pesan saat kolom ditinggal | Test E2E (ambang 500) | Batas tidak diberikan ke NumberField; pemeriksaan saat simpan menampilkan pesan dan memindahkan fokus |
| 7 | Baris tabel provinsi terlalu tinggi (68 px) karena tombol nama provinsi 44 px ditambah padding sel | Review screenshot | Sel yang berisi tombol tidak diberi padding atas-bawah tambahan |
| 8 | Filter komoditas tunggal di halaman Antar Provinsi melebar sepanjang halaman | Review screenshot | Lebar maksimal 440 px kalau filternya cuma satu |

Setelah perubahan: typecheck lulus, 53 unit test lulus, 37 test E2E lulus (dijalankan dua kali berturut-turut, 74/74), axe 0 pelanggaran di 3 halaman x 2 ukuran x 2 tema, screenshot diperbarui.

## Perapian kode

- Tema gelap ditulis sekali dengan `light-dark()` dan `color-scheme`, bukan blok variabel yang diulang untuk setelan sistem dan pilihan manual. `styles.css` berkurang sekitar 60 baris.
- Dibuang: kelas CSS yang tidak dipakai, enam ikon yang tidak dipakai lagi, dan `export` pada fungsi yang hanya dipakai di filenya sendiri (dicari dengan knip).
- Komentar yang cuma menceritakan desain dibuang; yang tersisa menjelaskan alasan yang tidak terlihat dari kodenya.
- Prettier dipasang (`npm run format`, `npm run format:check`) dan ikut dicek di CI.

Setelah perapian: typecheck lulus, 53 unit test dan 37 test E2E lulus, termasuk axe di tema terang dan gelap.

## Revisi bentuk, warna, dan font

- Sudut kotak: hanya kiri atas dan kanan bawah yang membulat, dua sudut lainnya tajam. Ditulis sebagai token (`border-radius: 10px 0`), jadi berlaku sama di semua kotak: tombol, input, panel, kartu, pesan, tag.
- Warna diganti dari palet bawaan Tailwind (slate, cyan, merah, hijau standar) ke palet sendiri: navy `#173F66` di atas latar kertas hangat untuk tema terang, grafit dengan aksen biru baja untuk tema gelap. Kontras dicek ulang dengan axe di tema terang dan gelap.
- Font Inter diganti Plus Jakarta Sans. Spasi antarkata ditambah sedikit karena bawaan font ini rapat, sehingga `Rp 89.000` sempat terbaca menempel.
- Favicon dan ikon aplikasi dibuat ulang dengan bentuk sudut dan warna yang sama.

Setelah revisi: 37 test E2E lulus, screenshot diperbarui.

## Revisi bentuk kotak

Bentuk diagonal (hanya kiri atas dan kanan bawah membulat) sekarang khusus untuk kontrol: tombol, input, daftar pilihan, segmented control, dan tag. Kotak dibagi dua: kotak kerja (panel, tabel, pesan, area impor) bersudut tajam, kotak ringkasan (kartu angka, grafik, saldo, ringkasan transaksi, dialog) membulat penuh 16 px. Popover dan tooltip membulat 10 px.

Setelah revisi: semua test E2E lulus lagi (axe tema terang dan gelap), screenshot diperbarui.

## Revisi kotak pesan

Kotak pesan tidak lagi memakai garis warna tebal di kiri. Latarnya sekarang diisi warna nada pesannya (oranye untuk peringatan, merah untuk kesalahan, hijau untuk berhasil, biru untuk info) dengan opasitas 12% lewat `color-mix()`, bertepi tipis dari warna yang sama, dan judul serta ikonnya memakai versi warna yang kontras. Kontras teks dicek ulang dengan axe di tema terang dan gelap; semua test E2E lulus dan screenshot diperbarui.

## Revisi warna

Palet navy di atas kertas hangat diganti warna polos. Warna utama hijau `#007A37`; di tema gelap `#34A853`, bukan hijau neon. Latar putih `#FFFFFF` dengan teks `#111111` di tema terang, latar hitam `#000000` dengan teks putih di tema gelap; kotak dipisah garis tipis, tanpa latar abu-abu.

Semua yang sebelumnya diisi warna pudar (tag, kotak pesan, latar abu-abu kepala tabel, area impor saat file diseret) dibuat tegas: tag "Waspada" dan "Data contoh" diisi oranye penuh, tag "Data impor" diisi hijau, tag "Normal" polos bergaris; kotak pesan berlatar polos dengan garis tepi oranye, merah, hijau, atau warna utama. Kontras dicek ulang dengan axe di tema terang dan gelap. Favicon dan ikon PWA dibuat ulang.

Setelah revisi: 37 test E2E lulus, screenshot diperbarui. Satu kali pembuatan screenshot sempat gagal karena daftar pilihan belum selesai muncul; dijalankan ulang dua kali dan lolos.

## Pemeriksaan sebelum rilis

Tanggal: 8 Desember 2026.

| # | Temuan | Penyebab | Perbaikan | Bukti |
| --- | --- | --- | --- | --- |
| 1 | Data impor mingguan membuat "Perubahan 7 hari" membandingkan dengan 7 laporan sebelumnya (7 minggu), dan pembanding 30 hari menjadi 30 minggu | Statistik menghitung posisi di seri, sedangkan impor hanya menyimpan tanggal yang ada di file | Seri impor selalu harian: hari tanpa laporan diisi kosong | Unit test baru dengan data mingguan |
| 2 | Satu tanggal salah ketik (tahun 1026 atau 2062) membuat seri sepanjang ratusan ribu hari, cukup untuk membuat tab browser macet setelah perbaikan nomor 1 | Rentang tanggal mengikuti tanggal terkecil dan terbesar di file | Tanggal di masa depan dan yang lebih dari 2 tahun sebelum tanggal terbaru dilewati dan dilaporkan per baris | Unit test baru |
| 3 | README masih menyebut kotak pesan berlatar warna dengan opasitas rendah, dan kotak "saldo, dialog" yang tidak ada di aplikasi ini | Sisa teks dari revisi sebelumnya | Teks disesuaikan dengan tampilan sekarang | Dibaca ulang |

Diperiksa juga tanpa perubahan kode:

- Build dengan `BASE_PATH=/harga-pangan/` disajikan dari subfolder seperti GitHub Pages lalu dibuka di Chromium: ketiga halaman tampil, tidak ada request 404 atau error di console, dan setelah jaringan diputus halaman serta grafik tetap tampil dari service worker.
- `npm ci` dengan npm 10 (bawaan Node 22 di CI) menerima lockfile.
- `npm audit --omit=dev`: 0 kerentanan.
- knip: hanya melaporkan `@fontsource-variable/plus-jakarta-sans` sebagai tidak dipakai. Itu salah baca, karena paket ini dipakai lewat `url()` di `src/fonts.css`.
- ESLint tidak dipasang: `typescript-eslint` belum mendukung TypeScript 7 yang dipakai proyek ini. Pemeriksaan statis memakai `tsc` mode strict (`noUnusedLocals`, `noUncheckedIndexedAccess`).

Hasil: typecheck dan Prettier bersih, 55 unit test dan 37 test E2E lulus.
