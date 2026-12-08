import { describe, expect, it } from 'vitest';
import {
  buildSeries,
  guessMapping,
  missingColumns,
  normalizeProvince,
  parseDate,
  parseRupiah,
} from '../../src/lib/csvImport';
import { percentChange } from '../../src/lib/stats';

describe('parseRupiah', () => {
  it.each([
    ['13500', 13500],
    ['13.500', 13500],
    ['Rp 13.500', 13500],
    ['Rp13.500', 13500],
    ['Rp. 1.250.000', 1250000],
    ['13.500,50', 13500.5],
    ['13,500.50', 13500.5],
    ['13,500', 13500],
    ['13.5', 13.5],
    ['  42 000 ', 42000],
  ])('%s -> %d', (input, expected) => {
    expect(parseRupiah(input)).toBe(expected);
  });

  it.each(['', '-', 'n/a', '0', 'abc', '12a'])('menolak %j', (input) => {
    expect(parseRupiah(input)).toBeNull();
  });
});

describe('parseDate', () => {
  it.each([
    ['2026-11-27', '2026-11-27'],
    ['27/11/2026', '2026-11-27'],
    ['27-11-2026', '2026-11-27'],
    ['1/2/2026', '2026-02-01'],
  ])('%s -> %s', (input, expected) => {
    expect(parseDate(input)).toBe(expected);
  });

  it.each(['31/02/2026', '2026-13-01', '11/27/2026', 'kemarin', ''])('menolak %j', (input) => {
    expect(parseDate(input)).toBeNull();
  });
});

describe('normalizeProvince', () => {
  it('menyamakan variasi penulisan', () => {
    expect(normalizeProvince('jawa barat').name).toBe('Jawa Barat');
    expect(normalizeProvince('Provinsi Jawa  Barat').name).toBe('Jawa Barat');
    expect(normalizeProvince('D.I. Yogyakarta').name).toBe('DI Yogyakarta');
    expect(normalizeProvince('Jakarta').name).toBe('DKI Jakarta');
  });

  it('menandai nama yang tidak dikenal tanpa membuangnya', () => {
    expect(normalizeProvince('Kota Bandung')).toEqual({ name: 'Kota Bandung', known: false });
  });
});

describe('guessMapping', () => {
  it('mengenali header bahasa Indonesia dan Inggris', () => {
    expect(guessMapping(['Tanggal', 'Provinsi', 'Komoditas', 'Harga', 'Satuan'])).toEqual({
      date: 'Tanggal',
      province: 'Provinsi',
      commodity: 'Komoditas',
      price: 'Harga',
      unit: 'Satuan',
    });
    expect(guessMapping(['date', 'province', 'commodity', 'price'])).toMatchObject({
      date: 'date',
      price: 'price',
      unit: '',
    });
  });

  it('melaporkan kolom wajib yang belum dipetakan', () => {
    const mapping = guessMapping(['tanggal', 'harga']);
    expect(missingColumns(mapping)).toEqual(['Provinsi', 'Komoditas']);
  });
});

describe('buildSeries', () => {
  const mapping = { date: 'tgl', province: 'prov', commodity: 'kom', price: 'harga', unit: '' };
  const TODAY = '2026-11-27';

  it('menyusun seri per komoditas dengan tanggal sejajar', () => {
    const { series, report } = buildSeries(
      [
        { tgl: '2026-11-02', prov: 'Jawa Barat', kom: 'Beras Medium', harga: '13.600' },
        { tgl: '2026-11-01', prov: 'Jawa Barat', kom: 'Beras Medium', harga: '13.500' },
        { tgl: '2026-11-02', prov: 'Bali', kom: 'Beras Medium', harga: '14.000' },
      ],
      mapping,
      TODAY,
    );

    expect(report).toMatchObject({ totalRows: 3, usedRows: 3, skippedCount: 0, duplicates: 0 });
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({
      id: 'beras-medium',
      unit: 'kg',
      dates: ['2026-11-01', '2026-11-02'],
      prices: { 'Jawa Barat': [13500, 13600], Bali: [null, 14000] },
    });
  });

  it('merata-rata baris ganda dan mencatat jumlahnya', () => {
    const { series, report } = buildSeries(
      [
        { tgl: '2026-11-01', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: '01/11/2026', prov: 'bali', kom: 'Gula', harga: '18500' },
      ],
      mapping,
      TODAY,
    );
    expect(report.duplicates).toBe(1);
    expect(series[0]!.prices.Bali).toEqual([18250]);
  });

  it('melewati baris rusak dengan alasan dan nomor baris file', () => {
    const { report } = buildSeries(
      [
        { tgl: '2026-11-01', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: 'besok', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: '2026-11-01', prov: 'Bali', kom: 'Gula', harga: '-' },
        { tgl: '2026-11-01', prov: '', kom: 'Gula', harga: '18000' },
      ],
      mapping,
      TODAY,
    );
    expect(report.usedRows).toBe(1);
    expect(report.skipped.map((s) => s.line)).toEqual([3, 4, 5]);
    expect(report.skipped[0]!.reason).toContain('Tanggal');
    expect(report.skipped[1]!.reason).toContain('Harga');
    expect(report.skipped[2]!.reason).toContain('Provinsi');
  });

  it('mencatat provinsi yang tidak dikenal', () => {
    const { report } = buildSeries(
      [{ tgl: '2026-11-01', prov: 'Kota Bandung', kom: 'Gula', harga: '18000' }],
      mapping,
      TODAY,
    );
    expect(report.unknownProvinces).toEqual(['Kota Bandung']);
  });

  it('mengisi hari tanpa laporan, supaya data mingguan tidak terbaca sebagai harian', () => {
    const { series } = buildSeries(
      [
        { tgl: '2026-11-01', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: '2026-11-08', prov: 'Bali', kom: 'Gula', harga: '19800' },
        { tgl: '2026-11-15', prov: 'Bali', kom: 'Gula', harga: '19800' },
      ],
      mapping,
      TODAY,
    );
    const gula = series[0]!;
    expect(gula.dates).toHaveLength(15);
    expect(gula.dates[7]).toBe('2026-11-08');
    expect(gula.prices.Bali!.filter((v) => v != null)).toEqual([18000, 19800, 19800]);
    // Tanpa hari kosong, angka ini akan membandingkan dengan laporan 7 minggu sebelumnya.
    expect(percentChange(gula.prices.Bali!, 7)).toBe(0);
  });

  it('melewati tanggal yang belum terjadi dan yang terlalu jauh di belakang', () => {
    const { series, report } = buildSeries(
      [
        { tgl: '2026-11-20', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: '2062-11-20', prov: 'Bali', kom: 'Gula', harga: '18000' },
        { tgl: '1026-11-20', prov: 'Bali', kom: 'Gula', harga: '18000' },
      ],
      mapping,
      TODAY,
    );
    expect(report.usedRows).toBe(1);
    expect(report.skipped.map((s) => s.line)).toEqual([3, 4]);
    expect(report.skipped[0]!.reason).toContain('belum terjadi');
    expect(report.skipped[1]!.reason).toContain('2 tahun');
    expect(series[0]!.dates).toEqual(['2026-11-20']);
  });
});
