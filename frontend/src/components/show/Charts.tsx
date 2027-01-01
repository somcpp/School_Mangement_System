/**
 * @file Charts.tsx
 * @description The three charts we use: bars to compare, an area for change over time, and a donut
 * for parts of a whole. Same look everywhere, with values on hover and a table for screen readers.
 */
import React from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { toneColour, type Tone } from '../../lib/tones';

const axis = { axisLine: false, tickLine: false, tick: { fontSize: 12, fill: 'var(--quiet)' } } as const;
const tooltip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 9, boxShadow: 'var(--float)', fontSize: 12.5 },
  itemStyle: { color: 'var(--ink)' },
  labelStyle: { color: 'var(--heading)', fontWeight: 700, marginBottom: 2 },
} as const;
const calm = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const motion = { isAnimationActive: !calm, animationDuration: 450 } as const;

export interface Series {
  key: string;
  name: string;
  tone: Tone;
}

type Point = { x: string } & Record<string, string | number | null>;

interface ChartProps {
  /** Read out instead of the picture. */
  label: string;
  data: Point[];
  series: Series[];
  height?: number;
  unit?: string;
  domain?: [number, number];
  ticks?: number[];
}

export const Key: React.FC<{ items: { name: string; tone: Tone }[]; className?: string }> = ({ items, className = 'mb-3' }) => (
  <p aria-hidden className={`flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted ${className}`}>
    {items.map((s) => (
      <span key={s.name} className="inline-flex items-center gap-1.5">
        <i className="size-2.25 rounded-[3px]" style={{ background: toneColour(s.tone) }} />
        {s.name}
      </span>
    ))}
  </p>
);

const AsTable: React.FC<Pick<ChartProps, 'label' | 'data' | 'series' | 'unit'>> = ({ label, data, series, unit = '' }) => (
  // The wrapper is what gets hidden: a table grows past the one pixel it is given.
  <div className="sr-only">
  <table>
    <caption>{label}</caption>
    <tbody>
      {data.map((point) => (
        <tr key={point.x}>
          <th scope="row">{point.x}</th>
          {series.map((s) => (
            <td key={s.key}>{`${s.name}: ${point[s.key] ?? 'none'}${point[s.key] == null ? '' : unit}`}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
  </div>
);

const common = ({ unit = '', domain, ticks }: Pick<ChartProps, 'unit' | 'domain' | 'ticks'>) => ({
  y: { ...axis, width: 42, domain, ticks, tickFormatter: (v: number) => `${v}${unit}` },
  tip: { ...tooltip, formatter: (v: unknown) => `${v}${unit}` },
});

export const Bars: React.FC<ChartProps & { highlight?: string }> = ({ label, data, series, height = 200, highlight, ...rest }) => {
  const { y, tip } = common(rest);
  return (
    <div>
      {series.length > 1 && <Key items={series} />}
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height }}>
          <BarChart data={data} barGap={2} barCategoryGap="22%" margin={{ top: 6, right: 2, left: 0, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="x" {...axis} interval={0} />
            <YAxis {...y} />
            <Tooltip {...tip} cursor={{ fill: 'var(--inset)' }} />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={toneColour(s.tone)} radius={[5, 5, 0, 0]} maxBarSize={44} {...motion}>
                {highlight && data.map((p) => <Cell key={p.x} fill={p.x === highlight ? 'var(--accent)' : toneColour(s.tone)} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <AsTable label={label} data={data} series={series} unit={rest.unit} />
    </div>
  );
};

/** The first series is filled; any others are lines over it. */
export const Trend: React.FC<ChartProps & { mark?: { value: number; name: string } }> = ({ label, data, series, height = 200, mark, ...rest }) => {
  const { y, tip } = common(rest);
  return (
    <div>
      {(series.length > 1 || mark) && <Key items={[...series, ...(mark ? [{ name: mark.name, tone: 'risk' as const }] : [])]} />}
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height }}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="x" {...axis} />
            <YAxis {...y} />
            <Tooltip {...tip} />
            {series.map((s, i) => (
              <Area
                key={s.key}
                dataKey={s.key}
                name={s.name}
                type="monotone"
                connectNulls
                stroke={s.tone === 'accent' ? 'var(--strong)' : toneColour(s.tone)}
                strokeWidth={2}
                fill={i === 0 ? toneColour(s.tone) : 'none'}
                fillOpacity={s.tone === 'accent' ? 0.65 : 0.22}
                dot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)', fill: s.tone === 'accent' ? 'var(--strong)' : toneColour(s.tone), fillOpacity: 1 }}
                {...motion}
              />
            ))}
            {mark && <ReferenceLine y={mark.value} stroke="var(--risk)" strokeWidth={1.5} />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <AsTable label={label} data={data} series={series} unit={rest.unit} />
    </div>
  );
};

export interface Slice {
  name: string;
  value: number;
  tone: Tone;
  /** How the value is written, such as ₹2.5 lakh. */
  text?: string;
}

export const Donut: React.FC<{ label: string; slices: Slice[]; middle: string; note?: string; size?: number }> = ({
  label,
  slices,
  middle,
  note,
  size = 170,
}) => {
  const shown = slices.filter((s) => s.value > 0);
  return (
    <div role="img" aria-label={`${label}: ${slices.map((s) => `${s.name} ${s.text ?? s.value}`).join(', ')}`}>
      <div className="relative mx-auto grid place-items-center" style={{ width: size, height: size }}>
        <PieChart width={size} height={size} className="!absolute inset-0" accessibilityLayer={false}>
          <Pie data={shown} dataKey="value" nameKey="name" innerRadius="74%" outerRadius="100%" paddingAngle={shown.length > 1 ? 2 : 0} startAngle={90} endAngle={-270} stroke="none" {...motion}>
            {shown.map((s) => (
              <Cell key={s.name} fill={toneColour(s.tone)} />
            ))}
          </Pie>
          <Tooltip {...tooltip} formatter={(_v, _n, item) => (item.payload as Slice).text ?? (item.payload as Slice).value} />
        </PieChart>
        <span className="pointer-events-none relative text-center leading-tight">
          <b className="block text-[22px] text-heading">{middle}</b>
          {note && <span className="text-xs text-muted">{note}</span>}
        </span>
      </div>
      <Key items={slices.map((s) => ({ name: `${s.name}, ${s.text ?? s.value}`, tone: s.tone }))} className="mt-4 justify-center" />
    </div>
  );
};
