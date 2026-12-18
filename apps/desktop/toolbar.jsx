import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeControls, Legend } from '../shared/Theme.jsx';
import open from '../../assets/icons/32x32/01.png';
import table from '../../assets/icons/32x32/04.png';
import hist from '../../assets/icons/32x32/13.png';
import map from '../../assets/icons/32x32/09.png';
import scatter from '../../assets/icons/32x32/15.png';
import invert from '../../assets/icons/24x24/29.png';
import clear from '../../assets/icons/32x32/02.png';

function Toolbar() {
  const [s, set] = useState(null);
  useLayoutEffect(() => {
    window.geo.onSelection(set);
    window.geo.ready();
  }, []);
  useLayoutEffect(() => {
    if (s) window.geo.committed(s.rev, s.selected);
  }, [s]);
  return (
    <>
      <header>
        <strong>GeoDa</strong>
        <small title={s?.name}>{s?.name ?? 'WebGPU'}</small>
      </header>
      <nav>
        {[
          ['OPEN', 'Open', open],
          ['TABLE', 'Table', table],
          ['MAP', 'Map', map],
          ['SCATTER', 'Scatter', scatter],
          ['HISTOGRAM', 'Histogram', hist],
          ['UNDO', 'Undo', null],
          ['INVERT', 'Invert', invert],
          ['CLEAR', 'Clear', clear],
        ].map(([id, name, icon]) => (
          <button
            key={id}
            id={id}
            disabled={!s || s.bench || (id === 'UNDO' && !s.undo)}
            onClick={() => window.geo.action(id, s.epoch, s.selectionRev)}
          >
            {icon ? <img src={icon} alt="" /> : <span aria-hidden="true">↶</span>}
            {name}
          </button>
        ))}
      </nav>
      <section>
        <small>Selected observations</small>
        <b>
          {s ? s.selected.toLocaleString('en-US') : 'Loading…'} <em>/ {s?.rows.toLocaleString('en-US')}</em>
        </b>
        <div>
          <i style={{ width: (s ? (100 * s.selected) / s.rows : 0) + '%' }} />
        </div>
      </section>
      <aside>
        <small>OLS slope · selected</small>
        <b>{Number.isFinite(s?.slope) ? s.slope.toFixed(4) : '—'}</b>
      </aside>
      {s?.showTheme && s.theme && (
        <footer id="theme-panel">
          <ThemeControls theme={s.theme} onChange={(settings) => window.geo.theme(s.epoch, settings)} />
          <Legend theme={s.theme} />
        </footer>
      )}
    </>
  );
}
createRoot(document.querySelector('main')).render(<Toolbar />);
