import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Alert } from './components/Alert';
import { navigate, useHashRoute } from './hooks/useHashRoute';
import {
  clearImported,
  indexFromImported,
  loadImported,
  loadSampleCommodity,
  loadSampleIndex,
  saveImported,
  type ImportedDataset,
} from './lib/dataSource';
import { loadSettings, saveSettings, type Settings } from './lib/settings';
import type { CommoditySeries, DatasetIndex } from './lib/types';
import { Overview } from './pages/Overview';

// Tabel dan form impor memakai komponen yang lebih berat; dimuat saat halamannya dibuka saja.
const Compare = lazy(() => import('./pages/Compare').then((m) => ({ default: m.Compare })));
const DataPage = lazy(() => import('./pages/DataPage').then((m) => ({ default: m.DataPage })));

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; value: T };

export function App() {
  const route = useHashRoute();
  const mainRef = useRef<HTMLElement>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [index, setIndex] = useState<Load<DatasetIndex>>({ state: 'loading' });
  const [imported, setImported] = useState<ImportedDataset | null>(null);
  const [data, setData] = useState<Load<CommoditySeries>>({ state: 'loading' });
  const [retry, setRetry] = useState(0);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const showSample = useCallback(async () => {
    setIndex({ state: 'loading' });
    try {
      setIndex({ state: 'ready', value: await loadSampleIndex() });
    } catch (e) {
      setIndex({ state: 'error', message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadImported().then((saved) => {
      if (cancelled) return;
      if (saved) {
        setImported(saved);
        setIndex({ state: 'ready', value: indexFromImported(saved) });
      } else {
        void showSample();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showSample, retry]);

  const commodities = index.state === 'ready' ? index.value.commodities : [];
  const commodityId = commodities.some((c) => c.id === settings.commodityId)
    ? settings.commodityId!
    : commodities[0]?.id;

  useEffect(() => {
    if (!commodityId || index.state !== 'ready') return;
    if (index.value.kind === 'imported') {
      const found = imported?.series.find((s) => s.id === commodityId);
      setData(found ? { state: 'ready', value: found } : { state: 'error', message: 'Komoditas tidak ditemukan.' });
      return;
    }
    let cancelled = false;
    // Selama komoditas baru dimuat, halaman tetap menampilkan data lama. Kalau diganti teks "memuat",
    // semua kontrol ikut hilang dan fokus keyboard terlempar ke awal halaman.
    setData((d) => (d.state === 'ready' ? d : { state: 'loading' }));
    loadSampleCommodity(commodityId)
      .then((value) => !cancelled && setData({ state: 'ready', value }))
      .catch((e: Error) => !cancelled && setData({ state: 'error', message: e.message }));
    return () => {
      cancelled = true;
    };
  }, [commodityId, index, imported]);

  async function handleImport(dataset: ImportedDataset): Promise<boolean> {
    const persisted = await saveImported(dataset);
    setImported(dataset);
    setIndex({ state: 'ready', value: indexFromImported(dataset) });
    return persisted;
  }

  async function handleUseSample() {
    await clearImported();
    setImported(null);
    await showSample();
  }

  function openProvince(province: string) {
    updateSettings({ province });
    navigate('ringkasan');
  }

  function renderPage() {
    if (index.state === 'error' || data.state === 'error') {
      const message = index.state === 'error' ? index.message : data.state === 'error' ? data.message : '';
      return (
        <Alert tone="error" role="alert" title="Data gagal dimuat">
          <p>
            {message}.{' '}
            <button type="button" className="link-btn" onClick={() => setRetry((r) => r + 1)}>
              Coba lagi
            </button>
          </p>
        </Alert>
      );
    }
    if (index.state === 'loading' || data.state === 'loading') {
      return (
        <p className="loading" role="status">
          Memuat data…
        </p>
      );
    }

    const common = {
      index: index.value,
      data: data.value,
      commodityId: commodityId ?? data.value.id,
      settings,
      onChange: updateSettings,
    };
    if (route === 'provinsi') return <Compare {...common} onOpenProvince={openProvince} />;
    if (route === 'data') {
      return (
        <DataPage
          index={index.value}
          imported={imported}
          settings={settings}
          onImport={handleImport}
          onUseSample={handleUseSample}
          onSaveSettings={updateSettings}
        />
      );
    }
    return <Overview {...common} />;
  }

  return (
    <>
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        Langsung ke konten utama
      </button>
      <Header route={route} />
      {/* Strip selalu dirender dengan tinggi tetap, juga saat data masih dimuat. Kalau baru muncul
          belakangan, seluruh halaman terdorong ke bawah dan skor CLS Lighthouse anjlok. */}
      <div className="source-strip">
        <p>
          {index.state !== 'ready' ? (
            <span>Memuat sumber data…</span>
          ) : index.value.kind === 'sample' ? (
            <>
              <span className="tag tag-alert">Data contoh</span>
              <span>
                Angka sintetis, bukan harga resmi. <a href="#/data">Impor data resmi</a>
              </span>
            </>
          ) : (
            <>
              <span className="tag tag-info">Data impor</span>
              <span>{index.value.label}</span>
            </>
          )}
        </p>
      </div>
      <main ref={mainRef} tabIndex={-1} id="konten">
        <Suspense
          fallback={
            <p className="loading" role="status">
              Memuat halaman…
            </p>
          }
        >
          {renderPage()}
        </Suspense>
      </main>
      <footer className="site-footer">
        <div>
          <p>Harga Pangan v0.2.0</p>
          <p>Peringatan dihitung di perangkat Anda. Tidak ada data yang dikirim ke server.</p>
        </div>
      </footer>
    </>
  );
}
