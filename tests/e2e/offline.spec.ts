import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('tetap bisa dibuka tanpa internet setelah kunjungan pertama', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop', 'Cukup diuji sekali; perilaku service worker sama di semua viewport.');

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan harga' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Muat ulang sekali supaya service worker mengendalikan halaman dan data komoditas ikut ter-cache.
  await page.reload();
  await expect(page.getByText('Harga terakhir', { exact: true })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan harga' })).toBeVisible();
  await expect(page.getByText('Harga terakhir', { exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: /Grafik harga/ })).toBeVisible();
});

test('manifest PWA lengkap untuk dipasang di layar utama', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest).toMatchObject({ display: 'standalone', lang: 'id', theme_color: '#FFFFFF' });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
});
