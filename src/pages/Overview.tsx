import { useMemo } from 'react';
import { Filters } from '../components/Filters';
import { Alert } from '../components/Alert';
import { Disclosure } from '../components/Fields';
import { StatusBadge } from '../components/StatusBadge';
import { TrendChart } from '../components/TrendChart';
import { formatDate, formatPercent, formatRupiah, trendClass } from '../lib/format';
import type { Settings } from '../lib/settings';
import { evaluateAlert, lastValue, nationalAverage, percentChange } from '../lib/stats';
import type { CommoditySeries, DatasetIndex } from '../lib/types';

type Props = {
  index: DatasetIndex;
  data: CommoditySeries;
  /** Komoditas yang dipilih. Bisa beda dengan data.id selama data barunya masih dimuat. */
  commodityId: string;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
};

export function Overview({ index, data, commodityId, settings, onChange }: Props) {
  const provinces = useMemo(() => Object.keys(data.prices), [data]);
  const province = provinces.includes(settings.province) ? settings.province : provinces[0]!;
  const series = data.prices[province] ?? [];

  const national = useMemo(() => nationalAverage(data), [data]);
  const latest = lastValue(series);
  const nationalLatest = lastValue(national);
  const alert = evaluateAlert(series, settings);
  const change7 = percentChange(series, 7);
  const vsNational =
    latest && nationalLatest ? ((latest.value - nationalLatest.value) / nationalLatest.value) * 100 : null;
  const reporting = provinces.filter((p) => data.prices[p]![data.dates.length - 1] != null).length;

  const start = Math.max(0, data.dates.length - settings.rangeDays);
  const dates = data.dates.slice(start);
  const shownSeries = series.slice(start);
  const shownNational = national.slice(start);
  const firstShown = shownSeries.find((v) => v != null);

  const name = data.name.toLowerCase();
  const lastDate = latest ? data.dates[latest.index] : null;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Ringkasan harga</h1>
          <p>
            {data.name} di {province}. Harga eceran dalam rupiah per {data.unit}.
          </p>
        </div>
        <p className="page-meta">Data sampai {formatDate(lastDate)}</p>
      </div>

      <Filters
        commodities={index.commodities}
        commodityId={commodityId}
        onCommodity={(id) => onChange({ commodityId: id })}
        provinces={provinces}
        province={province}
        onProvince={(p) => onChange({ province: p })}
        rangeDays={settings.rangeDays}
        onRange={(d) => onChange({ rangeDays: d })}
      />

      {alert.status === 'alert' && (
        <Alert
          tone="warning"
          role="alert"
          title={
            <>
              Harga {name} di {province} naik {formatPercent(alert.pct, false)} di atas rata-rata {settings.windowDays}{' '}
              hari sebelumnya.
            </>
          }
        >
          <p>
            Harga terakhir {formatRupiah(alert.latest)}, rata-rata pembanding {formatRupiah(alert.baseline)}. Ambang
            peringatan saat ini {settings.thresholdPct}%, bisa diubah di halaman{' '}
            <a href="#/data">Data &amp; Pengaturan</a>.
          </p>
        </Alert>
      )}

      <dl className="card figures" style={{ padding: 0, ['--cols' as string]: 5 }}>
        <div className="figure">
          <dt>Harga terakhir</dt>
          <dd className="figure-value">{formatRupiah(latest?.value)}</dd>
          <dd className="figure-meta">
            per {data.unit}, {formatDate(lastDate)}
          </dd>
        </div>
        <div className="figure">
          <dt>Perubahan 7 hari</dt>
          <dd className={`figure-value ${trendClass(change7)}`}>{formatPercent(change7)}</dd>
          <dd className="figure-meta">dibanding harga 7 hari sebelumnya</dd>
        </div>
        <div className="figure">
          <dt>Rata-rata nasional</dt>
          <dd className="figure-value">{formatRupiah(nationalLatest?.value)}</dd>
          <dd className="figure-meta">
            {reporting} dari {provinces.length} provinsi melapor
          </dd>
        </div>
        <div className="figure">
          <dt>Dibanding nasional</dt>
          <dd className={`figure-value ${trendClass(vsNational)}`}>{formatPercent(vsNational)}</dd>
          <dd className="figure-meta">
            {vsNational == null || Math.abs(vsNational) < 0.05
              ? 'sama dengan rata-rata nasional'
              : vsNational > 0
                ? 'lebih mahal dari rata-rata'
                : 'lebih murah dari rata-rata'}
          </dd>
        </div>
        <div className="figure">
          <dt>Status peringatan</dt>
          <dd>
            <StatusBadge alert={alert} />
          </dd>
          <dd className="figure-meta">
            {alert.status === 'insufficient'
              ? `Butuh minimal ${Math.ceil(settings.windowDays / 2)} hari data pembanding`
              : `${formatPercent(alert.pct)} terhadap rata-rata ${settings.windowDays} hari`}
          </dd>
        </div>
      </dl>

      <section className="card" aria-labelledby="tren-title">
        <div className="card-head">
          <h2 id="tren-title">Tren harga {settings.rangeDays} hari terakhir</h2>
          <p>
            {formatDate(dates[0])} sampai {formatDate(dates[dates.length - 1])}
          </p>
        </div>
        <TrendChart
          dates={dates}
          lines={[
            { label: province, values: shownSeries, tone: 1 },
            { label: 'Rata-rata nasional', values: shownNational, tone: 2, dashed: true },
          ]}
          summary={`Grafik harga ${name} di ${province}, dari ${formatRupiah(firstShown)} menjadi ${formatRupiah(latest?.value)}.`}
        />

        <Disclosure title="Lihat data grafik dalam bentuk tabel">
          <div className="table-wrap framed scroll-y" tabIndex={0} role="region" aria-label="Tabel data grafik">
            <table>
              <caption>
                Harga harian {name}, {province} dan rata-rata nasional, terbaru di atas
              </caption>
              <thead>
                <tr>
                  <th scope="col">Tanggal</th>
                  <th scope="col" className="num">
                    {province}
                  </th>
                  <th scope="col" className="num">
                    Rata-rata nasional
                  </th>
                </tr>
              </thead>
              <tbody>
                {dates
                  .map((d, i) => ({ d, v: shownSeries[i] ?? null, n: shownNational[i] ?? null }))
                  .reverse()
                  .map((row) => (
                    <tr key={row.d}>
                      <th scope="row">{formatDate(row.d)}</th>
                      <td className="num">{row.v == null ? 'Tidak ada laporan' : formatRupiah(row.v)}</td>
                      <td className="num">{formatRupiah(row.n)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </section>
    </div>
  );
}
