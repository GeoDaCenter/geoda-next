import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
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
        <small>Points · WebGPU</small>
      </header>
      <nav>
        {[
          ['MAP', 'Map', map],
          ['SCATTER', 'Scatter', scatter],
          ['HISTOGRAM', 'Histogram', hist],
          ['INVERT', 'Invert', invert],
          ['CLEAR', 'Clear', clear],
        ].map(([id, name, icon]) => (
          <button key={id} id={id} disabled={!s || s.bench} onClick={() => window.geo.action(id)}>
            <img src={icon} />
            {name}
          </button>
        ))}
      </nav>
      <section>
        <small>Selected observations</small>
        <b>
          {s ? s.selected.toLocaleString('en-US') : 'Loading…'}{' '}
          <em>/ {s?.rows.toLocaleString('en-US')}</em>
        </b>
        <div>
          <i style={{ width: (s ? (100 * s.selected) / s.rows : 0) + '%' }} />
        </div>
      </section>
      <aside>
        <small>OLS slope · selected</small>
        <b>{Number.isFinite(s?.slope) ? s.slope.toFixed(4) : '—'}</b>
      </aside>
    </>
  );
}
createRoot(document.querySelector('main')).render(<Toolbar />);
