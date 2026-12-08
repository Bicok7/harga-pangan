import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useElementWidth } from '../hooks/useElementWidth';
import { formatDate, formatRupiah, formatRupiahShort } from '../lib/format';
import { niceTicks } from '../lib/stats';
import type { Series } from '../lib/types';

type ChartLine = {
  label: string;
  values: Series;
  /** Warna diambil dari token tema (--chart-1, --chart-2), jadi ikut berubah di tema gelap. */
  tone: 1 | 2;
  dashed?: boolean;
};

type Props = {
  dates: string[];
  lines: ChartLine[];
  /** Ringkasan untuk pembaca layar, karena isi SVG tidak terbaca sebagai teks. */
  summary: string;
};

const HEIGHT = 320;
const MARGIN = { top: 12, right: 16, bottom: 36, left: 60 };

/** Path SVG yang terputus di hari tanpa data, supaya garis tidak "mengarang" harga. */
function linePath(values: Series, x: (i: number) => number, y: (v: number) => number): string {
  let d = '';
  let penDown = false;
  values.forEach((v, i) => {
    if (v == null) {
      penDown = false;
      return;
    }
    d += `${penDown ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    penDown = true;
  });
  return d;
}

export function TrendChart({ dates, lines, summary }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(wrapRef);
  const [active, setActive] = useState<number | null>(null);

  const innerW = Math.max(100, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const n = dates.length;

  const { yTicks, x, y } = useMemo(() => {
    const all = lines.flatMap((l) => l.values.filter((v): v is number => v != null));
    const ticks = all.length ? niceTicks(Math.min(...all), Math.max(...all), 5) : [0, 1];
    const lo = ticks[0]!;
    const hi = ticks[ticks.length - 1]!;
    return {
      yTicks: ticks,
      x: (i: number) => MARGIN.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW),
      y: (v: number) => MARGIN.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH,
    };
  }, [lines, n, innerW, innerH]);

  const xTickIndices = useMemo(() => {
    const count = Math.max(2, Math.min(n, Math.floor(innerW / 110)));
    if (n <= 1) return [0];
    return Array.from({ length: count }, (_, k) => Math.round((k / (count - 1)) * (n - 1)));
  }, [n, innerW]);

  function indexFromPointer(e: PointerEvent<SVGRectElement>): number {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    return Math.min(n - 1, Math.max(0, Math.round(ratio * (n - 1))));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const current = active ?? n - 1;
    const next =
      e.key === 'ArrowLeft'
        ? current - 1
        : e.key === 'ArrowRight'
          ? current + 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (next == null) return;
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, next)));
  }

  const activeX = active != null ? x(active) : 0;
  const tooltipOnLeft = activeX > width / 2;

  return (
    <div>
      <ul className="legend">
        {lines.map((l) => (
          <li key={l.label}>
            <svg width="28" height="10" aria-hidden="true">
              <line
                x1="0"
                x2="28"
                y1="5"
                y2="5"
                className={`line-${l.tone}`}
                strokeWidth="3"
                strokeDasharray={l.dashed ? '6 4' : undefined}
              />
            </svg>
            {l.label}
          </li>
        ))}
      </ul>

      <div
        ref={wrapRef}
        className="chart"
        tabIndex={0}
        role="group"
        aria-label={`${summary} Tekan panah kiri atau kanan untuk membaca harga per tanggal.`}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
      >
        <svg height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {yTicks.map((t) => (
            <g key={t}>
              <line className="grid-line" x1={MARGIN.left} x2={MARGIN.left + innerW} y1={y(t)} y2={y(t)} />
              <text x={MARGIN.left - 10} y={y(t)} textAnchor="end" dominantBaseline="middle">
                {formatRupiahShort(t)}
              </text>
            </g>
          ))}

          {xTickIndices.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 10} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>
              {formatDate(dates[i], false)}
            </text>
          ))}

          {lines.map((l) => (
            <path
              key={l.label}
              d={linePath(l.values, x, y)}
              fill="none"
              className={`line-${l.tone}`}
              strokeWidth={l.dashed ? 2 : 2.5}
              strokeDasharray={l.dashed ? '6 4' : undefined}
              strokeLinejoin="round"
            />
          ))}

          {active != null && (
            <g>
              <line
                className="cursor-line"
                x1={activeX}
                x2={activeX}
                y1={MARGIN.top}
                y2={MARGIN.top + innerH}
                strokeWidth="1"
              />
              {lines.map((l) => {
                const v = l.values[active];
                return v == null ? null : (
                  <circle
                    key={l.label}
                    className={`dot line-${l.tone}`}
                    cx={activeX}
                    cy={y(v)}
                    r="4.5"
                    strokeWidth="2.5"
                  />
                );
              })}
            </g>
          )}

          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerMove={(e) => setActive(indexFromPointer(e))}
            onPointerDown={(e) => setActive(indexFromPointer(e))}
            onPointerLeave={() => setActive(null)}
          />
        </svg>

        {active != null && (
          <div
            className="chart-tooltip"
            style={tooltipOnLeft ? { right: width - activeX + 12 } : { left: activeX + 12 }}
            aria-live="polite"
          >
            <p>
              <strong>{formatDate(dates[active])}</strong>
            </p>
            {lines.map((l) => (
              <p key={l.label}>
                {l.label}:{' '}
                <strong>{l.values[active] == null ? 'tidak ada laporan' : formatRupiah(l.values[active])}</strong>
              </p>
            ))}
          </div>
        )}
      </div>
      <p className="chart-help">Arahkan kursor, ketuk, atau pakai tombol panah untuk melihat harga per tanggal.</p>
    </div>
  );
}
