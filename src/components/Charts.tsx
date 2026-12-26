import React from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondary?: number;
  color?: string;
}

export const SimpleBarChart: React.FC<{
  data: BarDatum[];
  height?: number;
  unit?: string;
  barColor?: string;
  emptyLabel?: string;
  ariaLabel: string;
}> = ({ data, height = 210, unit = '', barColor = 'var(--color-teal-600)', emptyLabel = 'No recorded data yet', ariaLabel }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  const hasAny = data.some((d) => d.value > 0);
  const width = 640;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const slotW = data.length > 0 ? innerW / data.length : innerW;
  const barW = Math.min(38, Math.max(10, slotW * 0.62));

  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t * 10) / 10);

  return (
    <div className="chart-container">
      {!hasAny ? (
        <div className="text-muted text-sm" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
          {emptyLabel}
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
          {ticks.map((tick, idx) => {
            const y = padTop + innerH - (tick / max) * innerH;
            return (
              <g key={idx}>
                <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">
                  {Number.isInteger(tick) ? tick : tick.toFixed(1)}
                </text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const x = padLeft + i * slotW + (slotW - barW) / 2;
            const h = (d.value / max) * innerH;
            const y = padTop + innerH - h;
            return (
              <g key={d.label}>
                <rect x={x} y={y} width={barW} height={Math.max(0, h)} rx="4" fill={d.color || barColor}>
                  <title>
                    {d.label}: {d.value}
                    {unit}
                  </title>
                </rect>
                {d.value > 0 && (
                  <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--text-secondary)">
                    {Number.isInteger(d.value) ? d.value : d.value.toFixed(1)}
                  </text>
                )}
                <text x={x + barW / 2} y={height - 14} textAnchor="middle" fontSize="11" fill="var(--text-muted)">
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
};

export interface StackedDatum {
  label: string;
  manageable: number;
  mild: number;
  moderate: number;
  prostrating: number;
  unrated?: number;
}

export const StackedSeverityChart: React.FC<{
  data: StackedDatum[];
  height?: number;
  ariaLabel: string;
}> = ({ data, height = 220, ariaLabel }) => {
  const max = Math.max(1, ...data.map((d) => d.manageable + d.mild + d.moderate + d.prostrating + (d.unrated || 0)));
  const hasAny = data.some((d) => d.manageable + d.mild + d.moderate + d.prostrating + (d.unrated || 0) > 0);
  const width = 640;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const slotW = data.length > 0 ? innerW / data.length : innerW;
  const barW = Math.min(36, Math.max(10, slotW * 0.62));
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));

  return (
    <div className="stack-sm">
      <div className="chart-container">
        {!hasAny ? (
          <div className="text-muted text-sm" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            No pain type data for this period.
          </div>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
            {ticks.map((tick, idx) => {
              const y = padTop + innerH - (tick / max) * innerH;
              return (
                <g key={idx}>
                  <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">
                    {tick}
                  </text>
                </g>
              );
            })}
            {data.map((d, i) => {
              const x = padLeft + i * slotW + (slotW - barW) / 2;
              const segs = [
                { val: d.manageable, fill: 'var(--sev-manageable-solid)', label: 'Manageable' },
                { val: d.mild, fill: 'var(--sev-mild-solid)', label: 'Mild' },
                { val: d.moderate, fill: 'var(--sev-moderate-solid)', label: 'Moderate' },
                { val: d.prostrating, fill: 'var(--sev-prostrating-solid)', label: 'Prostrating' },
                { val: d.unrated || 0, fill: 'var(--sev-none-solid)', label: 'Unrated' },
              ];
              let yCursor = padTop + innerH;
              const total = d.manageable + d.mild + d.moderate + d.prostrating + (d.unrated || 0);
              return (
                <g key={d.label}>
                  {segs.map((s) => {
                    if (s.val <= 0) return null;
                    const h = (s.val / max) * innerH;
                    yCursor -= h;
                    return (
                      <rect key={s.label} x={x} y={yCursor} width={barW} height={h} fill={s.fill}>
                        <title>
                          {d.label} — {s.label}: {s.val}
                        </title>
                      </rect>
                    );
                  })}
                  {total > 0 && (
                    <text x={x + barW / 2} y={yCursor - 5} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--text-secondary)">
                      {total}
                    </text>
                  )}
                  <text x={x + barW / 2} y={height - 14} textAnchor="middle" fontSize="11" fill="var(--text-muted)">
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <div className="row text-xs text-muted" style={{ justifyContent: 'center', gap: '0.85rem' }}>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--sev-manageable-solid)' }} /> Manageable [M]
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--sev-mild-solid)' }} /> Mild [MLD]
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--sev-moderate-solid)' }} /> Moderate [MOD]
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--sev-prostrating-solid)' }} /> Prostrating [PRO]
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--sev-none-solid)' }} /> Unrated [?]
        </span>
      </div>
    </div>
  );
};

export const HorizontalRankList: React.FC<{
  items: Array<{ name: string; count: number; sublabel?: string }>;
  barColor?: string;
  emptyLabel?: string;
  maxItems?: number;
}> = ({ items, barColor = 'var(--color-teal-600)', emptyLabel = 'No recorded entries.', maxItems = 8 }) => {
  const sliced = items.slice(0, maxItems);
  const max = Math.max(1, ...sliced.map((i) => i.count));

  if (sliced.length === 0) {
    return <div className="text-muted text-sm">{emptyLabel}</div>;
  }

  return (
    <div className="stack-sm">
      {sliced.map((item) => (
        <div key={item.name} className="stack-sm" style={{ gap: '0.2rem' }}>
          <div className="row-between text-sm">
            <span className="fw-500">{item.name}</span>
            <span className="text-muted tabular text-xs">
              {item.count}
              {item.sublabel ? ` • ${item.sublabel}` : ''}
            </span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max(4, (item.count / max) * 100)}%`,
                backgroundColor: barColor,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
