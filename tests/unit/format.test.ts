import { describe, expect, it } from 'vitest';
import { formatDate, formatPercent, formatRupiah, formatRupiahShort } from '../../src/lib/format';
import { sanitize, DEFAULT_SETTINGS } from '../../src/lib/settings';

describe('format', () => {
  it('rupiah memakai titik ribuan tanpa desimal', () => {
    expect(formatRupiah(13500)).toBe('Rp 13.500');
    expect(formatRupiah(null)).toBe('–');
  });

  it('rupiah ringkas untuk sumbu grafik', () => {
    expect(formatRupiahShort(45000)).toBe('45 rb');
    expect(formatRupiahShort(1_250_000)).toBe('1,3 jt');
  });

  it('persen bertanda dan memakai koma desimal', () => {
    expect(formatPercent(4.25)).toBe('+4,3%');
    expect(formatPercent(-12)).toBe('−12,0%');
    expect(formatPercent(0.01)).toBe('0,0%');
  });

  it('tanggal dalam bahasa Indonesia', () => {
    expect(formatDate('2026-08-17')).toBe('17 Agu 2026');
    expect(formatDate('2026-08-17', false)).toBe('17 Agu');
  });
});

describe('sanitize settings', () => {
  it('membatasi angka di luar rentang dan membuang nilai aneh', () => {
    const s = sanitize({ ...DEFAULT_SETTINGS, thresholdPct: 500, windowDays: -3, rangeDays: 45 });
    expect(s.thresholdPct).toBe(100);
    expect(s.windowDays).toBe(7);
    expect(s.rangeDays).toBe(DEFAULT_SETTINGS.rangeDays);
  });
});
