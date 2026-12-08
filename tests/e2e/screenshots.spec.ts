import { expect, test } from '@playwright/test';
import { pickCommodity, pickProvince } from './helpers';

// Bukan test perilaku: ini yang menghasilkan gambar di docs/screenshots untuk README.
// Jalankan dengan: npx playwright test screenshots
test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 untuk memperbarui gambar README');

const shots: { name: string; hash: string; setup?: (p: import('@playwright/test').Page) => Promise<void> }[] = [
  {
    name: 'ringkasan',
    hash: '#/',
    setup: async (page) => {
      await pickCommodity(page, 'Cabai Rawit Merah');
      await pickProvince(page, 'Bali');
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const chart = page.getByRole('group', { name: /Grafik harga/ });
      const box = (await chart.boundingBox())!;
      await chart.hover({ position: { x: box.width * 0.55, y: 150 } });
    },
  },
  {
    name: 'antar-provinsi',
    hash: '#/provinsi',
    setup: async (page) => {
      await pickCommodity(page, 'Cabai Rawit Merah');
    },
  },
  {
    name: 'impor',
    hash: '#/data',
    setup: async (page) => {
      await page.locator('input[type=file]').setInputFiles('public/contoh-impor.csv');
      await page.getByRole('button', { name: 'Proses dan pakai data ini' }).click();
      await expect(page.getByText(/baris dipakai/)).toBeVisible();
    },
  },
];

for (const theme of ['terang', 'gelap'] as const) {
  for (const shot of shots) {
    test(`${shot.name} (${theme})`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: theme === 'gelap' ? 'dark' : 'light' });
      await page.goto(`/${shot.hash}`);
      await expect(page.locator('h1')).toBeVisible();
      await shot.setup?.(page);
      // Bilah atas menempel (sticky); tanpa ini dia ikut tergambar di tengah screenshot halaman penuh.
      await page.evaluate(() => window.scrollTo(0, 0));
      const suffix = theme === 'gelap' ? '-gelap' : '';
      await page.screenshot({
        path: `docs/screenshots/${shot.name}-${info.project.name}${suffix}.png`,
        // Di HP tab bar menempel di bawah layar; screenshot satu layar menunjukkan apa yang benar-benar dilihat pengguna.
        fullPage: info.project.name !== 'mobile',
      });
    });
  }
}
