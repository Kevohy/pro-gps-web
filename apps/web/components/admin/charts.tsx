"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fmtDayShort } from "@/lib/orders/format";

/*
 * Small SVG charts for the admin dashboard. One axis each, thin marks,
 * recessive grid, hover/focus tooltip, and a table view for every chart.
 * Series colours come from the validated --color-viz-* tokens.
 */

export type Point = { day: string; value: number };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Round the axis maximum up to a friendly number. */
function niceMax(v: number) {
  if (v <= 0) return 4;
  if (v <= 8) return Math.ceil(v / 4) * 4; // whole-number ticks for small counts
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

export function TrendChart({
  data,
  kind,
  color,
  label,
  format,
  height = 220,
}: {
  data: Point[];
  kind: "area" | "bar";
  color: string;
  label: string;
  format: (n: number) => string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const pad = { l: 40, r: 12, t: 12, b: 26 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const n = data.length;
  const step = n > 0 ? iw / n : iw;
  const x = (i: number) => pad.l + (kind === "bar" ? i * step + step / 2 : n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join("");
  const area = n ? `${line}L${x(n - 1).toFixed(1)},${pad.t + ih}L${x(0).toFixed(1)},${pad.t + ih}Z` : "";
  const barW = Math.max(2, Math.min(28, step - 2));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    const i = kind === "bar" ? Math.floor((px - pad.l) / step) : Math.round(((px - pad.l) / iw) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === "Escape") setHover(null);
  };
  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      <div ref={ref} className="relative min-w-0 overflow-hidden">
        {n === 0 ? (
          <p className="grid place-items-center text-sm text-copy" style={{ height }}>No data for this period.</p>
        ) : table ? (
          <DataTable rows={data.map((d) => [fmtDayShort(d.day), format(d.value)])} head={["Day", label]} height={height} />
        ) : (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${label} by day. Use the arrow keys to read each day.`}
            tabIndex={0}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKey}
            onBlur={() => setHover(null)}
            className="block touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 4"} />
                <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px]">{compact(t)}</text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <text key={d.day} x={x(i)} y={height - 6} textAnchor="middle" className="fill-muted text-[10px]">
                  {fmtDayShort(d.day).replace(/^\w+,?\s/, "")}
                </text>
              ) : null,
            )}
            {kind === "area" ? (
              <>
                <path d={area} style={{ fill: color }} opacity={0.12} />
                <path d={line} style={{ stroke: color }} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {h && hover !== null && (
                  <>
                    <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="stroke-muted" strokeWidth={1} strokeDasharray="3 3" />
                    <circle cx={x(hover)} cy={y(h.value)} r={5} style={{ fill: color }} className="stroke-panel" strokeWidth={2} />
                  </>
                )}
              </>
            ) : (
              data.map((d, i) => {
                const bh = (d.value / max) * ih;
                const r = Math.min(4, barW / 2, bh);
                const x0 = x(i) - barW / 2;
                const y0 = pad.t + ih - bh;
                // Rounded top, square base.
                const path = bh <= 0 ? "" : `M${x0},${pad.t + ih}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + barW - r}Q${x0 + barW},${y0} ${x0 + barW},${y0 + r}V${pad.t + ih}Z`;
                return <path key={d.day} d={path} style={{ fill: color }} opacity={hover === null || hover === i ? 1 : 0.45} />;
              })
            )}
          </svg>
        )}
        {h && hover !== null && !table && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-line bg-panel px-3 py-2 text-xs shadow-lg"
            style={{ left: Math.min(Math.max(x(hover), 70), width - 70), top: 0 }}
          >
            <p className="text-muted">{fmtDayShort(h.day)}</p>
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />
              {format(h.value)}
            </p>
          </div>
        )}
      </div>
      <TableToggle on={table} set={setTable} />
    </div>
  );
}

/** Horizontal bars for ranked categories, labelled directly. */
export function BarList({
  rows,
  color,
  format,
  label,
}: {
  rows: { key: string; label: React.ReactNode; value: number; href?: string; dot?: string }[];
  color?: string;
  format: (n: number) => string;
  label: string;
}) {
  const [table, setTable] = useState(false);
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((t, r) => t + r.value, 0);
  if (!rows.length) return <p className="py-10 text-center text-sm text-copy">No data for this period.</p>;
  return (
    <div>
      {table ? (
        <DataTable rows={rows.map((r) => [typeof r.label === "string" ? r.label : r.key, format(r.value)])} head={["Item", label]} />
      ) : (
        <ul className="space-y-3" aria-label={label}>
          {rows.map((r) => {
            const body = (
              <>
                <span className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 text-ink">
                    {r.dot && <span className={`h-2 w-2 shrink-0 rounded-full ${r.dot}`} aria-hidden />}
                    <span className="truncate">{r.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {format(r.value)}
                    <span className="ml-1.5 text-xs font-normal text-muted">{Math.round((r.value / (total || 1)) * 100)}%</span>
                  </span>
                </span>
                <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface">
                  <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color ?? "var(--color-viz-2)" }} />
                </span>
              </>
            );
            return (
              <li key={r.key}>
                {r.href ? (
                  <Link href={r.href} className="-mx-2 block rounded-lg px-2 py-1 hover:bg-surface">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
      <TableToggle on={table} set={setTable} />
    </div>
  );
}

function TableToggle({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => set(!on)} aria-pressed={on} className="mt-2 text-xs font-semibold text-accent hover:underline">
      {on ? "Show chart" : "View as table"}
    </button>
  );
}

function DataTable({ rows, head, height }: { rows: string[][]; head: string[]; height?: number }) {
  return (
    <div className="overflow-y-auto rounded-lg border border-line" style={{ maxHeight: height }}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i} className={`px-3 py-1.5 ${i ? "text-right tabular-nums" : ""} text-ink`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
