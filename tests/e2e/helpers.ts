import { expect, type Page } from '@playwright/test';

/** Komoditas dipilih lewat daftar pilihan (React Aria Select), bukan &lt;select&gt; bawaan browser. */
export async function pickCommodity(page: Page, name: string) {
  await page.getByRole('button', { name: /Komoditas/ }).click();
  await page.getByRole('option', { name: new RegExp(`^${name}`) }).click();
  await expect(commodity(page)).toContainText(name);
}

/** Provinsi diketik untuk menyaring, lalu dipilih dari daftar, persis seperti pengguna. */
export async function pickProvince(page: Page, name: string) {
  const input = province(page);
  await input.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(name.slice(0, 4));
  // Di perangkat sentuh, React Aria menunda munculnya daftar sampai keyboard layar selesai terbuka
  // (paling lama sekitar 600 ms). Sebelum itu daftarnya ada tapi transparan dan tidak bisa diklik.
  await expect(page.locator('.popover')).toHaveCSS('opacity', '1');
  await page.getByRole('option', { name, exact: true }).click();
  await expect(input).toHaveValue(name);
}

export const commodity = (page: Page) => page.getByRole('button', { name: /Komoditas/ });
export const province = (page: Page) => page.getByRole('combobox', { name: 'Provinsi' });
export const figure = (page: Page, label: string) => page.locator('.figure').filter({ hasText: label });
