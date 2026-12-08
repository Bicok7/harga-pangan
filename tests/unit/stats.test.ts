import { describe, expect, it } from 'vitest';
import {
  compareProvinces,
  evaluateAlert,
  lastValue,
  nationalAverage,
  niceTicks,
  percentChange,
} from '../../src/lib/stats';
import type { CommoditySeries } from '../../src/lib/types';

const flat = (value: number, length: number) => Array<number | null>(length).fill(value);

describe('lastValue', () => {
  it('melewati hari kosong di ujung', () => {
    expect(lastValue([100, 200, null, null])).toEqual({ value: 200, index: 1 });
  });

  it('null kalau seri kosong semua', () => {
    expect(lastValue([null, null])).toBeNull();
    expect(lastValue([])).toBeNull();
  });
});

describe('nationalAverage', () => {
  it('hanya merata-rata provinsi yang lapor di tanggal itu', () => {
    const data: CommoditySeries = {
      id: 'x',
      name: 'X',
      unit: 'kg',
      dates: ['2026-01-01', '2026-01-02', '2026-01-03'],
      prices: { A: [100, null, null], B: [300, 400, null] },
    };
    expect(nationalAverage(data)).toEqual([200, 400, null]);
  });
});

describe('percentChange', () => {
  it('membandingkan dengan harga 7 hari sebelumnya', () => {
    const series = [100, 101, 102, 103, 104, 105, 106, 110];
    expect(percentChange(series, 7)).toBeCloseTo(10);
  });

  it('mundur ke laporan terdekat kalau tepat 7 hari lalu kosong', () => {
    const series = [100, null, null, null, null, null, null, null, 120];
    // Hari ke-1 (7 hari sebelum indeks 8) kosong, jadi pakai indeks 0.
    expect(percentChange(series, 7)).toBeCloseTo(20);
  });

  it('null kalau tidak ada data pembanding', () => {
    expect(percentChange([null, 100], 7)).toBeNull();
  });
});

describe('evaluateAlert', () => {
  const settings = { windowDays: 10, thresholdPct: 10 };

  it('waspada kalau harga terakhir melewati ambang', () => {
    const result = evaluateAlert([...flat(100, 10), 115], settings);
    expect(result).toMatchObject({ status: 'alert', baseline: 100, latest: 115 });
    if (result.status !== 'insufficient') expect(result.pct).toBeCloseTo(15);
  });

  it('tepat di ambang dihitung waspada', () => {
    expect(evaluateAlert([...flat(100, 10), 110], settings).status).toBe('alert');
  });

  it('normal kalau kenaikan di bawah ambang', () => {
    expect(evaluateAlert([...flat(100, 10), 109], settings).status).toBe('normal');
  });

  it('harga terakhir tidak ikut masuk ke rata-rata pembanding', () => {
    // Kalau hari terakhir ikut dirata-rata, baseline jadi 101.8 dan statusnya normal.
    const result = evaluateAlert([...flat(100, 10), 120], { windowDays: 10, thresholdPct: 19 });
    expect(result.status).toBe('alert');
  });

  it('menolak menilai kalau data pembanding kurang dari separuh window', () => {
    const sparse = [100, null, null, null, null, null, null, null, null, null, 150];
    expect(evaluateAlert(sparse, settings).status).toBe('insufficient');
  });

  it('penurunan harga tidak memicu peringatan', () => {
    expect(evaluateAlert([...flat(100, 10), 70], settings).status).toBe('normal');
  });
});

describe('compareProvinces', () => {
  it('menghitung selisih terhadap rata-rata nasional terakhir', () => {
    const data: CommoditySeries = {
      id: 'x',
      name: 'X',
      unit: 'kg',
      dates: ['2026-01-01', '2026-01-02'],
      prices: { A: [100, 90], B: [100, 110] },
    };
    const rows = compareProvinces(data, { windowDays: 1, thresholdPct: 10 });
    const a = rows.find((r) => r.province === 'A')!;
    const b = rows.find((r) => r.province === 'B')!;
    expect(a.vsNationalPct).toBeCloseTo(-10);
    expect(b.vsNationalPct).toBeCloseTo(10);
    expect(b.latestDate).toBe('2026-01-02');
  });
});

describe('niceTicks', () => {
  it('menghasilkan kelipatan yang rapi dan menutup seluruh rentang', () => {
    const ticks = niceTicks(13_120, 15_870);
    expect(ticks[0]).toBeLessThanOrEqual(13_120);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(15_870);
    const steps = new Set(ticks.slice(1).map((t, i) => t - ticks[i]!));
    expect(steps.size).toBe(1);
    expect([500, 1000]).toContain([...steps][0]);
  });

  it('tetap punya rentang kalau semua nilai sama', () => {
    const ticks = niceTicks(5000, 5000);
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks[0]).toBeLessThan(5000);
  });
});
