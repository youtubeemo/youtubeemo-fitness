import { useState } from 'react';
import { fmtNum } from '../lib/format';

export interface Point {
  label: string;
  value: number;
}

const W = 340;
const H = 170;
const PAD = { l: 34, r: 10, t: 14, b: 24 };

function niceRange(values: number[], extra: number[] = []): [number, number] {
  const all = [...values, ...extra];
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.12;
  return [min - pad, max + pad];
}

/** Interaktives Liniendiagramm (antippen zeigt den Wert). */
export function LineChart({
  points,
  secondary,
  goal,
  unit = '',
  digits = 1,
  height = H,
}: {
  points: Point[];
  secondary?: Point[];
  goal?: number;
  unit?: string;
  digits?: number;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length === 0) return <p className="py-8 text-center text-sm text-muted">Noch keine Daten</p>;
  const values = points.map((p) => p.value);
  const [min, max] = niceRange(values, [
    ...(secondary?.map((p) => p.value) ?? []),
    ...(goal !== undefined ? [goal] : []),
  ]);
  const iw = W - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const x = (i: number, n = points.length) => PAD.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => PAD.t + ih - ((v - min) / (max - min)) * ih;
  const path = (pts: Point[]) =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(i, pts.length).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${path(points)} L${x(points.length - 1).toFixed(1)},${PAD.t + ih} L${x(0).toFixed(1)},${PAD.t + ih} Z`;
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1];
  const a = active ?? points.length - 1;
  const step = Math.max(1, Math.ceil(points.length / 5));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between px-1">
        <span className="text-xs text-muted">{points[a].label}</span>
        <span className="num text-sm font-bold">
          {fmtNum(points[a].value, digits)} {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        onPointerMove={(e) => {
          const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((px - PAD.l) / iw) * (points.length - 1));
          setActive(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setActive(null)}
        role="img"
        aria-label="Verlaufsdiagramm"
      >
        <defs>
          <linearGradient id="lg-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--app-accent)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--app-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--app-line)"
              strokeDasharray="3 4"
            />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--app-muted)">
              {fmtNum(t, digits > 0 ? 1 : 0)}
            </text>
          </g>
        ))}
        {goal !== undefined && (
          <g>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(goal)}
              y2={y(goal)}
              stroke="var(--app-info)"
              strokeDasharray="6 4"
            />
            <text x={W - PAD.r} y={y(goal) - 4} textAnchor="end" fontSize="10" fill="var(--app-info)">
              Ziel {fmtNum(goal, 1)}
            </text>
          </g>
        )}
        {points.length > 1 && <path d={area} fill="url(#lg-area)" />}
        {secondary && secondary.length > 1 && (
          <path
            d={path(secondary)}
            fill="none"
            stroke="var(--app-muted)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}
        <path
          d={path(points)}
          fill="none"
          stroke="var(--app-accent)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.value)}
            r={i === a ? 5 : points.length < 20 ? 2.5 : 0}
            fill="var(--app-accent)"
          />
        ))}
        <line x1={x(a)} x2={x(a)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--app-muted)" strokeOpacity="0.4" />
        {points.map((p, i) =>
          i % step === 0 || i === points.length - 1 ? (
            <text
              key={`l${i}`}
              x={x(i)}
              y={height - 6}
              textAnchor="middle"
              fontSize="10"
              fill="var(--app-muted)"
            >
              {p.label}
            </text>
          ) : null,
        )}
      </svg>
    </div>
  );
}

export function BarChart({
  points,
  unit = '',
  height = 150,
}: {
  points: Point[];
  unit?: string;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  if (!points.length) return <p className="py-8 text-center text-sm text-muted">Noch keine Daten</p>;
  const max = Math.max(1, ...points.map((p) => p.value));
  const iw = W - 20;
  const bw = Math.min(36, (iw / points.length) * 0.62);
  const ih = height - 34;
  const a = active ?? points.length - 1;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between px-1">
        <span className="text-xs text-muted">{points[a].label}</span>
        <span className="num text-sm font-bold">
          {fmtNum(points[a].value, 0)} {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full select-none"
        role="img"
        aria-label="Balkendiagramm"
      >
        {points.map((p, i) => {
          const cxp = 10 + (iw / points.length) * (i + 0.5);
          const h = (p.value / max) * ih;
          return (
            <g
              key={i}
              onClick={() => setActive(i)}
              onPointerEnter={() => setActive(i)}
              className="cursor-pointer"
            >
              <rect x={cxp - bw / 2} y={8} width={bw} height={ih} fill="transparent" />
              <rect
                x={cxp - bw / 2}
                y={8 + ih - h}
                width={bw}
                height={Math.max(h, p.value > 0 ? 3 : 0)}
                rx={6}
                fill={i === a ? 'var(--app-accent)' : 'var(--app-card2)'}
                stroke={i === a ? 'none' : 'var(--app-line)'}
              />
              <text x={cxp} y={height - 8} textAnchor="middle" fontSize="10" fill="var(--app-muted)">
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
