import type { CommoditySeries, Series } from './types';

export function lastValue(series: Series): { value: number; index: number } | null {
  for (let i = series.length - 1; i >= 0; i--) {
    const value = series[i];
    if (value != null) return { value, index: i };
  }
  return null;
}

function mean(values: Iterable<number | null>): number | null {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (v == null) continue;
    sum += v;
    count++;
  }
  return count === 0 ? null : sum / count;
}

/** Rata-rata semua provinsi per tanggal. Provinsi yang tidak lapor di hari itu tidak ikut dihitung. */
export function nationalAverage(data: CommoditySeries): Series {
  const provinces = Object.values(data.prices);
  return data.dates.map((_, i) => mean(provinces.map((s) => s[i] ?? null)));
}

/**
 * Persen perubahan harga terakhir dibanding harga `days` hari sebelumnya.
 * Kalau tepat di hari itu kosong, mundur ke laporan terdekat sebelumnya.
 */
export function percentChange(series: Series, days: number): number | null {
  const last = lastValue(series);
  if (!last) return null;
  const earlier = lastValue(series.slice(0, Math.max(0, last.index - days + 1)));
  if (!earlier || earlier.value === 0) return null;
  return ((last.value - earlier.value) / earlier.value) * 100;
}

export type AlertSettings = {
  /** Jumlah hari untuk rata-rata pembanding. */
  windowDays: number;
  /** Persen kenaikan di atas rata-rata yang dianggap perlu diwaspadai. */
  thresholdPct: number;
};

export const DEFAULT_ALERT_SETTINGS: AlertSettings = { windowDays: 30, thresholdPct: 10 };

export type AlertResult =
  { status: 'alert' | 'normal'; latest: number; baseline: number; pct: number } | { status: 'insufficient' };

/**
 * Bandingkan harga terakhir dengan rata-rata `windowDays` hari sebelumnya.
 * Hari terakhir tidak ikut masuk ke rata-rata supaya lonjakan tidak menutupi dirinya sendiri.
 * Butuh minimal separuh window terisi; kalau kurang, hasilnya `insufficient`, bukan tebakan.
 */
export function evaluateAlert(series: Series, settings: AlertSettings): AlertResult {
  const last = lastValue(series);
  if (!last) return { status: 'insufficient' };

  const window = series.slice(Math.max(0, last.index - settings.windowDays), last.index);
  const filled = window.filter((v) => v != null).length;
  if (filled < Math.ceil(settings.windowDays / 2)) return { status: 'insufficient' };

  const baseline = mean(window)!;
  const pct = ((last.value - baseline) / baseline) * 100;
  return {
    status: pct >= settings.thresholdPct ? 'alert' : 'normal',
    latest: last.value,
    baseline,
    pct,
  };
}

export type ProvinceRow = {
  province: string;
  latest: number | null;
  latestDate: string | null;
  vsNationalPct: number | null;
  change7dPct: number | null;
  alert: AlertResult;
};

export function compareProvinces(data: CommoditySeries, settings: AlertSettings): ProvinceRow[] {
  const nationalLatest = lastValue(nationalAverage(data))?.value ?? null;

  return Object.entries(data.prices).map(([province, series]) => {
    const last = lastValue(series);
    return {
      province,
      latest: last?.value ?? null,
      latestDate: last ? (data.dates[last.index] ?? null) : null,
      vsNationalPct: last && nationalLatest ? ((last.value - nationalLatest) / nationalLatest) * 100 : null,
      change7dPct: percentChange(series, 7),
      alert: evaluateAlert(series, settings),
    };
  });
}

/** Angka sumbu yang enak dibaca: kelipatan 1, 2, 2.5, atau 5 dikali pangkat 10. */
export function niceTicks(min: number, max: number, target = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const rawStep = (max - min) / target;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rawStep)!;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-9; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  if (ticks[ticks.length - 1]! < max) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}
