import React from 'react';

const methods = [
  ['quantile', 'Quantile'],
  ['equal', 'Equal interval'],
  ['jenks', 'Natural breaks'],
  ['box', 'Box Map'],
  ['unique', 'Unique Values'],
];
const counts = Array.from({ length: 8 }, (_, i) => [i + 2, i + 2]);

// Both hosts use the same controlled fields. Only the Rust response provides
// the legend and row colors. Changing a variable never issues a brush.
export function ThemeControls({ theme, onChange }) {
  if (!theme) return null;
  const { x, y, field, method, k, columns } = theme;
  const box = method === 'box15' || method === 'box30';
  const current = { x, y, field, method, k };
  const valueFor = (name) => {
    if (name === 'hinge') return method === 'box15' ? '1.5' : '3';
    if (name === 'method' && box) return 'box';
    return current[name];
  };
  function change(name, value) {
    if (name === 'hinge' || (name === 'method' && value === 'box')) {
      onChange({ ...current, method: value === '3' ? 'box30' : 'box15', k: 6 });
    } else {
      onChange({ ...current, [name]: name === 'k' ? Number(value) : value });
    }
  }
  const numeric = columns.map((column) => [column, column]);
  const input = (name, label, title, options) => (
    <label className={'gda-picker gda-picker-' + name} title={title}>
      <span>{label}</span>
      <select
        id={'theme-' + name}
        value={valueFor(name)}
        aria-label={title}
        onChange={(event) => change(name, event.target.value)}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="gda-controls" role="group" aria-label="Plot variables and map style">
      <style>{`
        .gda-controls{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;min-width:0;
          color:#415a72;font:500 12px system-ui;font-variant-numeric:tabular-nums}
        .gda-controls .gda-picker{display:flex;gap:6px;align-items:center;min-width:0;
          white-space:nowrap;flex:1 1 134px}
        .gda-controls .gda-picker-field{flex-basis:150px}
        .gda-controls .gda-picker-method{flex-basis:186px}
        .gda-controls .gda-picker-k,.gda-controls .gda-picker-hinge{flex:0 0 110px}
        .gda-picker select{flex:1 1 auto;width:0;min-width:0;height:28px;padding:0 4px;
          background:white;border:1px solid #bdcdda;border-radius:5px;font:500 12px system-ui;
          color:#153e5e;text-overflow:ellipsis;cursor:pointer}
        .gda-picker select:hover{border-color:#418693}
        .gda-picker select:focus-visible{outline:2px solid #007a78;outline-offset:1px}
        .gda-controls .gda-picker-x span,.gda-controls .gda-picker-y span{
          background:#d9efec;color:#086763;text-align:center;padding:3px 6px;border-radius:4px}
      `}</style>
      {input('x', 'X', 'Scatter X and histogram', numeric)}
      {input('y', 'Y', 'Scatter Y', numeric)}
      {input('field', 'Map', 'Map variable', numeric)}
      {input('method', 'Method', 'Classification method', methods)}
      {method === 'unique' ? <span>{theme.legend.length} categories</span> : box ? input('hinge', 'Hinge', 'IQR multiplier', [['1.5', '1.5'], ['3', '3']])
           : input('k', 'Classes', 'Number of classes', counts)}
    </div>
  );
}

export function Legend({ theme, onSelect, selected }) {
  if (!theme) return null;
  const { legend, field } = theme;
  // Preserve distinct intervals and expose unrounded endpoints in the tooltip.
  const endpoints = [
    ...new Set(legend.flatMap(({ label }) => label.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [])),
  ];
  let precision = 4;
  const compact = (value) => String(Number(Number(value).toPrecision(precision)));
  while (precision < 16 && new Set(endpoints.map(compact)).size < endpoints.length) precision++;
  return (
    <div className="gda-legend" role="list"
      data-map-field={field} data-method={theme.method} data-k={theme.k} data-breaks={JSON.stringify(theme.breaks)} aria-label={field + ' legend, all observations'}>
      <style>{`
        .gda-legend{display:flex;align-items:center;gap:6px 14px;min-width:0;flex-wrap:wrap;
          color:#30465e;font:12px system-ui;font-variant-numeric:tabular-nums}
        .gda-legend[data-method=unique]{overflow:auto;max-height:58px;padding:3px}
        .gda-legend-title{font-weight:650;color:#174475;overflow:hidden;
          white-space:nowrap;text-overflow:ellipsis;max-width:125px}
        .gda-class{display:flex;align-items:center;gap:5px;white-space:nowrap;min-width:0;
          flex:0 1 auto}
        .gda-class-content{display:flex;flex-direction:row;width:auto;align-items:center;gap:5px;min-width:0;font:inherit;color:inherit;
          border:0;border-radius:3px;padding:0;background:none}
        .gda-class-content>span{font:inherit;color:inherit}
        button.gda-class-content{cursor:pointer;-webkit-app-region:no-drag}
        button.gda-class-content:disabled{opacity:1}
        button.gda-class-content:disabled{cursor:default}
        button.gda-class-content:enabled:hover{color:#075b72;text-decoration:underline}
        button.gda-class-content:focus-visible{outline:2px solid #007a78;outline-offset:1px}
        .gda-class-content[data-highlight=true]{background:#ffead8;box-shadow:0 0 0 2px #ffead8}
        .gda-swatch{width:14px;height:14px;box-shadow:inset 0 0 0 1px #19386022;
          border-radius:3px;flex:none}
        .gda-class-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .gda-class-content .gda-class-total{color:#65758a;font-size:11px}
      `}</style>
      <span className="gda-legend-title" title={field}>
        {field}
      </span>
      {legend.map(({ label, count, color }, index) => {
        const Tag = onSelect ? 'button' : 'span';
        const active = selected?.[index] || 0;
        const total = count.toLocaleString('en-US');
        const title = label + ' · ' + total + ' observations' +
          (selected ? ' · ' + active + ' selected' : '');
        return (
          <span role="listitem" className="gda-class" key={index}>
            <Tag
              className="gda-class-content"
              data-legend-item=""
              data-count={count}
              data-color={color}
              data-selected={selected?.[index]}
              data-highlight={active > 0}
              title={title}
              {...(onSelect ? {
                type: 'button',
                disabled: !count,
                'aria-label': 'Select ' + title,
                onClick: () => onSelect(index),
              } : {})}
            >
              <span className="gda-swatch" aria-hidden="true" style={{ backgroundColor: color }} />
              <span className="gda-class-label">
                {label.replace(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g, compact)}
              </span>
              <span className="gda-class-total">({active > 0 ? active + '/' : ''}{total})</span>
            </Tag>
          </span>
        );
      })}
    </div>
  );
}
