import { del, get, set } from 'idb-keyval';
import type { CommoditySeries, DatasetIndex } from './types';

const SAMPLE_BASE = `${import.meta.env.BASE_URL}data/contoh/`;
const IMPORT_KEY = 'imported-dataset-v1';

export type ImportedDataset = {
  fileName: string;
  savedAt: string;
  series: CommoditySeries[];
};

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal memuat ${url} (HTTP ${res.status})`);
  return res.json() as Promise<T>;
}

export function loadSampleIndex(): Promise<DatasetIndex> {
  return fetchJson<DatasetIndex>(`${SAMPLE_BASE}index.json`);
}

export function loadSampleCommodity(id: string): Promise<CommoditySeries> {
  return fetchJson<CommoditySeries>(`${SAMPLE_BASE}${encodeURIComponent(id)}.json`);
}

// IndexedDB bisa ditolak (mode privat, storage diblokir). Kegagalan di sini tidak boleh
// membuat aplikasi mati; paling buruk, data impor tidak tersimpan untuk kunjungan berikutnya.
export async function loadImported(): Promise<ImportedDataset | null> {
  try {
    return (await get<ImportedDataset>(IMPORT_KEY)) ?? null;
  } catch {
    return null;
  }
}

export async function saveImported(dataset: ImportedDataset): Promise<boolean> {
  try {
    await set(IMPORT_KEY, dataset);
    return true;
  } catch {
    return false;
  }
}

export async function clearImported(): Promise<void> {
  try {
    await del(IMPORT_KEY);
  } catch {
    // Tidak ada yang perlu dibersihkan kalau storage memang tidak bisa diakses.
  }
}

export function indexFromImported(dataset: ImportedDataset): DatasetIndex {
  return {
    kind: 'imported',
    label: `Impor dari ${dataset.fileName}`,
    commodities: dataset.series.map(({ id, name, unit }) => ({ id, name, unit })),
  };
}
