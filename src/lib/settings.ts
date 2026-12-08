import { DEFAULT_ALERT_SETTINGS, type AlertSettings } from './stats';

const KEY = 'harga-pangan:settings';

export type Settings = AlertSettings & {
  commodityId: string | null;
  province: string;
  rangeDays: number;
};

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_ALERT_SETTINGS,
  commodityId: null,
  province: 'Jawa Barat',
  rangeDays: 90,
};

export const RANGE_OPTIONS = [30, 90, 180] as const;

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitize({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Pengaturan cuma kenyamanan; kalau gagal disimpan, aplikasi tetap jalan dengan nilai sekarang.
  }
}

export function sanitize(s: Settings): Settings {
  const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    commodityId: typeof s.commodityId === 'string' ? s.commodityId : null,
    province: typeof s.province === 'string' ? s.province : DEFAULT_SETTINGS.province,
    rangeDays: (RANGE_OPTIONS as readonly number[]).includes(s.rangeDays) ? s.rangeDays : DEFAULT_SETTINGS.rangeDays,
    windowDays: clampInt(s.windowDays, 7, 90, DEFAULT_SETTINGS.windowDays),
    thresholdPct: clampInt(s.thresholdPct, 1, 100, DEFAULT_SETTINGS.thresholdPct),
  };
}
