const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const plainNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatRupiah(value: number | null | undefined): string {
  return value == null ? '–' : rupiah.format(value).replace(/ /g, ' ');
}

/** Versi ringkas untuk sumbu grafik: "45 rb", "1,2 jt". */
export function formatRupiahShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${percent.format(value / 1_000_000)} jt`;
  if (Math.abs(value) >= 1_000) return `${plainNumber.format(value / 1_000)} rb`;
  return plainNumber.format(value);
}

export function formatPercent(value: number | null | undefined, signed = true): string {
  if (value == null) return '–';
  const text = percent.format(Math.abs(value));
  if (!signed || Math.abs(value) < 0.05) return `${text}%`;
  return `${value > 0 ? '+' : '−'}${text}%`;
}

export function formatDate(iso: string | null | undefined, withYear = true): string {
  if (!iso) return '–';
  const [y, m, d] = iso.split('-');
  const month = MONTHS[Number(m) - 1];
  return withYear ? `${Number(d)} ${month} ${y}` : `${Number(d)} ${month}`;
}

/** Kelas warna untuk perubahan harga. Naik merah, turun hijau: dari sisi pembeli, harga naik itu kabar buruk. */
export function trendClass(pct: number | null): string {
  if (pct == null || Math.abs(pct) < 0.05) return '';
  return pct > 0 ? 'up' : 'down';
}
