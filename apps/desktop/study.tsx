import type {StudyState} from '../shared/Study.tsx';
import type {LegacyRecord} from '../shared/types.ts';
import '../shared/displayPreference.ts';
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Study } from '../shared/Study.tsx';
import {readLisaMap} from '../shared/lisa-image.ts';

export type StudySnapshot = StudyState & {
  kind: string;
  output?: StudyState['output'];
  epoch: number;
  version: number;
  owner: number;
  closedMaps: string[];
};

window.study.onLisaMap(readLisaMap);
function View() {
  const [s, set] = useState<StudySnapshot | null>(null);
  useEffect(() => window.study.subscribe((next: StudySnapshot)=>set(prev=>next.kind==='mapOutput'&&!next.output?
    {...next,output:prev?.output}:next)), []);
  if (!s) return null;
  return (
    <Study
      key={s.epoch} version={s.version}
      kind={s.kind}
      owner={s.owner}
      mapHost={{onInference:window.study.onInference,infer:(action: string)=>window.study.infer(s.epoch,s.version,action),
        closed:s.closedMaps,publish:(role: string,model: LegacyRecord,reopen: boolean)=>window.study.mapWindow(s.epoch,s.version,role,model,reopen)}}
      openSource={(field: string)=>window.study.sourceMap(s.epoch,s.version,field)}
      mapReady={()=>window.study.mapReady(s.epoch,s.version)}
      record={(...[fields,options,summary])=>window.study.record(s.epoch,s.version,fields,options,summary)}
      state={s}
      send={(b: LegacyRecord) => window.study.brush(s.epoch, b)}
      query={(spec: LegacyRecord) => window.study.query(s.epoch, spec)}
      onClose={() => window.close()}
    />
  );
}
createRoot(document.querySelector('main')!).render(<View />);
