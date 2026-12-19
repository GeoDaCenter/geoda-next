import { Connect } from '../shared/Connect.jsx';
import commands from '../shared/commands.json';
const labels = Object.assign({ MAP: 'Maps and Rates', 'pair-menu':'Spatial Correlogram and Distance Scatter Plot' }, ...Object.values(commands));
import box from '../../assets/icons/32x32/14.png';
import matrix from '../../assets/icons/32x32/16.png';
import bubble from '../../assets/icons/32x32/17.png';
import three from '../../assets/icons/32x32/18.png';
import pcp from '../../assets/icons/32x32/19.png';
import conditional from '../../assets/icons/32x32/20.png';
import correlogram from '../../assets/icons/32x32/22.png';
import lisa from '../../assets/icons/32x32/23.png';
import moran from '../../assets/icons/32x32/21.png';
import time from '../../assets/icons/32x32/25.png';
import averages from '../../assets/icons/32x32/26.png';
import regression from '../../assets/icons/32x32/27.png';
import clusters from '../../assets/icons/32x32/38.png';
import { Spatial } from '../shared/Spatial.jsx';
import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeControls, Legend } from '../shared/Theme.jsx';
import { CsvDialog } from '../shared/Csv.jsx';
import { Layers } from '../shared/Layers.jsx';
import open from '../../assets/icons/32x32/01.png';
import {mapEdit} from '../shared/Map33.jsx';
import weightsIcon from '../../assets/icons/32x32/05.png';
import table from '../../assets/icons/32x32/04.png';
import hist from '../../assets/icons/32x32/13.png';
import map from '../../assets/icons/32x32/09.png';
import scatter from '../../assets/icons/32x32/15.png';
import invert from '../../assets/icons/24x24/29.png';
import save from '../../assets/icons/32x32/03.png';

function Toolbar() {
  const [s, set] = useState(null);
  const [progress, setProgress] = useState(0);
  const [analysis, setAnalysis] = useState(null);
  const [connect, setConnect] = useState(false);
  function showConnect(open) {
    window.geo.expandSpatial(open);
    setConnect(open);
  }
  const [preview, setPreview] = useState(null);
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => {
    window.geo.onSelection((next) => {
      if (!next.hasAnalysis) setAnalysis(null);
      set(next);
    });
    window.geo.onAnalysis(setAnalysis);
    window.geo.onProgress(setProgress);
    window.geo.onCsv(setPreview);
    let timeout;
    window.geo.onSaved(() => {
      setSaved(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setSaved(false), 1800);
    });
    window.geo.ready();
  }, []);
  useLayoutEffect(() => {
    if (s) window.geo.committed(s.rev, s.selected);
  }, [s]);
  if (preview) {
    const close = (options) => {
      setPreview(null);
      window.geo.confirmCsv(options);
    };
    return <CsvDialog {...preview} onImport={close} onCancel={() => close(null)} />;
  }
  return (
    <>
      {connect && <Connect onClose={()=>showConnect(false)} onFiles={files=>window.geo.drop(files[0],s.epoch)}
        onSample={name=>window.geo.sample(name,s.epoch)}
        onFile={()=>window.geo.action('OPEN',s.epoch,s.selectionRev)} />}
      <header>
        <strong>GeoDa</strong>
        <small title={s?.name}>{s?.name ?? 'WebGPU'}</small>
      </header>
      <nav>
        {[
          ['OPEN', 'Open', open],
          ['SAVE', saved ? 'Saved' : 'Save', save],
          ['TABLE', 'Table', table],
          ...(s?.showLayers ? [['weights22', 'Weights Manager', weightsIcon]] : []),
          ['MAP', 'Map', map],
          ['HISTOGRAM', 'Histogram', hist],
          ...(s?.showLayers ? [['box', 'Box', box]] : []),
          ['SCATTER', 'Scatter', scatter],
          ...(s?.showLayers
            ? [
                ['matrix', 'Matrix', matrix],
                ['bubble', 'Bubble', bubble],
                ['3d', '3D', three],
                ['pcp', 'PCP', pcp],
                ['conditional', 'Conditional', conditional],
                ['moran-menu','Moran',moran],
                ['lisa-menu','LISA',lisa],
                ['pair-menu','Dist.',correlogram],
                ['clusters', 'Clusters', clusters],
                ['time', 'Time', time],
                ['averages', 'Averages', averages],
                ['regression', 'Regression', regression],
              ]
            : []),
          ['UNDO', 'Undo', null],
          ['INVERT', 'Invert', invert],
          ['CLEAR', 'Clear', null],
        ].map(([id, name, icon]) => (
          <button
            key={id}
            title={id==='lisa-menu'?'Cluster Maps':id==='moran-menu'?'Moran Scatter Plot':id==='pair-menu'?'Spatial Correlogram':labels[id] || name}
            aria-label={labels[id] || name}
            id={id}
            aria-haspopup={['conditional', 'clusters','pair-menu','moran-menu','lisa-menu'].includes(id) ? 'menu' : undefined}
            disabled={!s || s.bench || (id === 'UNDO' && !s.undo)}
            onClick={() =>
              id === 'OPEN' ? showConnect(true) :
              s.showLayers && ['HISTOGRAM', 'SCATTER'].includes(id) ? window.geo.openStudy(id) :
              id === id.toUpperCase()
                ? window.geo.action(id, s.epoch, s.selectionRev)
                : window.geo.openStudy(id)
            }
          >
            {icon ? <img src={icon} alt="" /> : <span aria-hidden="true">{id === 'CLEAR' ? '∅' : '↶'}</span>}
            {name}
          </button>
        ))}
        {s?.showLayers && (
          <Spatial
            key={s.epoch}
            progress={progress}
            theme={s.theme}
            analysis={analysis}
            selected={s.selectedSlots}
            onExpand={window.geo.expandSpatial}
            onRun={async (config, signal) => {
              setProgress(0);
              const cancel = () => window.geo.spatial(s.epoch, 'cancel');
              signal?.addEventListener('abort', cancel, { once: true });
              try {
                await window.geo.runAnalysis(s.epoch, config);
              } finally {
                signal?.removeEventListener('abort', cancel);
              }
            }}
            onClear={() => window.geo.spatial(s.epoch, 'clear_analysis')}
            onViews={() => window.geo.spatial(s.epoch, 'views')}
          />
        )}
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
          {s.showLayers && (
            <Layers
              project={s.project}
              counts={s.associationCounts}
              onAdd={() => window.geo.action('ADD', s.epoch, s.selectionRev)}
              onChange={(edit) => window.geo.layer(s.epoch, edit)}
            />
          )}
          <ThemeControls theme={s.theme} onEdit={facet=>window.geo.openStudy('categories',facet)} onChange={(settings) => window.geo.theme(s.epoch, settings)} />
          <Legend onStyle={style=>window.geo.layer(s.epoch,mapEdit(s.project,s.theme,style))} theme={s.theme} selected={s.legendCounts} onEdit={facet=>window.geo.openStudy('categories',facet)}
            onSelect={legend => window.geo.theme(s.epoch, {...s.theme, legend, base: s.selectionRev})} />
        </footer>
      )}
    </>
  );
}
createRoot(document.querySelector('main')).render(<Toolbar />);
