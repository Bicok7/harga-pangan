import { useState, type FormEvent } from 'react';
import { Button, DropZone, FileTrigger, Form, Text } from 'react-aria-components';
import { FileUp } from 'lucide-react';
import { Alert } from '../components/Alert';
import { Disclosure, NumberInput, SelectField } from '../components/Fields';
import { buildSeries, guessMapping, missingColumns, type ColumnMapping, type ImportReport } from '../lib/csvImport';
import type { ImportedDataset } from '../lib/dataSource';
import { formatDate } from '../lib/format';
import type { Settings } from '../lib/settings';
import type { DatasetIndex } from '../lib/types';

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const NONE = '__kosong__';

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; required: boolean }[] = [
  { key: 'date', label: 'Kolom tanggal', required: true },
  { key: 'province', label: 'Kolom provinsi', required: true },
  { key: 'commodity', label: 'Kolom komoditas', required: true },
  { key: 'price', label: 'Kolom harga', required: true },
  { key: 'unit', label: 'Kolom satuan', required: false },
];

const EXAMPLE_ROWS = [
  ['2026-11-26', 'Jawa Barat', 'Beras Medium', '13.550', 'kg'],
  ['2026-11-26', 'Bali', 'Beras Medium', '14.050', 'kg'],
  ['27/11/2026', 'Jawa Barat', 'Cabai Rawit Merah', 'Rp 62.500', 'kg'],
];

type Parsed = { fileName: string; headers: string[]; rows: Record<string, string>[] };

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

type Props = {
  index: DatasetIndex;
  imported: ImportedDataset | null;
  settings: Settings;
  onImport: (dataset: ImportedDataset) => Promise<boolean>;
  onUseSample: () => void;
  onSaveSettings: (patch: Partial<Settings>) => void;
};

export function DataPage({ index, imported, settings, onImport, onUseSample, onSaveSettings }: Props) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<{ report: ImportReport; commodities: number; persisted: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const [threshold, setThreshold] = useState(settings.thresholdPct);
  const [windowDays, setWindowDays] = useState(settings.windowDays);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [errors, setErrors] = useState<{ threshold: string | null; window: string | null }>({
    threshold: null,
    window: null,
  });

  async function onFile(file: File | null | undefined) {
    setParsed(null);
    setMapping(null);
    setResult(null);
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError(`Ukuran file ${(file.size / 1024 / 1024).toFixed(1)} MB. Batas maksimal 20 MB.`);
      return;
    }

    setBusy(true);
    try {
      // PapaParse cuma dibutuhkan di sini, jadi tidak ikut dimuat di halaman lain.
      const Papa = (await import('papaparse')).default;
      const text = await file.text();
      const out = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (h) => h.trim(),
      });
      const headers = (out.meta.fields ?? []).filter(Boolean);
      if (headers.length < 4 || out.data.length === 0) {
        setFileError('File tidak terbaca sebagai CSV berisi data. Pastikan baris pertama adalah nama kolom.');
        return;
      }
      setParsed({ fileName: file.name, headers, rows: out.data });
      setMapping(guessMapping(headers));
    } catch {
      setFileError('File gagal dibaca. Coba simpan ulang sebagai CSV (UTF-8) dari Excel.');
    } finally {
      setBusy(false);
    }
  }

  async function onProcess(e: FormEvent) {
    e.preventDefault();
    if (!parsed || !mapping) return;
    setBusy(true);
    const { series, report } = buildSeries(parsed.rows, mapping);
    let persisted = false;
    if (series.length > 0) {
      persisted = await onImport({ fileName: parsed.fileName, savedAt: new Date().toISOString(), series });
    }
    setResult({ report, commodities: series.length, persisted });
    setBusy(false);
  }

  function onSubmitSettings(e: FormEvent) {
    e.preventDefault();
    const next = {
      threshold: inRange(threshold, 1, 100) ? null : 'Isi angka bulat antara 1 dan 100.',
      window: inRange(windowDays, 7, 90) ? null : 'Isi angka bulat antara 7 dan 90.',
    };
    setErrors(next);
    if (next.threshold || next.window) {
      setSettingsSaved(false);
      // Kolom pertama yang salah langsung difokuskan, supaya pengguna keyboard dan pembaca layar
      // tidak perlu mencari letak kesalahannya.
      document.getElementById(next.threshold ? 'ambang' : 'jendela')?.focus();
      return;
    }
    onSaveSettings({ thresholdPct: threshold, windowDays });
    setSettingsSaved(true);
  }

  const missing = mapping ? missingColumns(mapping) : [];

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Data &amp; pengaturan</h1>
          <p>Sumber data yang sedang dipakai, impor data resmi, dan aturan peringatan harga.</p>
        </div>
      </div>

      <div className="section-grid">
        <section className="panel" aria-labelledby="sumber-title">
          <div className="panel-head">
            <h2 id="sumber-title">Sumber data aktif</h2>
          </div>
          <div className="panel-body">
            <dl className="kv">
              <dt>Sumber</dt>
              <dd>{index.kind === 'sample' ? 'Data contoh (sintetis)' : 'Data impor'}</dd>
              <dt>Keterangan</dt>
              <dd>{index.label}</dd>
              <dt>Jumlah komoditas</dt>
              <dd>{index.commodities.length}</dd>
              {imported && (
                <>
                  <dt>Diimpor pada</dt>
                  <dd>{formatDate(imported.savedAt.slice(0, 10))}</dd>
                </>
              )}
            </dl>
            {index.kind === 'imported' && (
              <div className="btn-row" style={{ marginTop: 20 }}>
                <Button className="btn btn-secondary" onPress={onUseSample}>
                  Hapus data impor dan kembali ke data contoh
                </Button>
              </div>
            )}
          </div>
        </section>

        <section className="panel" aria-labelledby="atur-title">
          <div className="panel-head">
            <h2 id="atur-title">Aturan peringatan</h2>
          </div>
          {/* validationBehavior aria: pemeriksaan dilakukan sendiri saat dikirim, dengan pesan berbahasa Indonesia. */}
          <Form className="panel-body stack" style={{ gap: 20 }} onSubmit={onSubmitSettings} validationBehavior="aria">
            <div className="mapping" style={{ margin: 0 }}>
              <NumberInput
                id="ambang"
                label="Ambang kenaikan (%)"
                value={threshold}
                onChange={(v) => {
                  setThreshold(v);
                  setSettingsSaved(false);
                }}
                description="Antara 1 dan 100."
                error={errors.threshold}
              />
              <NumberInput
                id="jendela"
                label="Rata-rata pembanding (hari)"
                value={windowDays}
                onChange={(v) => {
                  setWindowDays(v);
                  setSettingsSaved(false);
                }}
                description="Antara 7 dan 90."
                error={errors.window}
              />
            </div>
            <p>
              Status Waspada muncul kalau harga terakhir sebuah provinsi naik minimal{' '}
              {Number.isNaN(threshold) ? '…' : threshold}% dibanding rata-rata{' '}
              {Number.isNaN(windowDays) ? '…' : windowDays} hari sebelumnya di provinsi yang sama.
            </p>
            <div className="btn-row">
              <Button type="submit" className="btn">
                Simpan pengaturan
              </Button>
            </div>
            {settingsSaved && (
              <Alert tone="success" role="status" title="Pengaturan tersimpan">
                <p>
                  Ambang {settings.thresholdPct}%, rata-rata {settings.windowDays} hari.
                </p>
              </Alert>
            )}
          </Form>
        </section>
      </div>

      <section className="panel" aria-labelledby="impor-title">
        <div className="panel-head">
          <h2 id="impor-title">Impor data dari CSV</h2>
          <p>File diolah di perangkat ini dan tidak dikirim ke server mana pun.</p>
        </div>
        <div className="panel-body">
          <ol className="steps">
            <li>
              <span>
                Unduh data harga dari{' '}
                <a href="https://panelharga.badanpangan.go.id/" target="_blank" rel="noreferrer">
                  Panel Harga Badan Pangan Nasional
                </a>{' '}
                atau sumber lain, lalu simpan sebagai CSV.
              </span>
            </li>
            <li>
              <span>Pastikan satu baris berisi satu harga: tanggal, provinsi, komoditas, harga.</span>
            </li>
            <li>
              <span>Pilih atau seret file ke kotak di bawah, cocokkan kolomnya, lalu proses.</span>
            </li>
          </ol>

          <DropZone
            className="dropzone"
            aria-label="Area impor file CSV"
            onDrop={async (e) => {
              const item = e.items.find((i) => i.kind === 'file');
              if (item && item.kind === 'file') void onFile(await item.getFile());
            }}
          >
            <FileUp size={28} strokeWidth={1.6} aria-hidden="true" />
            <Text slot="label">{parsed ? parsed.fileName : 'Seret file CSV ke sini, atau'}</Text>
            <FileTrigger acceptedFileTypes={['.csv', 'text/csv']} onSelect={(files) => void onFile(files?.[0])}>
              <Button className="btn" isDisabled={busy}>
                {parsed ? 'Ganti file' : 'Pilih file CSV'}
              </Button>
            </FileTrigger>
            <a href={`${import.meta.env.BASE_URL}contoh-impor.csv`} download>
              Unduh contoh file CSV
            </a>
          </DropZone>

          {fileError && (
            <Alert tone="error" role="alert" title="File tidak bisa dipakai" style={{ marginTop: 20 }}>
              <p>{fileError}</p>
            </Alert>
          )}

          {parsed && mapping && (
            <form onSubmit={onProcess} aria-labelledby="mapping-title" style={{ marginTop: 28 }}>
              <h3 id="mapping-title">Cocokkan kolom</h3>
              <p className="muted">
                {parsed.rows.length.toLocaleString('id-ID')} baris terbaca. Kolom yang namanya dikenali sudah dipilih
                otomatis.
              </p>
              <div className="mapping">
                {MAPPING_FIELDS.map((f) => (
                  <SelectField
                    key={f.key}
                    label={
                      <>
                        {f.label}
                        {!f.required && <span className="muted"> (opsional)</span>}
                      </>
                    }
                    options={[
                      { id: NONE, label: f.required ? 'Pilih kolom' : 'Tidak ada (pakai kg)' },
                      ...parsed.headers.map((h) => ({ id: h, label: h })),
                    ]}
                    value={mapping[f.key] || NONE}
                    onChange={(id) => setMapping({ ...mapping, [f.key]: id === NONE ? '' : id })}
                  />
                ))}
              </div>

              <div className="table-wrap framed" tabIndex={0} role="region" aria-label="Pratinjau data">
                <table>
                  <caption>Pratinjau 5 baris pertama</caption>
                  <thead>
                    <tr>
                      {parsed.headers.map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 5).map((row, i) => (
                      <tr key={i}>
                        {parsed.headers.map((h) => (
                          <td key={h}>{row[h]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {missing.length > 0 && (
                <p className="muted" style={{ marginTop: 16 }}>
                  Belum dipilih: {missing.join(', ')}.
                </p>
              )}
              <div className="btn-row" style={{ marginTop: 16 }}>
                <button type="submit" className="btn" disabled={busy || missing.length > 0}>
                  Proses dan pakai data ini
                </button>
              </div>
            </form>
          )}

          {result && <ImportResult {...result} />}

          <Disclosure title="Contoh format yang diterima">
            <div className="table-wrap framed" tabIndex={0} role="region" aria-label="Contoh format CSV">
              <table>
                <thead>
                  <tr>
                    {['tanggal', 'provinsi', 'komoditas', 'harga', 'satuan'].map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {EXAMPLE_ROWS.map((row) => (
                    <tr key={row.join()}>
                      {row.map((cell, i) => (
                        <td key={i}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ marginTop: 12 }}>
              Tanggal boleh YYYY-MM-DD, DD/MM/YYYY, atau DD-MM-YYYY. Harga boleh memakai "Rp" dan titik ribuan.
            </p>
          </Disclosure>
        </div>
      </section>

      <section className="panel" aria-labelledby="tentang-title">
        <div className="panel-head">
          <h2 id="tentang-title">Tentang data contoh</h2>
        </div>
        <div className="panel-body">
          <p style={{ maxWidth: 820 }}>
            Data bawaan aplikasi ini sintetis: dibuat oleh skrip scripts/generate-sample.ts untuk 10 komoditas di 38
            provinsi selama 180 hari. Harga dasarnya mendekati kisaran harga eceran tahun 2026, dengan selisih antar
            wilayah yang disengaja (Papua dan Maluku lebih mahal). Angka ini tidak boleh dikutip sebagai harga resmi.
            Untuk keperluan nyata, impor data dari sumber resmi.
          </p>
        </div>
      </section>
    </div>
  );
}

function ImportResult({
  report,
  commodities,
  persisted,
}: {
  report: ImportReport;
  commodities: number;
  persisted: boolean;
}) {
  const ok = commodities > 0;
  return (
    <div style={{ marginTop: 24 }} className="stack">
      <Alert
        tone={ok ? 'success' : 'error'}
        role="status"
        title={
          ok
            ? `${report.usedRows.toLocaleString('id-ID')} dari ${report.totalRows.toLocaleString('id-ID')} baris dipakai, ${commodities} komoditas.`
            : 'Tidak ada baris yang bisa dipakai.'
        }
      >
        <p>
          {report.skippedCount > 0 && `${report.skippedCount.toLocaleString('id-ID')} baris dilewati. `}
          {report.duplicates > 0 && `${report.duplicates} harga ganda di tanggal yang sama sudah dirata-rata. `}
          {ok && !persisted && 'Penyimpanan browser tidak tersedia, jadi data ini hilang saat halaman ditutup. '}
          {ok && <a href="#/">Lihat ringkasan</a>}
        </p>
      </Alert>

      {report.unknownProvinces.length > 0 && (
        <Alert tone="warning" title={<>Nama provinsi tidak dikenal: {report.unknownProvinces.length}</>}>
          <p>
            Tetap dipakai apa adanya: {report.unknownProvinces.slice(0, 10).join(', ')}
            {report.unknownProvinces.length > 10 && ', …'}. Kalau ini salah ketik, perbaiki di file lalu impor ulang.
          </p>
        </Alert>
      )}

      {report.skipped.length > 0 && (
        <Disclosure title="Lihat baris yang dilewati">
          <ul className="issue-list">
            {report.skipped.map((s) => (
              <li key={s.line}>
                Baris {s.line}: {s.reason}
              </li>
            ))}
            {report.skippedCount > report.skipped.length && (
              <li>dan {report.skippedCount - report.skipped.length} baris lainnya</li>
            )}
          </ul>
        </Disclosure>
      )}
    </div>
  );
}
