import type {MoranScatterPlotView} from './MoranScatterPlot.tsx';
import type {LegacyRecord, StudyData, RunModel, RecordView} from './types.ts';
import React, { useEffect, useRef, useState } from 'react';
import { AnalysisTool } from './AnalysisTool.tsx';
import tools from './analysis-tools.json';
import extensions from './extensions.json';
import advanced from './advanced.json';
import { DensityClustering } from './DensityClustering.tsx';
import {ClusterMatch} from './ClusterMatch.tsx';
import { ClusterValidation } from './ClusterValidation.tsx';
import { RegionalClustering } from './RegionalClustering.tsx';
import { SpatialClustering } from './SpatialClustering.tsx';
import { Models } from './Models.tsx';
import { Explore } from './Explore.tsx';
import { WeightsManager } from './WeightsManager.tsx';
import { DistancePlots } from './DistancePlots.tsx';
import { NeighborMatch } from './NeighborMatch.tsx';
import { LisaMaps } from './LisaMaps.tsx';
import lisaKinds from './lisa-methods.json';
import { MoranScatterPlot } from './MoranScatterPlot.tsx';
import { MultivariatePlots } from './MultivariatePlots.tsx';
import { AveragesChart } from './AveragesChart.tsx';
import { ScatterPlot } from './ScatterPlot.tsx';
import { TimeGroups } from './TimeGroups.tsx';
import { ScatterPlotMatrix } from './ScatterPlotMatrix.tsx';
import { DistributionPlot } from './DistributionPlot.tsx';
import commands from './commands.json';
import maps from './statistical-map-labels.json';
import { StatMap } from './StatisticalMap.tsx';
import geometry from './geometry-actions.json';
import { GeometryView } from './GeometryView.tsx';
import { Categories } from './CategoryEditor.tsx';
export const labels:Record<string,string> = Object.assign({mapOutput:'Map',preferences:'Preferences',heat30:'Heat Map',weights22:'Weights Manager',categories:'Category Editor'},maps, ...Object.values(commands),Object.fromEntries(Object.entries(geometry).map(([k,v])=>[k,v.label])));

import {Preferences} from './Preferences.tsx';
import {MapHost} from './MapWindow.tsx';
import {RegressionDialog} from './RegressionDialog.tsx';
import {OutputMap} from './OutputMap.tsx';

export type StudyState = {
  activeEpsg?: number;
  movieRevision?: unknown;
  moviePlay?: unknown;
  output?: LegacyRecord & {
    moran?: LegacyRecord & {kind: string};
    renderer?: string;
    type?: string;
    paired?: boolean;
    title: string;
  };
  theme: import('./Theme.tsx').MapTheme;
  lisaResult?: LegacyRecord & {fit?: LegacyRecord};
  epoch: string | number;
  mapLayers?: {active: boolean; name: string}[];
  rev: string | number;
  x: string;
  y: string;
  name: string;
  selectedSlots: number[];
  hasAnalysis: boolean;
  activeWeights: string;
  rows: number;
  probe: boolean;
  facet?: unknown;
  savedView?: LegacyRecord;
  weightNames: string[];
  allowTiles?: boolean;
  legendCounts: number[];
  draftFields?: string[];
};

type StudyProps = React.ComponentProps<typeof StatisticalStudy> & {
  mapHost?: LegacyRecord;
  openSource?: (field: string) => void;
};
type StudyResult = Pick<StudyData, 'keys' | 'columns'> & {
  epsg: number;
  textConditions: Record<string, number[]>;
  geometry: import('./types.ts').StudyGeometry[];
  fields: string[];
};
type StudySample = StudyData & StudyResult & {x: string; y: string};

type StudyWindowProps = Omit<StudyProps, 'outputVersion' | 'reportLog' | 'query'> & {
  version: number;
  query: (spec: LegacyRecord) => Promise<unknown>;
};

type SavedView<C extends React.ElementType> = React.ComponentProps<C>['view'];

export function Study({version,...props}: StudyWindowProps) {
  // A new recipe remounts the controls. Keep the report log local to the window.
  const reportLog=React.useMemo<{text:string[];pca:import('./pca-report.ts').PcaLog}>(()=>({text:[],pca:[]}),[props.owner,props.state.epoch,props.kind]);
  // Refresh linked results in place without resetting this window's brush or colors.
  const output=props.state.output;
  const key=output?.renderer==='lisa'&&output.type==='significance'&&!output.paired?'significance':version;
  return <MapHost.Provider value={{...props.mapHost,layers:props.state.mapLayers}}><Content key={key} outputVersion={version} {...props} query={props.query as RunModel} reportLog={reportLog}/></MapHost.Provider>;
}
function Content(props: StudyProps) {
  if(props.kind==='preferences')return <Preferences {...props as React.ComponentProps<typeof Preferences>}/>;
  if (Object.hasOwn(commands.Time,props.kind)) return <TimeGroups {...props as React.ComponentProps<typeof TimeGroups>}/>;
  if(Object.hasOwn(maps,props.kind))return <StatMap {...props as React.ComponentProps<typeof StatMap>}/>;
  if(props.kind==='categories')return <Categories {...props as React.ComponentProps<typeof Categories>}/>;
  return Object.hasOwn(geometry,props.kind) ? <GeometryView {...props as React.ComponentProps<typeof GeometryView>} /> : <StatisticalStudy {...props} />;
}

function StatisticalStudy({ reportLog, mapReady, outputVersion, record, kind, state, query, send, onClose, owner }: {
  reportLog: {text:string[];pca:import('./pca-report.ts').PcaLog};
  mapReady: () => void;
  outputVersion: number;
  record: RecordView;
  kind: string;
  state: StudyState;
  query: RunModel;
  send: (message: LegacyRecord) => void;
  onClose: () => void;
  owner: number;
}) {
  const linked=kind==='mapOutput'&&state.output?.moran;
  const [sample, setSample] = useState<StudySample|null>(null),
    [error, setError] = useState('');
  const { epoch, rev, x, y, name, selectedSlots } = state;
  const hasAnalysis=Boolean(state.hasAnalysis || state.activeWeights);
  const container = useRef<HTMLDivElement>(null);
  const capture = React.useCallback((value: LegacyRecord | null) => {
    if (container.current) container.current.dataset.numbers = JSON.stringify(value);
  }, []);
  const active = useRef(false);
  const current = useRef<{send: typeof send;query: typeof query;rev: typeof rev}>(undefined);
  current.current = { send, query, rev };
  useEffect(() => {
    if(kind==='mapOutput'&&!linked)return cancel;
    let disposed = false;
    current.current!
      .query({ model: 'data', ...(lisaKinds.includes(kind)?{method:'conditional'}:kind==='conditional'||kind==='HISTOGRAM'?{method:kind}:{}), geometry: lisaKinds.includes(kind) || kind==='weights22' || kind==='conditional' || (kind==='tsne' && !(state.rows>5000)) || ['pca','mds','kmeans','kmedians','scmeans','makespatial','heat30','dbscan30','hdbscan30','validity22','match22','schc','skater','redcap', 'ward', 'azp', 'maxp', 'spectral', 'pam', 'inference', ...Object.keys(commands.Rates)].includes(kind) })
      .then(raw => {
        const result=raw as StudyResult;
        if (!disposed) setSample({ ...result, keys: result.keys, columns: result.columns, name, x, y, hasWeights: hasAnalysis });
      })
      .catch((e: Error) => {
        if (!disposed) setError(e.message);
      });
    return () => {
      disposed = true;
      if (active.current) cancel();
    };
  }, [epoch, kind]);
  function brush(phase: string, slots: number[] = [], mode = 'replace') {
    current.current!.send({ owner, phase, base: current.current!.rev, mode, slots: Array.from(slots) });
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
    initialFacet: state.facet as string|undefined,
    record,revision:rev,
    data: input!,
    time: state.theme?.time,
    selected: selectedSlots || [],
    onClose,
    onSelect(slots: number[], mode: string) {
      brush(active.current ? 'finish' : 'select', slots, mode);
      active.current = false;
    },
    onPreview(slots: number[], mode: string) {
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
        <MoranScatterPlot {...props} kind={linked.kind} view={linked as MoranScatterPlotView} owner={owner} epoch={epoch} linkedTitle={state.output!.title}
          weightNames={state.weightNames}/>
      ):kind==='mapOutput'?(
        <OutputMap {...props} outputVersion={outputVersion} state={state} model={state.output as import('./OutputMap.tsx').OutputMapModel} {...{owner,epoch,mapReady}}/>
      ):['spatialCorrelogram','distanceScatter'].includes(kind) ? (
        <DistancePlots {...props} view={state.savedView as SavedView<typeof DistancePlots>} owner={owner} epoch={epoch} initialFit={state.lisaResult?.fit as React.ComponentProps<typeof DistancePlots>['initialFit']}/>
      ) : kind==='neighborMatch' ? (
        <NeighborMatch state={state} {...props} view={state.savedView as SavedView<typeof NeighborMatch>} owner={owner} epoch={epoch} initialResult={state.lisaResult as React.ComponentProps<typeof NeighborMatch>['initialResult']}/>
      ) : lisaKinds.includes(kind) ? (
        <LisaMaps {...props} view={state.savedView as SavedView<typeof LisaMaps>} profiles={state.theme?.profiles} owner={owner} epoch={epoch} initialResult={state.lisaResult as React.ComponentProps<typeof LisaMaps>['initialResult']} activeWeights={state.activeWeights} weightNames={state.weightNames}/>
      ) : ['moran','moranDiff','moranBi','moranEB'].includes(kind) ? (
        <MoranScatterPlot {...props} view={state.savedView as SavedView<typeof MoranScatterPlot>} owner={owner} epoch={epoch} initialFit={state.lisaResult?.fit as React.ComponentProps<typeof MoranScatterPlot>['initialFit']} activeWeights={state.activeWeights} weightNames={state.weightNames}/>
      ) : kind==='weights22' ? (
        <WeightsManager {...props} initialFacet={state.facet as React.ComponentProps<typeof WeightsManager>['initialFacet']} view={state.savedView as SavedView<typeof WeightsManager>} epoch={epoch} owner={owner} allowTiles={state.allowTiles} theme={state.theme} active={state.activeWeights} names={state.weightNames}/>
      ) : ['heat30','dbscan30','hdbscan30'].includes(kind) ? (
        <DensityClustering epoch={epoch} {...props} view={state.savedView as SavedView<typeof DensityClustering>} initialFit={state.lisaResult?.fit}/>
      ) : kind==='match22' ? (
        <ClusterMatch {...props} view={state.savedView as SavedView<typeof ClusterMatch>} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : kind==='validity22' ? (
        <ClusterValidation {...props} view={state.savedView as SavedView<typeof ClusterValidation>} reportLog={reportLog.text} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : ['schc','skater','redcap'].includes(kind) ? (
        <RegionalClustering {...props} view={state.savedView as SavedView<typeof RegionalClustering>} activeWeights={state.activeWeights} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : kind==='scmeans' || kind==='makespatial' ? (
        <SpatialClustering {...props} initialFacet={state.facet as React.ComponentProps<typeof SpatialClustering>['initialFacet']} view={state.savedView as SavedView<typeof SpatialClustering>} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : analysis ? (
        <AnalysisTool {...props} view={state.savedView as SavedView<typeof AnalysisTool>} rateState={state} owner={owner} pcaLog={reportLog.pca} epoch={epoch} initialFit={state.lisaResult?.fit} title={labels[kind]} activeWeights={state.activeWeights} weightNames={state.weightNames} />
      ) : kind==='regression' ? (
        <RegressionDialog {...props} view={state.savedView as SavedView<typeof RegressionDialog>} reportLog={reportLog.text} fieldOrder={state.theme?.columns} epoch={epoch} initialFit={state.lisaResult?.fit} activeWeights={state.activeWeights}/>
      ) : ['kmeans', 'kmedians', 'ward'].includes(kind) ? (
        <Models {...props} view={state.savedView as SavedView<typeof Models>} epoch={epoch} initialFit={state.lisaResult?.fit}/>
      ) : kind==='HISTOGRAM' || kind==='box' ? (
        <DistributionPlot {...props} view={state.savedView as SavedView<typeof DistributionPlot>} {...{state:state as React.ComponentProps<typeof DistributionPlot>['state'],owner,send}} profiles={state.theme?.profiles} mapTheme={state.theme} mapCounts={state.legendCounts} />
      ) : kind==='averages' ? (
        <AveragesChart {...props} view={state.savedView as SavedView<typeof AveragesChart>} {...{owner,epoch}} />
      ) : kind==='SCATTER' ? (
        <ScatterPlot {...props} view={state.savedView as SavedView<typeof ScatterPlot>} owner={owner} epoch={epoch} />
      ) : ['pcp','3d','conditional','bubble'].includes(kind) ? (
        <MultivariatePlots {...props} view={state.savedView as SavedView<typeof MultivariatePlots>} state={state} draftFields={state.draftFields} activeWeights={state.activeWeights} epoch={epoch} owner={owner} profiles={state.theme?.profiles} />
      ) : kind==='matrix' ? (
        <ScatterPlotMatrix {...props} view={state.savedView as SavedView<typeof ScatterPlotMatrix>} state={state} epoch={epoch} owner={owner} />
      ) : (
        <Explore {...props} />
      )}
    </div>
  );
}
