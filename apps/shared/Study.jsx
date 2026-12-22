import React, { useEffect, useRef, useState } from 'react';
import { AnalysisTool } from './AnalysisTool.jsx';
import tools from './analysis-tools.json';
import extensions from './extensions.json';
import advanced from './advanced.json';
import { Density30 } from './Density30.jsx';
import {ClusterMatch} from './ClusterMatch.jsx';
import { Validity22 } from './Validity22.jsx';
import { Regional21 } from './Regional21.jsx';
import { Spatial21 } from './Spatial21.jsx';
import { Models } from './Models.jsx';
import { Explore } from './Explore.jsx';
import { Weights22 } from './Weights22.jsx';
import { Pairs23 } from './Pairs23.jsx';
import { Neighbor28 } from './Neighbor28.jsx';
import { Lisa26 } from './Lisa26.jsx';
import lisaKinds from './lisa26.json';
import { Moran23 } from './Moran23.jsx';
import { Multi20 } from './Multi20.jsx';
import { Averages20 } from './Averages20.jsx';
import { Scatter19 } from './Scatter19.jsx';
import { Time20 } from './Time20.jsx';
import { Matrix19 } from './Matrix19.jsx';
import { Distribution19 } from './Distribution19.jsx';
import commands from './commands.json';
import maps from './statmaps19.json';
import { StatMap } from './StatMap19.jsx';
import geometry from './geometry18.json';
import { GeometryView } from './Geometry18.jsx';
import { Categories } from './Category18.jsx';
export const labels = Object.assign({mapOutput:'Map',preferences:'Preferences',heat30:'Heat Map',weights22:'Weights Manager',categories:'Category Editor'},maps, ...Object.values(commands),Object.fromEntries(Object.entries(geometry).map(([k,v])=>[k,v.label])));

import {Preferences128} from './Preferences128.jsx';
import {MapHost} from './MapWindow.jsx';
import {RegressionDialog} from './RegressionDialog.jsx';
import {OutputMap} from './OutputMap.jsx';
export function Study({version,...props}) {
  // A new recipe remounts the controls. Keep the report log local to the window.
  const reportLog=React.useMemo(()=>[],[props.owner,props.state.epoch,props.kind]);
  // Refresh linked results in place without resetting this window's brush or colors.
  const output=props.state.output;
  const key=output?.renderer==='lisa'&&output.type==='significance'&&!output.paired?'significance':version;
  return <MapHost.Provider value={{...props.mapHost,layers:props.state.mapLayers}}><Content key={key} {...props} reportLog={reportLog}/></MapHost.Provider>;
}
function Content(props) {
  if(props.kind==='preferences')return <Preferences128 {...props}/>;
  if (Object.hasOwn(commands.Time,props.kind)) return <Time20 {...props}/>;
  if(Object.hasOwn(maps,props.kind))return <StatMap {...props}/>;
  if(props.kind==='categories')return <Categories {...props}/>;
  return Object.hasOwn(geometry,props.kind) ? <GeometryView {...props} /> : <StatisticalStudy {...props} />;
}

function StatisticalStudy({ reportLog, mapReady, record, kind, state, query, send, onClose, owner }) {
  const linked=kind==='mapOutput'&&state.output?.moran;
  const [sample, setSample] = useState(null),
    [error, setError] = useState('');
  const [spatial,setSpatial]=useState(null);
  const { epoch, rev, x, y, name, selectedSlots } = state;
  const hasAnalysis=Boolean(state.hasAnalysis || state.activeWeights);
  const container = useRef();
  const capture = React.useCallback((value) => {
    if (container.current) container.current.dataset.numbers = JSON.stringify(value);
  }, []);
  const active = useRef(false);
  const current = useRef();
  current.current = { send, query, rev };
  useEffect(() => {
    if(kind==='mapOutput'&&!linked)return cancel;
    let disposed = false;
    current.current
      .query({ model: 'data', ...(lisaKinds.includes(kind)?{method:'conditional'}:kind==='conditional'||kind==='HISTOGRAM'?{method:kind}:{}), geometry: lisaKinds.includes(kind) || kind==='weights22' || kind==='conditional' || (kind==='tsne' && !(state.rows>5000)) || ['pca','mds','kmeans','kmedians','scmeans','makespatial','heat30','dbscan30','hdbscan30','validity22','match22','schc','skater','redcap', 'ward', 'azp', 'maxp', 'spectral', 'pam', 'inference', ...Object.keys(commands.Rates)].includes(kind) })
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
  if (kind==='mapOutput'&&!linked?!state.output:!sample)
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
    view:state.savedView,record,revision:rev,
    data: input,
    time: state.theme?.time,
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
      style={{ position:'relative', height: '100%', width: '100%', minHeight: 0 }}
    >
      {linked?(
        <Moran23 {...props} kind={linked.kind} view={linked} owner={owner} epoch={epoch} linkedTitle={state.output.title}
          weightNames={state.weightNames} run={spec=>{
            if(state.output.knn&&spec.model==='weights22'){
              const {options}=spec;
              return query({...spec,options:{...options,name:'',params:{...options.params,knn:state.output.knn}}});
            }
            return query(spec);
          }}/>
      ):kind==='mapOutput'?(
        <OutputMap {...props} state={state} model={state.output} {...{owner,epoch,mapReady}}/>
      ):['spatialCorrelogram','distanceScatter'].includes(kind) ? (
        <Pairs23 {...props} owner={owner} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : kind==='neighborMatch' ? (
        <Neighbor28 {...props} owner={owner} epoch={epoch} initialResult={state.lisaResult}/>
      ) : lisaKinds.includes(kind) ? (
        <Lisa26 {...props} profiles={state.theme?.profiles} owner={owner} epoch={epoch} initialResult={state.lisaResult} activeWeights={state.activeWeights} weightNames={state.weightNames}/>
      ) : ['moran','moranDiff','moranBi','moranEB'].includes(kind) ? (
        <Moran23 {...props} owner={owner} epoch={epoch} initialFit={state.lisaResult?.fit} activeWeights={state.activeWeights} weightNames={state.weightNames}/>
      ) : kind==='weights22' ? (
        <Weights22 {...props} theme={state.theme} active={state.activeWeights} names={state.weightNames}/>
      ) : ['heat30','dbscan30','hdbscan30'].includes(kind) ? (
        <Density30 epoch={epoch} {...props} initialFit={state.lisaResult?.fit}/>
      ) : kind==='match22' ? (
        <ClusterMatch {...props} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : kind==='validity22' ? (
        <Validity22 {...props} reportLog={reportLog} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : ['schc','skater','redcap'].includes(kind) ? (
        <Regional21 {...props} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : spatial || kind==='scmeans' || kind==='makespatial' ? (
        <Spatial21 {...props} epoch={epoch} initialFit={state.lisaResult?.fit} initial={spatial} onBack={spatial?()=>setSpatial(null):undefined}/>
      ) : analysis ? (
        <AnalysisTool {...props} owner={owner} pcaLog={reportLog} epoch={epoch} initialFit={state.lisaResult?.fit} title={labels[kind]} activeWeights={state.activeWeights} weightNames={state.weightNames} />
      ) : kind==='regression' ? (
        <RegressionDialog {...props} fieldOrder={state.theme?.columns} epoch={epoch} initialFit={state.lisaResult?.fit} activeWeights={state.activeWeights}/>
      ) : ['kmeans', 'kmedians', 'ward'].includes(kind) ? (
        <Models {...props} epoch={epoch} initialFit={state.lisaResult?.fit} onSpatial={setSpatial}/>
      ) : kind==='HISTOGRAM' || kind==='box' ? (
        <Distribution19 {...props} {...{state,owner,send}} profiles={state.theme?.profiles} mapTheme={state.theme} mapCounts={state.legendCounts} />
      ) : kind==='averages' ? (
        <Averages20 {...props} {...{owner,epoch}} />
      ) : kind==='SCATTER' ? (
        <Scatter19 {...props} epoch={epoch} />
      ) : ['pcp','3d','conditional','bubble'].includes(kind) ? (
        <Multi20 {...props} activeWeights={state.activeWeights} epoch={epoch} owner={owner} profiles={state.theme?.profiles} />
      ) : kind==='matrix' ? (
        <Matrix19 {...props} epoch={epoch} owner={owner} />
      ) : (
        <Explore {...props} />
      )}
    </div>
  );
}
