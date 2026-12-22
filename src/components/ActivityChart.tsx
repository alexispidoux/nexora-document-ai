import { useMemo, useState } from 'react';
import type { InvoiceDocument } from '../types';
import { formatCompactCurrency, toISODate, todayISO } from '../lib/format';

const WIDTH = 720;
const HEIGHT = 240;
const PAD = { top: 18, right: 14, bottom: 30, left: 34 };

/**
 * Activité documentaire : documents traités par jour, calculée à partir des
 * dates d'import réelles des documents du poste de travail.
 */
export function ActivityChart({ documents, days = 14 }: { documents: InvoiceDocument[]; days?: number }) {
  const [hover, setHover] = useState<number | null>(null);

  const points = useMemo(() => {
    // La fenêtre se termine au dernier import connu (les données de démonstration sont datées).
    const anchor = documents.reduce(
      (latest, doc) => (doc.importedAt && doc.importedAt.slice(0, 10) > latest ? doc.importedAt.slice(0, 10) : latest),
      '',
    ) || todayISO();
    const base = new Date(`${anchor}T12:00:00`);
    const result: { date: string; label: string; count: number; amount: number }[] = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const d = new Date(base);
      d.setDate(d.getDate() - offset);
      const date = toISODate(d);
      const dayDocs = documents.filter((doc) => doc.importedAt.slice(0, 10) === date);
      result.push({
        date,
        label: d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
        count: dayDocs.length,
        amount: dayDocs.reduce((sum, doc) => sum + (doc.amountTTC ?? 0), 0),
      });
    }
    return result;
  }, [documents, days]);

  const max = Math.max(3, ...points.map((p) => p.count));
  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW;
  const xFor = (i: number) => PAD.left + i * stepX;
  const yFor = (value: number) => PAD.top + innerH - (value / max) * innerH;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xFor(i).toFixed(1)},${yFor(p.count).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${xFor(points.length - 1).toFixed(1)},${PAD.top + innerH} L${PAD.left},${
    PAD.top + innerH
  } Z`;

  const total = points.reduce((sum, p) => sum + p.count, 0);
  const totalAmount = points.reduce((sum, p) => sum + p.amount, 0);
  const active = hover !== null ? points[hover] : null;

  return (
    <div className="chart">
      <div className="chart-meta">
        <div>
          <span className="chart-total">{total}</span>
          <span className="chart-total-label">documents sur {days} jours</span>
        </div>
        <div className="chart-amount">
          {formatCompactCurrency(totalAmount)} <span>traités</span>
        </div>
      </div>

      <div className="chart-canvas">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Activité de traitement documentaire par jour">
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2457e6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2457e6" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = PAD.top + innerH * ratio;
            const value = Math.round(max * (1 - ratio));
            return (
              <g key={ratio}>
                <line x1={PAD.left} y1={y} x2={WIDTH - PAD.right} y2={y} stroke="#e8edf4" strokeWidth="1" />
                <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
                  {value}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#chartFill)" />
          <path d={linePath} fill="none" stroke="#2457e6" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />

          {points.map((p, i) => (
            <g key={p.date}>
              <circle
                cx={xFor(i)}
                cy={yFor(p.count)}
                r={hover === i ? 4.4 : 2.8}
                fill="#ffffff"
                stroke="#2457e6"
                strokeWidth="2"
              />
              <rect
                x={xFor(i) - stepX / 2}
                y={PAD.top}
                width={stepX}
                height={innerH + PAD.bottom}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
              {i % 2 === 0 || points.length <= 10 ? (
                <text x={xFor(i)} y={HEIGHT - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">
                  {p.label}
                </text>
              ) : null}
            </g>
          ))}
        </svg>

        {active ? (
          <div
            className="chart-tooltip"
            style={{ left: `${(xFor(hover ?? 0) / WIDTH) * 100}%` }}
          >
            <strong>{active.count} document{active.count > 1 ? 's' : ''}</strong>
            <span>{active.label}</span>
            <span>{active.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} € TTC</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
