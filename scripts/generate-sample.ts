/**
 * Membuat data contoh SINTETIS di public/data/contoh/.
 *
 * Angka di sini bukan data resmi. Harga dasar diperkirakan kasar supaya grafiknya
 * masuk akal, lalu digerakkan dengan random walk ber-seed sehingga hasilnya selalu sama.
 * Untuk data asli, impor CSV ekspor Panel Harga Badan Pangan Nasional lewat halaman Data.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROVINCES } from '../src/lib/provinces.ts';
import type { CommoditySeries } from '../src/lib/types.ts';

const END_DATE = '2026-11-27';
const DAYS = 180;
const OUT_DIR = join(import.meta.dirname, '..', 'public', 'data', 'contoh');

type Spec = {
  id: string;
  name: string;
  unit: string;
  base: number;
  /** Simpangan harian relatif. Cabai jauh lebih liar daripada beras. */
  volatility: number;
  /** Seberapa beda antar provinsi. Bawang dan cabai sangat tergantung jarak dari sentra. */
  regionalSpread: number;
  roundTo: number;
};

const SPECS: Spec[] = [
  {
    id: 'beras-premium',
    name: 'Beras Premium',
    unit: 'kg',
    base: 15400,
    volatility: 0.002,
    regionalSpread: 0.5,
    roundTo: 50,
  },
  {
    id: 'beras-medium',
    name: 'Beras Medium',
    unit: 'kg',
    base: 13500,
    volatility: 0.002,
    regionalSpread: 0.5,
    roundTo: 50,
  },
  {
    id: 'cabai-merah-keriting',
    name: 'Cabai Merah Keriting',
    unit: 'kg',
    base: 42000,
    volatility: 0.03,
    regionalSpread: 1.2,
    roundTo: 250,
  },
  {
    id: 'cabai-rawit-merah',
    name: 'Cabai Rawit Merah',
    unit: 'kg',
    base: 48000,
    volatility: 0.035,
    regionalSpread: 1.2,
    roundTo: 250,
  },
  {
    id: 'bawang-merah',
    name: 'Bawang Merah',
    unit: 'kg',
    base: 36000,
    volatility: 0.018,
    regionalSpread: 1,
    roundTo: 250,
  },
  {
    id: 'bawang-putih-honan',
    name: 'Bawang Putih Honan',
    unit: 'kg',
    base: 39000,
    volatility: 0.008,
    regionalSpread: 0.8,
    roundTo: 250,
  },
  {
    id: 'gula-konsumsi',
    name: 'Gula Konsumsi',
    unit: 'kg',
    base: 18000,
    volatility: 0.003,
    regionalSpread: 0.6,
    roundTo: 50,
  },
  {
    id: 'minyak-goreng-curah',
    name: 'Minyak Goreng Curah',
    unit: 'liter',
    base: 16500,
    volatility: 0.003,
    regionalSpread: 0.6,
    roundTo: 50,
  },
  {
    id: 'telur-ayam-ras',
    name: 'Telur Ayam Ras',
    unit: 'kg',
    base: 29500,
    volatility: 0.007,
    regionalSpread: 0.8,
    roundTo: 50,
  },
  {
    id: 'daging-ayam-ras',
    name: 'Daging Ayam Ras',
    unit: 'kg',
    base: 37000,
    volatility: 0.007,
    regionalSpread: 0.8,
    roundTo: 50,
  },
];

// Perkiraan kasar biaya distribusi relatif terhadap Jawa.
function regionalFactor(province: string): number {
  if (province.startsWith('Papua')) return 1.28;
  if (province.startsWith('Maluku') || province === 'Nusa Tenggara Timur') return 1.14;
  if (province.startsWith('Kalimantan')) return 1.08;
  if (province.startsWith('Sulawesi') || province === 'Gorontalo') return 1.05;
  if (province === 'DKI Jakarta' || province === 'Kepulauan Riau') return 1.06;
  if (/Jawa|Banten|Yogyakarta|Bali/.test(province)) return 1;
  return 1.03;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = 1 - rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function dateRange(end: string, days: number): string[] {
  const out: string[] = [];
  const endMs = Date.parse(`${end}T00:00:00Z`);
  for (let i = days - 1; i >= 0; i--) {
    out.push(new Date(endMs - i * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

function generate(spec: Spec, dates: string[], rand: () => number): CommoditySeries {
  // Guncangan nasional (cuaca, panen) dipakai bersama oleh semua provinsi.
  const national: number[] = [];
  let level = 0;
  for (let i = 0; i < dates.length; i++) {
    level = level * 0.985 + gaussian(rand) * spec.volatility;
    national.push(level);
  }

  // Satu lonjakan regional di 3 minggu terakhir supaya fitur peringatan punya contoh nyata.
  const spikeProvinces = new Set(PROVINCES.filter(() => rand() < (spec.volatility > 0.015 ? 0.25 : 0.08)));

  const prices: Record<string, (number | null)[]> = {};
  for (const province of PROVINCES) {
    const offset = 1 + (regionalFactor(province) - 1) * spec.regionalSpread + gaussian(rand) * 0.02;
    let local = 0;
    prices[province] = dates.map((_, i) => {
      local = local * 0.9 + gaussian(rand) * spec.volatility * 0.3;
      const daysLeft = dates.length - 1 - i;
      const spike = spikeProvinces.has(province) && daysLeft < 21 ? (21 - daysLeft) * 0.012 : 0;
      if (rand() < 0.02) return null;
      const value = spec.base * offset * Math.exp(national[i]! + local + spike);
      return Math.round(value / spec.roundTo) * spec.roundTo;
    });
  }

  return { id: spec.id, name: spec.name, unit: spec.unit, dates, prices };
}

const dates = dateRange(END_DATE, DAYS);
const rand = mulberry32(20261127);
mkdirSync(OUT_DIR, { recursive: true });

for (const spec of SPECS) {
  const series = generate(spec, dates, rand);
  writeFileSync(join(OUT_DIR, `${spec.id}.json`), JSON.stringify(series));
}

writeFileSync(
  join(OUT_DIR, 'index.json'),
  JSON.stringify(
    {
      kind: 'sample',
      label: `Data contoh sintetis, ${DAYS} hari s.d. ${END_DATE}`,
      commodities: SPECS.map(({ id, name, unit }) => ({ id, name, unit })),
    },
    null,
    2,
  ),
);

console.log(`${SPECS.length} komoditas x ${PROVINCES.length} provinsi x ${DAYS} hari -> ${OUT_DIR}`);
