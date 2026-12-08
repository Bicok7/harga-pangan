import { PROVINCES } from './provinces';
import type { CommoditySeries } from './types';

export type ColumnMapping = {
  date: string;
  province: string;
  commodity: string;
  price: string;
  /** Opsional. Kalau kosong, satuan dianggap "kg". */
  unit: string;
};

type SkippedRow = { line: number; reason: string };

export type ImportReport = {
  totalRows: number;
  usedRows: number;
  duplicates: number;
  skipped: SkippedRow[];
  skippedCount: number;
  unknownProvinces: string[];
};

const MAX_SKIPPED_LISTED = 50;

/**
 * Riwayat paling lama yang disimpan, dihitung mundur dari tanggal terbaru di file. Grafik paling panjang
 * 180 hari dan pembanding peringatan paling lama 90 hari. Batas ini juga mencegah satu tanggal salah ketik
 * (misalnya tahun 1026) membuat seri ratusan ribu hari.
 */
const MAX_HISTORY_DAYS = 730;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Tanggal hari ini menurut jam perangkat, YYYY-MM-DD. */
function localToday(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
}

/**
 * Menerima "Rp 13.500", "13.500", "13500", "13.500,50", "13,500.50".
 * Titik dan koma diperlakukan sesuai posisinya, bukan sesuai locale mesin.
 */
export function parseRupiah(raw: string): number | null {
  const text = raw.replace(/rp\.?/i, '').replace(/[\s ]/g, '');
  if (!/^\d[\d.,]*$/.test(text)) return null;

  let normalized: string;
  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalSep = lastDot > lastComma ? '.' : ',';
    const thousandSep = decimalSep === '.' ? ',' : '.';
    normalized = text.split(thousandSep).join('').replace(decimalSep, '.');
  } else if (lastDot !== -1 || lastComma !== -1) {
    const sep = lastDot !== -1 ? '.' : ',';
    const groupedThousands = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`);
    normalized = groupedThousands.test(text) ? text.split(sep).join('') : text.replace(sep, '.');
  } else {
    normalized = text;
  }

  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Menerima YYYY-MM-DD, DD/MM/YYYY, dan DD-MM-YYYY. Mengembalikan YYYY-MM-DD. */
export function parseDate(raw: string): string | null {
  const text = raw.trim();
  let y: number, m: number, d: number;

  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    return null;
  }

  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

const PROVINCE_ALIASES: Record<string, string> = {
  jakarta: 'DKI Jakarta',
  'dki jakarta': 'DKI Jakarta',
  yogyakarta: 'DI Yogyakarta',
  'd.i. yogyakarta': 'DI Yogyakarta',
  'di yogyakarta': 'DI Yogyakarta',
  'daerah istimewa yogyakarta': 'DI Yogyakarta',
  'bangka belitung': 'Kepulauan Bangka Belitung',
  'kep. bangka belitung': 'Kepulauan Bangka Belitung',
  'kep. riau': 'Kepulauan Riau',
  ntb: 'Nusa Tenggara Barat',
  ntt: 'Nusa Tenggara Timur',
};

const PROVINCE_BY_KEY = new Map(PROVINCES.map((p) => [p.toLowerCase(), p as string]));

/** Menyamakan penulisan nama provinsi. Nama yang tidak dikenal tetap dipakai apa adanya. */
export function normalizeProvince(raw: string): { name: string; known: boolean } {
  const key = raw
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/^provinsi /, '');
  const name = PROVINCE_BY_KEY.get(key) ?? PROVINCE_ALIASES[key];
  return name ? { name, known: true } : { name: raw.trim(), known: false };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const HEADER_HINTS: Record<keyof ColumnMapping, RegExp> = {
  date: /^(tanggal|tgl|date|periode)$/i,
  province: /^(provinsi|province|wilayah|nama[_ ]?provinsi)$/i,
  commodity: /^(komoditas|commodity|nama[_ ]?komoditas|nama[_ ]?barang)$/i,
  price: /^(harga|price|nilai|harga[_ ]?rata[_ -]?rata)$/i,
  unit: /^(satuan|unit)$/i,
};

export function guessMapping(headers: string[]): ColumnMapping {
  const pick = (key: keyof ColumnMapping) => headers.find((h) => HEADER_HINTS[key].test(h.trim())) ?? '';
  return {
    date: pick('date'),
    province: pick('province'),
    commodity: pick('commodity'),
    price: pick('price'),
    unit: pick('unit'),
  };
}

export function missingColumns(mapping: ColumnMapping): string[] {
  const labels: Record<string, string> = {
    date: 'Tanggal',
    province: 'Provinsi',
    commodity: 'Komoditas',
    price: 'Harga',
  };
  return Object.entries(labels)
    .filter(([key]) => !mapping[key as keyof ColumnMapping])
    .map(([, label]) => label);
}

/**
 * Mengubah baris CSV format panjang (satu baris = satu harga) menjadi seri per komoditas.
 * Harga ganda untuk komoditas, provinsi, dan tanggal yang sama dirata-rata, lalu dicatat di laporan.
 *
 * Tanggal di hasil selalu harian tanpa loncatan. Statistik menghitung "7 hari" dan "30 hari" sebagai
 * jumlah posisi di seri, jadi data mingguan harus diberi hari kosong di antaranya. Kalau tidak,
 * "perubahan 7 hari" diam-diam menjadi perubahan 7 minggu.
 */
export function buildSeries(
  rows: Record<string, string>[],
  mapping: ColumnMapping,
  today = localToday(),
): { series: CommoditySeries[]; report: ImportReport } {
  type Bucket = { name: string; unit: string; values: Map<string, Map<string, number[]>> };
  const buckets = new Map<string, Bucket>();
  const skipped: SkippedRow[] = [];
  const unknownProvinces = new Set<string>();
  let skippedCount = 0;
  let usedRows = 0;

  const skip = (line: number, reason: string) => {
    skippedCount++;
    if (skipped.length < MAX_SKIPPED_LISTED) skipped.push({ line, reason });
  };

  // Satu hari kelonggaran untuk perangkat yang jamnya di zona waktu lain dari sumber data.
  const latestAllowed = addDays(today, 1);
  const parsedDates = rows.map((row) => parseDate(row[mapping.date] ?? ''));
  const newest = parsedDates.reduce<string | null>((a, d) => (d && d <= latestAllowed && (!a || d > a) ? d : a), null);
  const oldestAllowed = newest ? addDays(newest, -(MAX_HISTORY_DAYS - 1)) : '';

  rows.forEach((row, i) => {
    // +2: baris 1 adalah header, dan nomor baris dihitung dari 1.
    const line = i + 2;
    const date = parsedDates[i];
    const provinceRaw = (row[mapping.province] ?? '').trim();
    const commodityName = (row[mapping.commodity] ?? '').trim();
    const price = parseRupiah(row[mapping.price] ?? '');

    if (!date) return skip(line, `Tanggal tidak terbaca: "${row[mapping.date] ?? ''}"`);
    if (date > latestAllowed) return skip(line, `Tanggal ${date} belum terjadi`);
    if (date < oldestAllowed) return skip(line, `Tanggal ${date} lebih dari 2 tahun sebelum tanggal terbaru di file`);
    if (!provinceRaw) return skip(line, 'Provinsi kosong');
    if (!commodityName) return skip(line, 'Komoditas kosong');
    if (price == null) return skip(line, `Harga tidak terbaca: "${row[mapping.price] ?? ''}"`);

    const province = normalizeProvince(provinceRaw);
    if (!province.known) unknownProvinces.add(province.name);

    const id = slugify(commodityName);
    let bucket = buckets.get(id);
    if (!bucket) {
      const unit = (mapping.unit && row[mapping.unit]?.trim()) || 'kg';
      bucket = { name: commodityName, unit, values: new Map() };
      buckets.set(id, bucket);
    }
    let byDate = bucket.values.get(province.name);
    if (!byDate) bucket.values.set(province.name, (byDate = new Map()));
    const list = byDate.get(date) ?? [];
    list.push(price);
    byDate.set(date, list);
    usedRows++;
  });

  let duplicates = 0;
  const series: CommoditySeries[] = [];
  for (const [id, bucket] of buckets) {
    let first = '9999-12-31';
    let last = '0000-01-01';
    for (const byDate of bucket.values.values()) {
      for (const d of byDate.keys()) {
        if (d < first) first = d;
        if (d > last) last = d;
      }
    }
    const dates: string[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) dates.push(d);

    const prices: CommoditySeries['prices'] = {};
    for (const [province, byDate] of bucket.values) {
      prices[province] = dates.map((d) => {
        const list = byDate.get(d);
        if (!list) return null;
        duplicates += list.length - 1;
        return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
      });
    }
    series.push({ id, name: bucket.name, unit: bucket.unit, dates, prices });
  }
  series.sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return {
    series,
    report: {
      totalRows: rows.length,
      usedRows,
      duplicates,
      skipped,
      skippedCount,
      unknownProvinces: [...unknownProvinces].sort(),
    },
  };
}
