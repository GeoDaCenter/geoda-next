import React, { useEffect, useRef, useState } from 'react';
import { AnalysisTool } from './AnalysisTool.jsx';
import tools from './analysis-tools.json';
import extensions from './extensions.json';
import advanced from './advanced.json';
import { Models } from './Models.jsx';
import { Explore } from './Explore.jsx';
import commands from './commands.json';
import geometry from './geometry18.json';
import { GeometryView } from './Geometry18.jsx';
export const labels = Object.assign({}, ...Object.values(commands),Object.fromEntries(Object.entries(geometry).map(([k,v])=>[k,v.label])));

export function Study(props) {
  return Object.hasOwn(geometry,props.kind) ? <GeometryView {...props} /> : <StatisticalStudy {...props} />;
}

function StatisticalStudy({ kind, state, query, send, onClose, owner }) {
  const [sample, setSample] = useState(null),
    [error, setError] = useState('');
  const { epoch, rev, x, y, name, selectedSlots, hasAnalysis } = state;
  const container = useRef();
  const capture = React.useCallback((value) => {
    if (container.current) container.current.dataset.numbers = JSON.stringify(value);
  }, []);
  const active = useRef(false);
  const current = useRef();
  current.current = { send, query, rev };
  useEffect(() => {
    let disposed = false;
    current.current
      .query({ model: 'data', geometry: (kind==='tsne' && !(state.rows>5000)) || ['pca','mds','kmeans', 'ward', 'azp', 'maxp', 'spectral', 'pam', 'inference', ...Object.keys(commands.Rates)].includes(kind) })
      .then((result) => {
        if (!disposed) setSample({ ...result, name, x, y, hasWeights: hasAnalysis });
      })
      .catch((e) => {
        if (!disposed) setError(e.message);
      });
    return () => {
      disposed = true;
      if (active.current) cancel();
    };
  }, [epoch, kind]);
  function brush(phase, slots = [], mode = 'replace') {
    current.current.send({ owner, phase, base: current.current.rev, mode, slots: Array.from(slots) });
  }
  function cancel() {
    if (active.current) brush('cancel');
    active.current = false;
  }
  const input = React.useMemo(
    () => (sample ? { ...sample, hasWeights: hasAnalysis } : null),
    [sample, hasAnalysis]
  );
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={onClose}>Close</button>
      </p>
    );
  if (!sample)
    return (
      <div role="status" style={{ padding: 24 }}>
        Loading variables…
      </div>
    );
  const analysis = Object.hasOwn(tools, kind) || Object.hasOwn(advanced, kind) || Object.hasOwn(extensions, kind) || Object.hasOwn(commands.Rates, kind);
  const props = {
    onStatistics: state.probe ? capture : undefined,
    kind,
    initialFacet: state.facet,
    data: input,
    selected: selectedSlots || [],
    onClose,
    onSelect(slots, mode) {
      brush(active.current ? 'finish' : 'select', slots, mode);
      active.current = false;
    },
    onPreview(slots, mode) {
      brush(active.current ? 'preview' : 'start', slots, mode);
      active.current = true;
    },
    onCancel: cancel,
    run: query,
  };
  return (
    <div
      ref={container}
      className="study-content"
      data-study={kind}
      data-revision={rev}
      data-count={props.selected.length}
      style={{ height: '100%', width: '100%', minHeight: 0 }}
    >
      {analysis ? (
        <AnalysisTool {...props} title={labels[kind]} />
      ) : ['kmeans', 'ward', 'regression'].includes(kind) ? (
        <Models {...props} />
      ) : (
        <Explore {...props} />
      )}
    </div>
  );
}
