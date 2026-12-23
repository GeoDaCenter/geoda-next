import React from 'react';

type Group = 'all' | 'selected' | 'unselected';
type Series = Record<Group, {mean: number | null}>;
type Props = {
  color: Record<Group, string>;
  dark: boolean;
  title: string;
  name: string;
  periods: Series[];
  labels: string[];
  rows: [[Group, number], [Group, number]];
  axis: {minimum: number; maximum: number; ticks: number[]; labels: string[]};
  choose: (index: number) => void;
};

const inks = ['#9324ff', '#733d1a'] as const;
export function periodColor(row: 0 | 1, dark: boolean) {
  return dark ? (row ? '#f2b789' : '#cea0ff') : inks[row];
}

export function AverageChart({color, dark, title, name, periods, labels, rows, axis, choose}: Props) {
  const {minimum: lo, maximum: hi} = axis;
  const n = periods.length;
  const [[left, first], [right, last]] = rows;
  const series: Group[] = left === 'all' ? ['all'] : ['all', 'selected', 'unselected'];
  const step = 340 / Math.max(1, n - 1);
  const x = (i: number) => n === 1 ? 246 : 76 + i * step;
  const y = (v: number) => 325 - 295 * (v - lo) / (hi - lo);
  const stride = Math.max(1, Math.ceil(n / 7));
  const across = first !== last;
  // End periods stop at their dot. Interior bands meet halfway between dots.
  function band(i: number) {
    const start = n === 1 ? 76 : Math.max(76, x(i) - step / 2);
    const end = n === 1 ? 416 : Math.min(416, x(i) + step / 2);
    return {x: start, width: end - start};
  }
  return <svg viewBox="0 0 474 368" aria-label={title} role="img">
    <text transform="translate(15 178) rotate(-90)" textAnchor="middle">{name}</text>
    {axis.ticks.map((v, j) => <g key={j}>
      <line x1="71" x2="76" y1={y(v)} y2={y(v)} stroke="currentColor"/>
      <text data-average-tick="" transform={'translate(62 '+y(v)+') rotate(-90)'} textAnchor="middle">{axis.labels[j]}</text>
    </g>)}
    <path d="M76 24V325H416" stroke="currentColor" fill="none"/>
    {rows.map(([group, i], j) => {
      const mean = periods[i]?.[group].mean;
      const ink = across ? periodColor(j ? 1 : 0, dark) : color[group];
      return <g key={j} data-period-marker={i} fill={ink}>
        {(across || !j) && <rect {...band(i)} y="326" height="7" fill={across ? ink : '#ffff66'}/>}
        {mean != null && mean >= lo && mean <= hi && <g transform={'translate(435 '+y(mean)+')'}>
          <line x1="-10" x2="10" stroke={ink} strokeWidth="2"/>
          <circle r="4.5"><title>{labels[i]} · {mean}</title></circle>
        </g>}
      </g>;
    })}
    {labels.map((label, i) => <g key={i}>
      {(i % stride === 0 || i === first || i === last) &&
        <text textAnchor="middle" y="350" x={x(i)}>{String(label).slice(0, 12)}</text>}
      <rect {...band(i)} y="24" height="302" fill="transparent"
        onClick={!across && left !== right ? () => choose(i) : undefined}><title>{label}</title></rect>
    </g>)}
    <svg x="70" y="24" width="352" height="307" viewBox="70 24 352 307" overflow="hidden" pointerEvents="none">
      {series.map(group => {
        const values = periods.map(p => p[group].mean);
        return <g key={group} stroke={color[group]} strokeWidth="2" fill={color[group]} data-mean={group}>
          {values.map((v, i) => {
            const previous = values[i-1];
            return v != null && <g key={i}>
              {previous != null && <line strokeDasharray={group === 'all' ? '7 5' : undefined}
                x1={x(i-1)} y1={y(previous)} x2={x(i)} y2={y(v)}/>}
              {n === 1 && <line x1={x(i)-23} x2={x(i)+23} y1={y(v)} y2={y(v)}/>}
              <circle cx={x(i)} cy={y(v)} r="3.1"/>
            </g>;
          })}
        </g>;
      })}
    </svg>
  </svg>;
}
