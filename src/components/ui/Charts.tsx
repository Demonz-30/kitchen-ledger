import { useState } from 'react';
import { rupiah } from '../../services/units';

export function PulseRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const color =
    clamped >= 80 ? 'var(--success)' : clamped >= 55 ? 'var(--warning)' : 'var(--danger)';

  return (
    <div style={{ position: 'relative', width: 88, height: 88, display: 'grid', placeItems: 'center' }}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-label={`Kitchen Pulse ${clamped}`}>
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="var(--border-glass)"
          strokeWidth="7"
        />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 44 44)"
          style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div style={{ position: 'absolute', textAlign: 'center' }}>
        <strong className="tabular" style={{ fontSize: '1.15rem', display: 'block', lineHeight: 1 }}>
          {clamped}
        </strong>
        <span className="muted" style={{ fontSize: '0.62rem' }}>PULSE</span>
      </div>
    </div>
  );
}

export interface CashFlowPoint {
  label: string;
  income: number;
  expense: number;
}

export function CashFlowBarChart({ data }: { data: CashFlowPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.74rem', alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: 3, background: 'var(--success)' }} /> Masuk
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: 3, background: 'var(--danger)' }} /> Keluar
        </span>
        {hoverIdx !== null && data[hoverIdx] && (
          <span className="chart-tooltip tabular" style={{ marginLeft: 'auto' }}>
            {data[hoverIdx].label}: +{rupiah(data[hoverIdx].income)} / -{rupiah(data[hoverIdx].expense)}
          </span>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, gap: 8, alignItems: 'end', height: 140, paddingTop: 10 }}>
        {data.map((pt, idx) => {
          const inH = Math.max(4, Math.round((pt.income / maxVal) * 106));
          const exH = Math.max(4, Math.round((pt.expense / maxVal) * 106));
          return (
            <div
              key={pt.label}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', gap: 3, alignItems: 'end', height: 110 }}>
                <div
                  style={{
                    width: 10,
                    height: pt.income > 0 ? inH : 3,
                    borderRadius: '4px 4px 2px 2px',
                    background: 'var(--success)',
                    opacity: hoverIdx === null || hoverIdx === idx ? 0.92 : 0.45,
                    transition: 'height 300ms ease, opacity 150ms ease',
                  }}
                />
                <div
                  style={{
                    width: 10,
                    height: pt.expense > 0 ? exH : 3,
                    borderRadius: '4px 4px 2px 2px',
                    background: 'var(--danger)',
                    opacity: hoverIdx === null || hoverIdx === idx ? 0.92 : 0.45,
                    transition: 'height 300ms ease, opacity 150ms ease',
                  }}
                />
              </div>
              <span className="muted" style={{ fontSize: '0.66rem' }}>{pt.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutBreakdown({ slices, centerLabel }: { slices: DonutSlice[]; centerLabel: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 42;
  const circ = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div style={{ display: 'flex', gap: '1.1rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 112, height: 112, display: 'grid', placeItems: 'center' }}>
        <svg width="112" height="112" viewBox="0 0 112 112">
          <circle cx="56" cy="56" r={r} fill="none" stroke="var(--border-glass)" strokeWidth="14" />
          {total > 0 &&
            slices.map((s) => {
              const len = (s.value / total) * circ;
              const dashOffset = -acc;
              acc += len;
              return (
                <circle
                  key={s.label}
                  cx="56"
                  cy="56"
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="14"
                  strokeDasharray={`${len} ${circ - len}`}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 56 56)"
                />
              );
            })}
        </svg>
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          <span className="muted" style={{ fontSize: '0.64rem', display: 'block' }}>{centerLabel}</span>
          <strong className="tabular" style={{ fontSize: '0.78rem' }}>{slices.length} grup</strong>
        </div>
      </div>

      <div className="stack" style={{ flex: 1, minWidth: 160, gap: '0.4rem' }}>
        {slices.map((s) => (
          <div key={s.label} className="row-between" style={{ fontSize: '0.78rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: s.color }} />
              {s.label}
            </span>
            <strong className="tabular">{rupiah(s.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
