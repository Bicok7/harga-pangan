import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { commodity, figure, pickCommodity, pickProvince, province } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan harga' })).toBeVisible();
});

test.describe('Ringkasan', () => {
  test('menampilkan data contoh dengan label yang jelas', async ({ page }) => {
    await expect(page.getByText('Data contoh', { exact: true })).toBeVisible();
    await expect(page.getByText('Harga terakhir', { exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: /Grafik harga/ })).toBeVisible();
  });

  test('peringatan muncul untuk provinsi yang harganya melonjak', async ({ page }) => {
    await pickCommodity(page, 'Cabai Rawit Merah');
    await pickProvince(page, 'Bali');
    const banner = page.getByRole('alert');
    await expect(banner).toContainText('Harga cabai rawit merah di Bali naik');
    await expect(figure(page, 'Status peringatan')).toContainText('Waspada');
  });

  test('tidak ada peringatan untuk provinsi yang stabil', async ({ page }) => {
    await pickCommodity(page, 'Cabai Rawit Merah');
    await pickProvince(page, 'Jawa Barat');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(figure(page, 'Status peringatan')).toContainText('Normal');
  });

  test('grafik bisa dibaca dengan keyboard', async ({ page }) => {
    const chart = page.getByRole('group', { name: /Grafik harga/ });
    await chart.focus();
    await expect(page.locator('.chart-tooltip')).toContainText('27 Nov 2026');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.chart-tooltip')).toContainText('26 Nov 2026');
    await page.keyboard.press('Home');
    await expect(page.locator('.chart-tooltip')).toContainText('30 Agu 2026');
  });

  test('periode mengubah rentang grafik', async ({ page }) => {
    await page.getByRole('radio', { name: '30 hari' }).click();
    await expect(page.getByRole('radio', { name: '30 hari' })).toBeChecked();
    await expect(page.getByRole('heading', { name: 'Tren harga 30 hari terakhir' })).toBeVisible();
    await expect(page.getByText('29 Okt 2026 sampai 27 Nov 2026')).toBeVisible();
  });

  test('pilihan tersimpan setelah halaman dimuat ulang', async ({ page }) => {
    await pickCommodity(page, 'Bawang Merah');
    await pickProvince(page, 'Papua');
    await page.reload();
    await expect(commodity(page)).toContainText('Bawang Merah');
    await expect(province(page)).toHaveValue('Papua');
  });
});

test.describe('Antar provinsi', () => {
  test.beforeEach(async ({ page }) => {
    await page.getByRole('link', { name: 'Antar Provinsi' }).click();
    await pickCommodity(page, 'Cabai Rawit Merah');
  });

  test('menampilkan 38 provinsi dan jumlah yang waspada', async ({ page }) => {
    await expect(page.locator('tbody tr')).toHaveCount(38);
    await expect(figure(page, 'Berstatus Waspada')).toContainText('12 dari 38');
  });

  test('urut berdasarkan nama provinsi', async ({ page }) => {
    await page.getByRole('columnheader', { name: /^Provinsi/ }).click();
    await expect(page.locator('tbody tr').first()).toContainText('Aceh');
    await page.getByRole('columnheader', { name: /^Provinsi/ }).click();
    await expect(page.locator('tbody tr').first()).toContainText('Sumatera Utara');
  });

  test('filter waspada dan pencarian', async ({ page }) => {
    // Input switch disembunyikan secara visual; yang diklik pengguna adalah labelnya.
    await page.getByText('Hanya yang berstatus Waspada').click();
    await expect(page.getByRole('switch', { name: 'Hanya yang berstatus Waspada' })).toBeChecked();
    await expect(page.locator('tbody tr')).toHaveCount(12);
    await page.getByLabel('Cari provinsi').fill('kalimantan');
    await expect(page.locator('tbody tr')).toHaveCount(3);
    await page.getByLabel('Cari provinsi').fill('tidak ada');
    await expect(page.getByText('Tidak ada provinsi yang cocok dengan filter.')).toBeVisible();
  });

  test('klik provinsi membuka ringkasannya', async ({ page }) => {
    await page.getByRole('button', { name: 'Lihat tren Nusa Tenggara Timur' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan harga' })).toBeVisible();
    await expect(province(page)).toHaveValue('Nusa Tenggara Timur');
  });
});

test.describe('Data dan pengaturan', () => {
  test.beforeEach(async ({ page }) => {
    await page.getByRole('link', { name: 'Data & Pengaturan' }).click();
  });

  test('impor CSV, laporan baris, lalu kembali ke data contoh', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles('public/contoh-impor.csv');
    await expect(page.getByText('18 baris terbaca')).toBeVisible();
    await expect(page.getByRole('button', { name: /Kolom harga/ })).toContainText('harga');

    await page.getByRole('button', { name: 'Proses dan pakai data ini' }).click();
    await expect(page.getByText('17 dari 18 baris dipakai, 2 komoditas.')).toBeVisible();
    await expect(page.getByText('Nama provinsi tidak dikenal: 1')).toBeVisible();
    await page.getByText('Lihat baris yang dilewati').click();
    await expect(page.getByText('Baris 19: Harga tidak terbaca: "-"')).toBeVisible();

    await expect(page.getByText('Data contoh', { exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'Ringkasan', exact: true }).click();
    await expect(commodity(page)).toContainText('Beras Medium');

    await page.reload();
    await expect(page.getByText('Data contoh', { exact: true })).toHaveCount(0);

    await page.getByRole('link', { name: 'Data & Pengaturan' }).click();
    await page.getByRole('button', { name: 'Hapus data impor dan kembali ke data contoh' }).click();
    await expect(page.getByText('Data contoh', { exact: true })).toBeVisible();
  });

  test('menolak file yang bukan CSV data', async ({ page }) => {
    await page.locator('input[type=file]').setInputFiles({
      name: 'catatan.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('cuma satu kolom\nhalo\n'),
    });
    await expect(page.getByRole('alert')).toContainText('File tidak bisa dipakai');
  });

  test('pengaturan ambang divalidasi lalu dipakai di halaman lain', async ({ page }) => {
    const ambang = page.getByRole('textbox', { name: 'Ambang kenaikan (%)' });
    await ambang.fill('500');
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
    await expect(page.getByText('Isi angka bulat antara 1 dan 100.')).toBeVisible();
    await expect(ambang).toHaveAttribute('aria-invalid', 'true');
    await expect(ambang).toBeFocused();

    await ambang.fill('50');
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
    await expect(page.getByText('Ambang 50%, rata-rata 30 hari.')).toBeVisible();

    await page.getByRole('link', { name: 'Antar Provinsi' }).click();
    await expect(figure(page, 'Berstatus Waspada')).toContainText('0 dari 38');
  });
});

test('tidak ada scroll horizontal di halaman mana pun', async ({ page }) => {
  for (const hash of ['#/', '#/provinsi', '#/data']) {
    await page.goto(`/${hash}`);
    await expect(page.locator('h1')).toBeVisible();
    // Bandingkan dengan lebar viewport asli: di emulasi HP, window.innerWidth ikut melebar
    // mengikuti konten, jadi tidak bisa dipakai untuk mendeteksi masalah ini.
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, `lebar halaman ${hash}`).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});

test('lolos pemeriksaan aksesibilitas axe (WCAG 2.1 AA)', async ({ page }) => {
  for (const hash of ['#/', '#/provinsi', '#/data']) {
    await page.goto(`/${hash}`);
    await expect(page.locator('h1')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => `${hash} ${v.id}: ${v.help}`)).toEqual([]);
  }
});

test('tema gelap: bisa dipilih, bertahan setelah reload, dan tetap lolos axe', async ({ page }) => {
  await page.getByRole('button', { name: 'Pakai tema gelap' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Pakai tema terang' })).toBeVisible();

  for (const hash of ['#/', '#/provinsi', '#/data']) {
    await page.goto(`/${hash}`);
    await expect(page.locator('h1')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => `gelap ${hash} ${v.id}: ${v.help}`)).toEqual([]);
  }
});

test('tanpa pilihan manual, tema mengikuti setelan sistem', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(0, 0, 0)');
});
