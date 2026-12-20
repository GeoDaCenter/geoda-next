import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Study } from '../shared/Study.jsx';
import {readLisaMap} from '../shared/lisa-image.mjs';
window.study.onLisaMap(readLisaMap);
function View() {
  const [s, set] = useState(null);
  useEffect(() => window.study.subscribe(set), []);
  if (!s) return null;
  return (
    <Study
      key={s.epoch+'/'+s.version}
      kind={s.kind}
      owner={s.owner}
      record={(fields,options,summary)=>window.study.record(s.epoch,s.version,fields,options,summary)}
      state={s}
      send={(b) => window.study.brush(s.epoch, b)}
      query={(spec) => window.study.query(s.epoch, spec)}
      onClose={() => window.close()}
    />
  );
}
createRoot(document.querySelector('main')).render(<View />);
