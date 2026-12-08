export type Commodity = {
  id: string;
  name: string;
  unit: string;
};

/** Harga harian. `null` berarti tidak ada laporan di tanggal itu. */
export type Series = (number | null)[];

export type CommoditySeries = Commodity & {
  /** Tanggal ISO (YYYY-MM-DD), urut naik. Semua seri provinsi sejajar dengan array ini. */
  dates: string[];
  prices: Record<string, Series>;
};

type DataSourceKind = 'sample' | 'imported';

export type DatasetIndex = {
  kind: DataSourceKind;
  label: string;
  commodities: Commodity[];
};
