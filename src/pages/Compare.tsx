import { useMemo, useState } from 'react';
import { Button, Cell, Column, Row, Table, TableBody, TableHeader, type SortDescriptor } from 'react-aria-components';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Filters } from '../components/Filters';
import { SearchInput, SwitchField } from '../components/Fields';
import { STATUS_ORDER, StatusBadge } from '../components/StatusBadge';
import { formatDate, formatPercent, formatRupiah, trendClass } from '../lib/format';
import type { Settings } from '../lib/settings';
import { compareProvinces, lastValue, nationalAverage, type ProvinceRow } from '../lib/stats';
import type { CommoditySeries, DatasetIndex } from '../lib/types';

type SortKey = 'province' | 'latest' | 'vsNationalPct' | 'change7dPct' | 'status';

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'province', label: 'Provinsi', numeric: false },
  { key: 'latest', label: 'Harga terakhir', numeric: true },
  { key: 'vsNationalPct', label: 'Selisih vs nasional', numeric: true },
  { key: 'change7dPct', label: 'Perubahan 7 hari', numeric: true },
  { key: 'status', label: 'Status', numeric: false },
];

function sortValue(row: ProvinceRow, key: SortKey): string | number | null {
  if (key === 'status') return STATUS_ORDER[row.alert.status];
  return row[key];
}

function SortIcon({ direction }: { direction?: 'ascending' | 'descending' }) {
  const Icon = direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ArrowUpDown;
  return <Icon className="sort-icon" size={16} strokeWidth={1.9} aria-hidden="true" />;
}

type Props = {
  index: DatasetIndex;
  data: CommoditySeries;
  /** Komoditas yang dipilih. Bisa beda dengan data.id selama data barunya masih dimuat. */
  commodityId: string;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onOpenProvince: (province: string) => void;
};

export function Compare({ index, data, commodityId, settings, onChange, onOpenProvince }: Props) {
  const [sort, setSort] = useState<SortDescriptor>({ column: 'latest', direction: 'descending' });
  const [query, setQuery] = useState('');
  const [alertOnly, setAlertOnly] = useState(false);

  const rows = useMemo(() => compareProvinces(data, settings), [data, settings]);
  const nationalLatest = lastValue(nationalAverage(data));
  const alertCount = rows.filter((r) => r.alert.status === 'alert').length;
  const priced = rows.filter((r) => r.latest != null);
  const highest = priced.reduce<ProvinceRow | null>((a, r) => (!a || r.latest! > a.latest! ? r : a), null);
  const lowest = priced.reduce<ProvinceRow | null>((a, r) => (!a || r.latest! < a.latest! ? r : a), null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const key = sort.column as SortKey;
    const filtered = rows.filter(
      (r) => (!q || r.province.toLowerCase().includes(q)) && (!alertOnly || r.alert.status === 'alert'),
    );
    const factor = sort.direction === 'ascending' ? 1 : -1;
    return filtered.sort((a, b) => {
      const va = sortValue(a, key);
      const vb = sortValue(b, key);
      // Nilai kosong selalu di bawah, apa pun arah urutannya.
      if (va == null) return vb == null ? 0 : 1;
      if (vb == null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb, 'id') * factor;
      return ((va as number) - (vb as number)) * factor;
    });
  }, [rows, query, alertOnly, sort]);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Perbandingan antar provinsi</h1>
          <p>
            {data.name}: harga terakhir tiap provinsi dibanding rata-rata nasional, per {data.unit}.
          </p>
        </div>
        <p className="page-meta">Data sampai {formatDate(data.dates[nationalLatest?.index ?? -1])}</p>
      </div>

      <Filters
        commodities={index.commodities}
        commodityId={commodityId}
        onCommodity={(id) => onChange({ commodityId: id })}
      />

      <dl className="card figures" style={{ padding: 0 }}>
        <div className="figure">
          <dt>Berstatus Waspada</dt>
          <dd className={`figure-value ${alertCount > 0 ? 'up' : ''}`}>
            {alertCount} <span className="figure-meta">dari {rows.length}</span>
          </dd>
          <dd className="figure-meta">
            naik minimal {settings.thresholdPct}% dari rata-rata {settings.windowDays} hari
          </dd>
        </div>
        <div className="figure">
          <dt>Rata-rata nasional</dt>
          <dd className="figure-value">{formatRupiah(nationalLatest?.value)}</dd>
          <dd className="figure-meta">per {data.unit}</dd>
        </div>
        <div className="figure">
          <dt>Termahal</dt>
          <dd className="figure-value">{formatRupiah(highest?.latest)}</dd>
          <dd className="figure-meta">{highest?.province ?? 'Tidak ada data'}</dd>
        </div>
        <div className="figure">
          <dt>Termurah</dt>
          <dd className="figure-value">{formatRupiah(lowest?.latest)}</dd>
          <dd className="figure-meta">{lowest?.province ?? 'Tidak ada data'}</dd>
        </div>
      </dl>

      <section className="panel" aria-labelledby="tabel-title">
        <div className="panel-head">
          <h2 id="tabel-title">Semua provinsi</h2>
          <p>Klik nama provinsi untuk melihat trennya.</p>
        </div>
        <div className="toolbar" style={{ borderBottom: '1px solid var(--border)' }}>
          <SearchInput label="Cari provinsi" value={query} onChange={setQuery} placeholder="Contoh: Papua" />
          <SwitchField isSelected={alertOnly} onChange={setAlertOnly}>
            Hanya yang berstatus Waspada
          </SwitchField>
        </div>

        <p className="visually-hidden" aria-live="polite">
          {visible.length} provinsi ditampilkan
        </p>

        <div className="table-wrap">
          <Table aria-label="Tabel perbandingan provinsi" sortDescriptor={sort} onSortChange={setSort}>
            <TableHeader>
              {COLUMNS.map((col) => (
                <Column
                  key={col.key}
                  id={col.key}
                  isRowHeader={col.key === 'province'}
                  allowsSorting
                  className={col.numeric ? 'react-aria-Column num' : 'react-aria-Column'}
                >
                  {({ sortDirection }) => (
                    <span className="col-head">
                      {col.label}
                      <SortIcon direction={sortDirection ?? undefined} />
                    </span>
                  )}
                </Column>
              ))}
            </TableHeader>
            <TableBody
              items={visible}
              renderEmptyState={() => <p className="muted">Tidak ada provinsi yang cocok dengan filter.</p>}
            >
              {(row) => (
                <Row id={row.province}>
                  <Cell>
                    <Button
                      className="link-btn"
                      onPress={() => onOpenProvince(row.province)}
                      aria-label={`Lihat tren ${row.province}`}
                    >
                      {row.province}
                    </Button>
                  </Cell>
                  <Cell className="react-aria-Cell num">
                    {formatRupiah(row.latest)}
                    {row.latestDate && row.latestDate !== data.dates[data.dates.length - 1] && (
                      <span className="row-sub">per {formatDate(row.latestDate)}</span>
                    )}
                  </Cell>
                  <Cell className={`react-aria-Cell num ${trendClass(row.vsNationalPct)}`}>
                    {formatPercent(row.vsNationalPct)}
                  </Cell>
                  <Cell className={`react-aria-Cell num ${trendClass(row.change7dPct)}`}>
                    {formatPercent(row.change7dPct)}
                  </Cell>
                  <Cell>
                    <StatusBadge alert={row.alert} />
                  </Cell>
                </Row>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
