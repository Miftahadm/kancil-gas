import React from 'react';
import { HistogramBin } from '../utils/katrolEngine';

interface DistributionChartProps {
  bins: HistogramBin[];
  rawMean: number;
  katrolMean: number;
  kkm: number;
}

export const DistributionChart: React.FC<DistributionChartProps> = ({
  bins,
  rawMean,
  katrolMean,
  kkm,
}) => {
  const maxCount = Math.max(1, ...bins.flatMap((b) => [b.rawCount, b.katrolCount]));
  const width = 560;
  const height = 220;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const groupW = chartW / bins.length;
  const barW = Math.min(20, groupW * 0.32);

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Distribusi Sebaran Nilai (Asli vs Katrol)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rata-rata Asli <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{rawMean.toFixed(1)}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Rata-rata Katrol <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{katrolMean.toFixed(1)}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Batas KKM <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">{kkm}</span>
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
            Nilai Asli
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-700 dark:bg-emerald-500" />
            Hasil Katrol
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Grafik perbandingan distribusi nilai asli dan hasil katrol"
      >
        {/* Horizontal Grid Lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const y = padTop + chartH * (1 - t);
          const tickVal = Math.round(maxCount * t);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth={1}
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {bins.map((bin, i) => {
          const cx = padLeft + i * groupW + groupW / 2;
          const rawH = (bin.rawCount / maxCount) * chartH;
          const katH = (bin.katrolCount / maxCount) * chartH;
          const rawX = cx - barW - 2;
          const katX = cx + 2;

          return (
            <g key={bin.label}>
              <rect
                x={rawX}
                y={padTop + chartH - rawH}
                width={barW}
                height={Math.max(0, rawH)}
                rx={3}
                className="fill-slate-300 dark:fill-slate-600 transition-all duration-200"
              />
              {bin.rawCount > 0 && (
                <text
                  x={rawX + barW / 2}
                  y={padTop + chartH - rawH - 4}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[9.5px] font-mono"
                >
                  {bin.rawCount}
                </text>
              )}

              <rect
                x={katX}
                y={padTop + chartH - katH}
                width={barW}
                height={Math.max(0, katH)}
                rx={3}
                className="fill-emerald-700 dark:fill-emerald-500 transition-all duration-200"
              />
              {bin.katrolCount > 0 && (
                <text
                  x={katX + barW / 2}
                  y={padTop + chartH - katH - 4}
                  textAnchor="middle"
                  className="fill-emerald-800 dark:fill-emerald-300 text-[9.5px] font-mono font-semibold"
                >
                  {bin.katrolCount}
                </text>
              )}

              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-600 dark:fill-slate-400 text-[10.5px] font-mono"
              >
                {bin.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
