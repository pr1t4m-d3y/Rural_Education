import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient as LG, Path, Stop, Text as SText } from 'react-native-svg';
import { C } from './theme';

/** Cumulative money (income minus training cost) month by month. Illustration from typical ranges, never a promise. */
export function projection(c: any, months = 96) {
  const e = c.earn_block; const lo = e.income_low ?? 8000, hi = e.income_high ?? 20000, mid = (lo + hi) / 2;
  const train = Math.round((e.train_years ?? 1) * 12), cost = e.cost_inr ?? 0;
  const out: number[] = []; let cum = 0;
  for (let m = 0; m < months; m++) {
    let inc = 0;
    if (m < train) inc = c.has_stipend ? lo * 0.45 : 0;
    else if (m < train + 12) inc = lo;
    else inc = mid;
    cum += inc - (m < Math.max(train, 1) ? cost / Math.max(train, 1) : 0);
    out.push(cum);
  }
  return out;
}
export const breakEven = (p: number[]) => { const low = p.indexOf(Math.min(...p)); const i = p.findIndex((v, k) => k >= low && v >= 0); return i < 0 ? null : i; };

export function MoneyChart({ series, w = 300, h = 170 }: { series: { name: string; color: string; data: number[] }[]; w?: number; h?: number }) {
  const all = series.flatMap((s) => s.data); const mn = Math.min(0, ...all), mx = Math.max(1, ...all);
  const X = (i: number, n: number) => 8 + (i / (n - 1)) * (w - 16), Y = (v: number) => 30 + (1 - (v - mn) / (mx - mn)) * (h - 58);
  const fmt = (v: number) => (Math.abs(v) >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`);
  return (
    <Svg width={w} height={h}>
      <Line x1={8} x2={w - 8} y1={Y(0)} y2={Y(0)} stroke={C.line} strokeWidth={2} strokeDasharray="4 6" />
      <SText x={10} y={Y(0) - 5} fontSize={10} fill={C.muted} fontWeight="700">₹0</SText>
      {series.map((s) => {
        const d = s.data.map((v, i) => `${i ? 'L' : 'M'} ${X(i, s.data.length)} ${Y(v)}`).join(' ');
        const last = s.data[s.data.length - 1];
        return <G key={s.name}><Path d={d} stroke={s.color} strokeWidth={4} fill="none" strokeLinecap="round" /><Circle cx={X(s.data.length - 1, s.data.length)} cy={Y(last)} r={5} fill={s.color} /><SText x={w - 12} y={Y(last) - 10} fontSize={11} fontWeight="800" fill={s.color} textAnchor="end">{fmt(last)}</SText></G>;
      })}
      {[0, 2, 4, 6, 8].map((yr) => <SText key={yr} x={X(Math.min(yr * 12, 95), 96)} y={h - 6} fontSize={10} fill={C.muted} textAnchor="middle" fontWeight="600">{yr === 0 ? 'Now' : `${yr}y`}</SText>)}
    </Svg>
  );
}
