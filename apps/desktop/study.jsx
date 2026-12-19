import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Study } from '../shared/Study.jsx';
function View() {
  const [s, set] = useState(null);
  useEffect(() => window.study.subscribe(set), []);
  if (!s) return null;
  return (
    <Study
      key={s.epoch}
      kind={s.kind}
      owner={s.owner}
      record={(fields,options)=>window.study.record(s.epoch,fields,options)}
      state={s}
      send={(b) => window.study.brush(s.epoch, b)}
      query={(spec) => window.study.query(s.epoch, spec)}
      onClose={() => window.close()}
    />
  );
}
createRoot(document.querySelector('main')).render(<View />);
