import type {LisaLayoutPreviewScene} from './LisaLayoutPreview.tsx';
import type {StudyGeometry} from './types.ts';
import type {LisaBaseGeo} from './LisaBase.tsx';
import type {LisaConnectivityDisplay} from './LisaConnectivity.tsx';
import type {MoranScatterPlotView} from './MoranScatterPlot.tsx';
import type {NeighborMatchData, NeighborMatchResult} from './NeighborMatch.tsx';
import type {LocalJoinCountsData} from './LocalJoinCounts.tsx';
import type {LocalSpatialStatisticsTime} from './LocalSpatialStatistics.tsx';
import type {NeighborComponentsSummary} from './NeighborComponents.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {LisaSaveFields,validateLisaFields} from './LisaSaveFields.tsx';
import {InferenceSettings} from './InferenceSettings.tsx';
import React,{useEffect,useMemo,useState} from 'react';
import {groupOf,periodColumns,lisaPeriods,periodLabel} from './periods.ts';
import {validMoranTime,scatterOnly,scatterRecipe} from './moranViews.ts';
import {timedLisaKinds,quantileKinds,joinKinds,autoRestore,localMoranKinds,localMaps,viewState,lisaStyle,lisaMethods,lisaBins,lisaBinsByMethod,lisaComparisons as alternatives} from './view-state.ts';
import {LisaLayoutPreview} from './LisaLayoutPreview.tsx';
import {captureLayout} from './lisa-layout.ts';
import {lisaOutline,getisSaveTitle,registerLisaMap,exportLisaMap,lisaTitle} from './lisa-image.ts';
import {useSeed} from './useSeed.ts';
import {LisaBoxPlot} from './LisaBoxPlot.tsx';
import {SignificanceSensitivity} from './SignificanceSensitivity.tsx';
import {NeighborComponents} from './NeighborComponents.tsx';
import {pairedCounts,overlapLabels} from './local-comparison.ts';
import {LocalStatisticRanking,LocalStatisticComparison} from './LocalStatisticComparison.tsx';
import {Plot,style} from './Explore.tsx';
import {layout} from './ConnectivityHistogram.tsx';
import {useMapBrush} from './Brush.tsx';
import {Variable,MoranScatterPlot} from './MoranScatterPlot.tsx';
import {WeightsComparison} from './WeightsComparison.tsx';
import {BinaryIndicators,focalIndicatorFields,groups as joinGroups} from './BinaryIndicators.tsx';
import {ClassicIcon} from './ClassicIcon.tsx';
import {joinWarning,initialJoinFields,LocalJoinCounts,joinFieldsReady} from './LocalJoinCounts.tsx';
import {geographic,initialMatchFields,MatchKnnSettings,MatchParallelCoordinates,NeighborMatchVariables} from './NeighborMatch.tsx';
import {initialLocalFields,LocalSpatialStatistics} from './LocalSpatialStatistics.tsx';
import {filterParams,inferenceAction,lisaSheet,lisaPartition,cellSummary,levels,screen,outputs} from './local-inference.ts';
import commands from './commands.json';

const format=(v: number)=>Number.isFinite(v)?String(Number(v.toPrecision(6))):'—';
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
const matching=(ids: number[],id: number)=>ids.flatMap((c,i)=>c===id?[i]:[]);
const methodNames={...alternatives,
  localBi:'Bivariate Local Moran',gearyMulti:'Multivariate Local Geary'};
function comparisonTitle({kind,fields}: {kind:string;fields:string[]}){
  if(kind==='localBi')return fields[0]+' × lag('+fields[1]+')';
  return methodNames[kind as keyof typeof methodNames]+' · '+fields.join(kind==='diffLocal'?' − ':kind==='ebLocal'?' / ':', ');
}
const titles={box:'Box Map',binary:'Indicator Map',cluster:'Cluster Map',significance:'Significance Map'};
import {usePlotText,useLanguage} from './locale.tsx';

// On a Geary map the sign describes spatial association, not the sign of the data.
function useLisaText(){
  const t=usePlotText();
  return useLanguage()==='zh'?(label: string)=>label==='Negative'?t('Negative association'):
    label==='Positive'?t('Positive association'):t(label):t;
}
import {MapColors,useLisaAppearance,useLisaPerimeter} from './LisaAppearance.tsx';
import {ConnectivityMenu,useLisaGraph,useLisaConnectivity} from './LisaConnectivity.tsx';
import {useLisaLayers} from './LisaLayers.tsx';
import {useLisaBase} from './LisaBase.tsx';
import {useSvgNavigation} from './CartogramNavigation.tsx';
import {MapHost,MapWindow,LinkedLisa} from './MapWindow.tsx';
import {LisaMenu,menuStyle,shapes,ShapeOptions,useLisaMenu} from './LisaOptions.tsx';

type LisaMapsOptions = {quantiles: LisaMapsQuantileItem[]; noColocation: boolean; upperTail: boolean};

type LisaMapsNavigation = ReturnType<typeof useSvgNavigation>;

type LisaMapsBase = LegacyRecord & {
  inference: LegacyRecord & {alpha: number};
  opacity?: number;
  layer: string;
  seed: number;
  ranges: number;
  permutations: number;
};

type LisaMapsStack = LegacyRecord & {
  below: LisaMapsBelowItem[];
  above: LisaMapsAboveItem[];
  opacity: number;
  visible?: boolean;
};

type LisaMapsGraph = ReturnType<typeof useLisaGraph>;

type LisaMapsAppearance = ReturnType<typeof useLisaAppearance>;

type LisaMapsBorder = LegacyRecord & {
  artwork: React.ReactNode;
};

type LisaMapsGeo = LisaBaseGeo &
  LegacyRecord & {
    centers: (number[] | null)[];
    paths: string[];
    bounds: number[];
    areas?: string[];
    extent?: number[];
  };

type LisaMapsResult = LisaMapsBase &
  NeighborMatchResult &
  LegacyRecord & {
    local: number[];
    p: number[];
    fields: string[];
    center: LegacyRecord & {reference: number[]; z: number; lag: number};
    labels: string[];
    colors: string[];
    inference: React.ComponentProps<typeof InferenceSettings>['result']['inference'] &
      Record<string, number>;
    kind: string;
    z: number[];
    lag: number[];
    quadrant: number[];
    seed: number;
    ranges: number;
    permutations: number;
    standard?: boolean;
    upperTail: boolean;
    quantiles: LisaMapsQuantileItem[];
    noColocation: boolean;
    sites: number;
    joinPopulation: number;
    targetCount: number;
    breaks: {k: number; at: number}[];
    save: string[];
    extra: LisaMapsOutputItem[];
  };

type LisaMapValues = LegacyRecord & {
  cores?: number[];
  cluster?: number[];
  significance?: number[];
  box?: number[];
  binary?: number[];
  legends: Record<string, LisaMapsRow[]>;
};

type LisaMapsView = LegacyRecord & {
  legends: Record<string, LisaMapsRow[]>;
  options: LegacyRecord & {
    syncFields: boolean[];
    quantiles: LisaMapsQuantileItem[];
    noColocation: boolean;
    upperTail: boolean;
    weights: string;
    neighborCount: number;
    metric: string;
    epsg: number;
    rowStandardized: boolean;
    separateMedians: boolean;
    permutations: number;
    compareStandard: boolean;
    medianAxes: string;
    compareMap: string;
    cluster: boolean;
    significance: boolean;
    scatter: boolean;
    correction: string;
    shape: string;
    status: boolean;
    clusterColors: string[];
    significanceColors: string[];
    sync: boolean;
    syncSecond: boolean;
    seed: number;
    ranges: number;
  };
  fields: string[];
};

type LisaMapsRow = LegacyRecord & {
  i: number;
  paletteIndex?: number;
  label: string;
  color: string;
  n: number;
  exact?: boolean;
};

type LisaMapsBelowItem = LegacyRecord & {
  artwork: React.ReactNode;
};

type LisaMapsAboveItem = LegacyRecord & {
  artwork: React.ReactNode;
};

type LisaMapsSplit = LegacyRecord & {
  cells:(number|null)[];
  missing:number;
  recipe: LisaMapsRecipe & {conditionalWindow?: boolean};
  axes: ClusterAxis[];
  sheet?: {index: number; pages: number};
  groups: {label: string; slots: number[]; cell?: number}[];
  cols: number;
  rows: number;
  title: string;
};

type LisaMapsDisplay = LisaConnectivityDisplay &
  LegacyRecord & {
    colors: {cluster: string[]; significance: string[]};
    appearance: LisaMapsAppearance;
    time: LegacyRecord;
    id: string;
    status: boolean;
    changeColors: (colors: LisaMapsDisplay['colors']) => void;
    epoch: number | string;
    warn: (message: string) => void;
    run: RunModel;
    weightsLabel?: string;
    scopeRows: (key: string) => Promise<number[]>;
    components: (mutual: boolean) => Promise<LisaMapsGroups>;
    controls: React.Ref<LisaMapsControls>;
  };

type ClusterAxis = LegacyRecord & {
  labels?: string[];
  method: string;
  ticks?: number[];
  breaks?: number[];
  field: string;
};

type LisaMapsLegendItem = LegacyRecord & {
  i: number;
  label: string;
  color: string;
  n: number;
  exact?: boolean;
};

type LisaMapsRight = LegacyRecord & {
  fields: string[];
  kind: string;
  standard?: boolean;
  medianAxes?: string;
};

type LisaMapsVariables = LegacyRecord & {
  columns: string[];
  text: string[];
  time: LisaMapsTime;
};

type LisaMapsRecipe = LegacyRecord &
  Partial<{
    horizontalField: string;
    verticalField: string;
    hm: string;
    hk: number;
    vm: string;
    vk: number;
    syncX: boolean;
    syncY: boolean;
    axisDigits: number;
    conditionalWindow?: boolean;
  }>;

type LisaMapsValue = LegacyRecord & {
  method: string;
  field: string;
  k: number;
};

type ClusterVariable = LegacyRecord & {
  field: string;
  method: string;
  k: number;
};

export type LisaMapsTime = LocalSpatialStatisticsTime &
  LegacyRecord & {
    labels: string[];
    index: number;
  };

type LisaMapsProps = LegacyRecord & {
  view: LegacyRecord;
  record: import('./types.ts').RecordView;
};

type LisaMapsPlot = MoranScatterPlotView &
  LegacyRecord & {
    kind: string;
  };

type LisaMapsIssue = LegacyRecord & {
  missingPeriods: LisaMapsMissingPeriodItem[];
  conflicts: string[];
};

type LisaMapsMissingPeriodItem = LegacyRecord & {
  axis?: string;
  name?: string;
  period: number;
  field: string;
  slot?: number;
};

type LisaMapsData = NeighborMatchData &
  LocalJoinCountsData &
  StudyData & {
    x: string;
    textConditions: Record<string, number[]>;
    geometry: StudyGeometry[];
  };

type LisaMapsInitialResult = LisaMapsResult & {
  partition: LisaMapsSplit;
  paired: LisaMapsOther;
};

type LisaMapsKnn = LegacyRecord & {
  k: number;
  metric: string;
  epsg: number;
};

type LisaMapsOther = LisaMapsResult &
  LegacyRecord & {
    inference: Record<string, number>;
    fields: string[];
    kind: string;
    medianAxes?: string;
    standard?: boolean;
  };

type LisaMapsGroups = NeighborComponentsSummary &
  LegacyRecord & {
    mutual: number;
  };

type LisaMapsConflict = LegacyRecord & {
  field: string;
};

type LisaMapsQuantileItem = LegacyRecord & {
  field: string;
  at: number;
  k: number;
};

type LisaMapsControls = LegacyRecord & {
  colors: () => void;
  save: (field: string) => void;
};

type LisaMapsOutputItem = LegacyRecord & {
  values: (number|null)[];
  label: string;
  field: string;
};

type LisaMapsGroupItem = LegacyRecord & {
  slots: number[];
};

export type InferenceAction = LegacyRecord & Partial<{
  conditional: LisaMapsRecipe;
  save: LisaMapsSaveItem[];
  syncFields: boolean[];
  scope: string;
  focalOnly: boolean;
  syncSecond: boolean;
  sync: boolean;
  threshold: number;
  correction: React.ComponentProps<typeof InferenceSettings>['correction'];
  permutations: number;
  seed: number;
  ranges: number;
}>;

export type InferenceHandler = (action: InferenceAction) => Promise<boolean | 'unchanged' | void>;

type LisaMapsSaveItem = LegacyRecord & {
  field: string;
  enabled: boolean;
  caption: string;
};

type LisaMapsConfig = LisaMapsRecipe & Partial<LisaMapsView['options']> & {
  threshold?: number;
  compareKind?: string;
  compareField?: string;
  compareSecond?: string;
};

type LisaMapsAxes = LegacyRecord & {
  options: LisaMapsSplit['recipe'];
};

type LisaMapsValuesToSaveItem = {
  field: string;
  label: string;
  values: (number | null)[];
};

type LisaMapsAxeItem = LegacyRecord & {
  field: string;
};

type LisaMapsHost = LegacyRecord & {
  closed: string[];
  onInference: (handler: InferenceHandler) => () => void;
};

type LisaMapsNext = LisaMapsResult;

export const css=`
.lisa-root{overflow:auto;position:relative}
.lisa-root[data-choosing] .lisa-setup{margin:20px auto;max-width:96%}
.lisa-root[data-choosing] .lisa-setup .xp-row{align-items:stretch;display:grid;gap:10px}
.lisa-root[data-choosing] .lisa-setup .xp-row label{display:grid;gap:5px}
.lisa-root[data-choosing] .xp-row select{width:300px;max-width:100%}
.lisa-root[data-choosing] .lisa-setup[data-diff] .xp-row{display:flex;align-items:end;flex-wrap:wrap;gap:12px}
.lisa-root[data-choosing] .lisa-setup[data-join]{width:min(360px,96%)}
.lisa-root[data-choosing] .lisa-setup[data-join=joinBi]{width:min(444px,96%)}
.lisa-root[data-choosing] .lisa-setup[data-join] .xp-row{grid-template-columns:1fr 1fr;min-width:0}
.lisa-root[data-choosing] .lisa-setup[data-join] .xp-row>:not(button){grid-column:1/-1;min-width:0}
.lisa-root[data-choosing] .lisa-setup[data-join] .xp-row>label{grid-template-columns:auto minmax(0,1fr);align-items:center}
.lisa-root[data-choosing] .lisa-setup[data-join] .xp-row>label select{width:100%;max-width:none;min-width:0}
.lisa-root[data-choosing] .lisa-setup[data-join] .xp-row>button{max-width:none}
.lisa-root .lisa-setup[data-quantile]{container:quantile-layout / inline-size;width:min(420px,96%)}
.lisa-root .lisa-setup[data-quantile=quantileMulti]{width:min(795px,96%)}
.lisa-root .lisa-setup[data-quantile] .xp-row{display:grid;grid-template-columns:minmax(0,1fr) auto;min-width:0}
.lisa-root .lisa-setup[data-quantile] .xp-row>:not(button){grid-column:1/-1;min-width:0}
.lisa-root .lisa-setup[data-quantile] .xp-row>label:has(#lisa26-weights){grid-column:1}
.lisa-root .lisa-setup[data-quantile] .xp-row>label:not(:has(#lisa29-write)){grid-template-columns:auto minmax(0,1fr);align-items:center}
.lisa-root .lisa-setup[data-quantile] .xp-row>label select{width:100%;min-width:0;max-width:none}
.lisa-root .lisa-setup[data-quantile] .xp-row>label:has(#lisa29-write){display:flex;flex-direction:row;align-items:center}
.lisa-root #lisa29-manager{padding:2px 4px;align-self:center;display:flex;align-items:center}
.lisa-root[data-choosing] .lisa-setup[data-quantile] .xp-row{gap:8px}
.lisa-root .lisa-setup[data-quantile] .lisa29-geo{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.lisa-root .lisa-setup[data-quantile] .lisa29-geo label{display:flex;align-items:center;gap:6px;flex-direction:row}
.lisa-root .lisa-setup[data-quantile] .lisa29-geo input{width:72px}
.lisa-root .lisa-setup[data-quantile] .lisa29-geo select{width:auto}
.lisa-root .lisa-setup[data-quantile] #lisa26-run{justify-self:end;min-width:90px}
.lisa-root[data-choosing] .lisa-setup[data-diff]{width:min(470px,96%)}
.lisa-root[data-choosing] .lisa-setup[data-diff] label{flex:1 1 90px;min-width:0;grid-template-columns:minmax(0,1fr)}
.lisa-root[data-choosing] .lisa-setup[data-diff] label select{min-width:0;width:100%}
.lisa-root[data-choosing] .lisa-setup[data-diff] label:first-child{flex-basis:145px}
.lisa-root[data-choosing] .lisa-setup[data-diff] label:has(#lisa26-weights){flex-basis:65%}
.lisa-root[data-choosing] .lisa-setup[data-diff] [role=alert]{flex-basis:100%;color:#ac4326}
.lisa-root[data-choosing] .lisa-setup[data-diff] [aria-hidden]{align-self:end;margin-bottom:7px}
.lisa-root[data-choosing] .lisa-setup[data-rate] .xp-row{grid-template-columns:minmax(0,1fr) auto auto;align-items:end}
.lisa-root[data-choosing] .lisa-setup[data-rate] .xp-row>div,.lisa-root[data-choosing] .lisa-setup[data-rate] .xp-row>label:not(:has(#lisa26-weights)){grid-column:1/-1}
.lisa-root[data-choosing] .lisa-setup[data-rate] .xp-row>label{grid-template-columns:auto minmax(0,1fr);align-items:center}
.lisa-root[data-choosing] .lisa-setup[data-rate] .xp-row>label select{min-width:0;width:100%}
.lisa-root[data-choosing] .lisa-setup[data-rate] #lisa28-reverse{grid-column:1/-1;justify-self:center;max-width:none}
.lisa-root[data-choosing] .xp-empty{display:none}
.lisa-root[data-choosing] .lisa-popup{margin:auto;width:min(360px,96%);position:absolute;inset:0;height:fit-content}
.lisa-root[data-choosing] .lisa-setup .xp-row label.vp-row{display:flex;flex-direction:row;align-items:center}
.lisa-root[data-choosing] .variable-picker .vp-list{max-height:30vh}
.lisa-root[data-choosing] .variable-picker input[type=checkbox]{width:14px;padding:0}
.lisa-root .lisa-outputs{display:grid;gap:10px;padding:12px 20px 20px}
.lisa-root .lisa-outputs label{display:flex;gap:6px;align-items:center}
.lisa-root .xp-row{flex-shrink:0}
.lisa-root .xp-row button,.lisa-root .xp-row select{max-width:188px}
.lisa-root input:not([type=checkbox],[type=radio]){width:135px;padding:5px 7px;border-radius:5px;border:1px solid #bdccd6;color:inherit}
.lisa-root input[type=number]{width:85px}
.lisa-root input{accent-color:#007971}
.lisa-root fieldset{margin:0;padding:0;border:none;min-width:0}
.lisa-root button:disabled{opacity:.55;cursor:default}
.lisa-root .lisa-main{background:#00756e;color:white;border-color:#00756e}
.lisa-root .lisa-work{display:flex;flex:1;min-height:285px;overflow-x:auto}
.lisa-root .lisa-panel{display:flex;flex:1;flex-direction:column;min-width:245px;min-height:0;border-right:1px solid #dfe9ed}
.lisa-root h3{font-size:14px;margin:9px 14px}
.lisa-root .lisa-panel svg{width:100%;min-height:150px;flex:1;display:block}
.lisa-root .lisa-panel path[data-slot]:hover{stroke:#53201a;stroke-width:2}
.lisa-root .lisa-legend{display:flex;flex-wrap:wrap;gap:2px;padding:6px 9px}
.lisa-root .lisa-legend button{max-width:none;border:1px solid transparent;display:inline-flex;align-items:center;gap:4px;min-height:25px;padding:3px 4px}
.lisa-root .lisa-legend button:hover{border-color:#00857d}
.lisa-root .lisa-legend i{width:13px;height:13px;border-radius:3px;box-shadow:inset 0 0 0 1px #0001}
.lisa-root .lisa-legend strong{font-weight:600;color:#b54b17}
.lisa-root .lisa-popup{background:white;box-shadow:0 9px 24px #1738573d;border:1px solid #bacfd8;border-radius:9px;position:sticky;bottom:6px;align-self:flex-end;z-index:8;width:min(580px,98%);margin-right:8px;max-height:85%;overflow:auto;flex-shrink:0}
.lisa-root .lisa-work.has-cross{flex-wrap:wrap;min-height:0;overflow:auto}
.lisa-root .lisa-work.has-cross>.lisa-panel{min-width:224px;flex:1 1 225px;min-height:245px}
.lisa-root .lisa-work.has-cross>.lisa-popup{position:static;margin:4px;align-self:stretch;box-shadow:none;flex:1.5 1 498px;min-height:265px;max-height:none}
.lisa-root .lisa-work.has-cross .lisa46 {padding:4px 8px}
.lisa-root .lisa-work.has-cross .lisa46 p {margin:0 0 4px}
.lisa-root .lisa-work.has-cross h3 {overflow-wrap:anywhere}
.lisa-root .lisa-popup h3{margin:0 auto 0 0}
.lisa-root .lisa-popup fieldset{padding:8px 12px}
.lisa-root .lisa-popup .xp-row{border:none}
.lisa-root .lisa-popup label{min-width:145px}
.lisa-root .lisa-popup small{display:block;padding:5px 14px}
.lisa-root .lisa-popup button{max-width:220px}
.lisa-root [role=alert],.lisa-root .lisa-warn{color:#912a10;background:#fff3ea;padding:8px 14px}
.lisa-root .lisa-facets{display:grid;overflow:auto;flex:1;gap:4px;padding:6px}
.lisa-root .lisa-cell{display:flex;flex-direction:column;text-align:center;border:1px solid #e1eaf0;border-radius:6px}
.lisa-root .lisa-cell button{max-width:100%;border:none}
.lisa-root .cart-tools{display:flex;gap:3px;padding:3px 7px;border-bottom:1px solid #ccd9e2;flex:none;overflow-x:auto}
.lisa-root .cart-tools button{display:grid;place-items:center;padding:2px;border:1px solid transparent;background:transparent}
.lisa-root .cart-tools img{width:22px;height:22px}
.lisa-root .cart-tools button:nth-child(2){margin-right:8px}
.lisa-root .cart-tools button[aria-pressed=true]{border-color:#52918d;background:#ddf3ef}
.lisa-root .lm-panel{position:relative;container-type:inline-size}
.lisa-root .lm-body{display:flex;flex:1;min-height:0}
.lisa-root .lm-body .lisa-legend{flex-direction:column;flex-wrap:nowrap;overflow:auto;border-right:1px solid #dce5e9;padding:6px;max-width:46%}
.lisa-root .lm-body .lisa-legend button{font-size:11px;padding:2px 3px;justify-content:start;text-align:left;white-space:nowrap}
.lisa-root .lm-body .lisa-legend i{flex-shrink:0}
.lisa-root .lm-status{padding:5px 10px;font-size:11px;color:#415b6b;border-top:1px solid #d6dfe8;background:#f3f7fa;overflow-wrap:anywhere}
.lisa-root .lm-canvas{flex:1;display:flex;min-width:0}
.lisa-root .lm-canvas svg{min-width:0}
.lisa-root .lm-pair{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:5px 10px;border-bottom:1px solid #d6e2e9;font-size:12px}
.lisa-root .lm-pair button,.lisa-root .lm-pair select{font:inherit;padding:3px 6px;max-width:none;white-space:nowrap}
.lisa-root .lm-pair button strong{color:#00756e;font-variant-numeric:tabular-nums}
.lisa-root .lm-pair .actions{margin-left:auto;display:flex;gap:4px}
.lisa-root .lm-pair-map .lm-body{align-items:stretch}
.lisa-root .lm-pair-map .lm-body .lisa-legend{min-width:128px}
.lisa-root .lm-pair-map .lm-body .lisa-legend button{font-size:11px}
.lisa-root .lm-grid{display:flex;flex-direction:column;flex:1;min-width:0;overflow:auto;font-size:12px}
.lisa-root .lm-matrix{flex:1;display:grid;grid-template:1fr auto/auto 1fr;padding:6px}
.lisa-root .lm-grid .lisa-facets{grid-area:1/2;min-height:0;padding:0;gap:0}
.lisa-root .lm-grid .lisa-cell{border:0;border-radius:0;overflow:hidden;position:relative;padding:3px}
.lisa-root .lm-grid .lisa-cell svg{min-height:0;height:100%}
.lisa-root .lm-grid .lisa-cell button{position:absolute;top:3px;right:3px;background:transparent;color:inherit;font-size:11px;opacity:.72;border-radius:3px}
.lisa-root .lm-grid .lisa-cell button:hover,.lisa-root .lm-grid .lisa-cell button:focus-visible{opacity:1;background:#d9efed;color:#144b53}
.lisa-root .lm-grid .lisa-cell button strong{color:#ac460e}
.lisa-root :is(.lm-x,.lm-y){position:relative;text-align:center;font-variant-numeric:tabular-nums}
.lisa-root .lm-x{grid-area:2/2;padding:24px 0 3px}
.lisa-root .lm-y{grid-area:1/1;writing-mode:vertical-rl;transform:rotate(180deg);padding-left:25px}
.lisa-root :is(.lm-x,.lm-y) span{position:absolute;white-space:nowrap}
.lisa-root .lm-x span{max-width:144px;text-overflow:ellipsis;overflow:hidden;top:2px;transform:translateX(-50%)}
.lisa-root .lm-y span{left:1px;transform:translateY(-50%)}
.lisa-root .lm-menu{position:absolute;z-index:10;top:38px;right:7px;padding:6px;display:grid;gap:3px;border:1px solid #b9cad3;border-radius:8px;box-shadow:0 6px 24px #17385729;background:white;max-height:calc(100% - 44px);overflow:auto}
.lisa-root .lm-menu button{text-align:left;font-size:12px}
.lisa-root .lm-menu button[aria-pressed=true]:before{content:"✓ "}
.lisa-root .lm-colors{padding:10px;font-size:12px}
.lisa-root .lm-colors label{display:flex;align-items:center;gap:6px}
.lisa-root .lm-colors input[type=color]{width:38px;height:24px;padding:1px;cursor:pointer}
.lisa-root .lm-colors>div{display:flex;gap:4px}
@container (max-width:395px){
  .lisa-root .lm-body{flex-direction:column-reverse}
  .lisa-root .lm-body .lisa-legend{flex-direction:row;flex-wrap:wrap;max-width:100%;border:0;padding:2px 5px}
  .lisa-root .lm-body .lisa-legend button{min-height:22px}
}
`;

function GeoMap({type,navigation,base,stack,graph,appearance,border,boxValues,geo,keys,selected,onSelect,onPreview,onCancel,result,view,slots,overlay,shape,outlines,contextId,fit=false}: {
  type: string;
  navigation?: LisaMapsNavigation;
  base?:{canvas?:React.RefObject<HTMLDivElement|null>;opacity?:number;layer?:React.ReactNode};
  stack?: LisaMapsStack;
  graph?: LisaMapsGraph;
  appearance?: LisaMapsAppearance;
  border?: LisaMapsBorder | null;
  boxValues?: number[];
  geo: LisaMapsGeo;
  keys: string[];
  selected?: Set<number> | number[];
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  result: LisaMapsResult;
  view: LisaMapValues;
  slots?: number[];
  overlay?: React.ReactNode;
  shape?: string;
  outlines?: boolean;
  contextId?: string;
  fit?: boolean;
}){
  const t=useLisaText();
  const centers=useMemo(()=>{
    const include=slots&&new Set(slots);
    return geo.centers.map((p,i: number)=>p&&(!include||include.has(i))?p:[NaN,NaN]);
  },[geo,slots]);
  const brush=useMapBrush(centers,{onSelect,onPreview,onCancel,shape});
  const active=new Set(selected);
  const palette=new Map<number,{label:string; color:string}>(view.legends[type].map((row: LisaMapsRow)=>[row.i,row]));
  const paint=(i: number)=>{
    const d=geo.paths[i];
    if(!d)return null;
    const {color,label}=palette.get(view[type as keyof typeof titles]![i])!;
    const mark=active.has(i);
    const stroke=mark?lisaOutline(color):appearance?.summary.outlines===false?'none':outlines?'#929ca3':'white';
    const symbol=graph?.symbol(i,active,color,stroke,mark?1:.45);
    return <path key={i} data-slot={i} data-graph-neighbor={symbol?.linked||undefined} data-category={view[type as keyof typeof titles]![i]} data-marked={mark} d={d}
      fillRule="evenodd" fill={symbol?.fill??color} fillOpacity={stack?.opacity??1} opacity={graph?.hidden?0:(symbol?.opacity??(active.size&&!mark ? .43 : 1))*(base?.opacity??1)}
      vectorEffect={navigation?'non-scaling-stroke':undefined} stroke={symbol?.stroke??stroke} strokeWidth={symbol?.width??(mark?1:.45)}>
      <title>{keys[i]} · {t(label)} · {boxValues&&format(boxValues[i])+' · '}{format(result.local[i])} · p = {format(result.p[i])}</title>
    </path>;
  };
  return <svg {...brush.bind} viewBox={fit?geo.bounds.join(' '):'0 0 584 370'} {...navigation?.bind(brush.bind)} aria-label={titles[type as keyof typeof titles]}>
    {base?.layer}
    {stack?.below.map((v: LisaMapsBelowItem)=>v.artwork)}
    {contextId&&<use href={'#'+contextId} fill="#c9c9c9" fillRule="evenodd" pointerEvents="none"/>}
    {stack?.visible!==false&&(slots?slots.map(paint):geo.paths.map((_: unknown,i: number)=>paint(i)))}
    {!graph?.hidden&&stack?.visible!==false&&border?.artwork}
    {stack?.above.map((v: LisaMapsAboveItem)=>v.artwork)}
    {graph?.artwork}
    {overlay}
    {navigation&&navigation.mode!=='select'?navigation.overlay:brush.overlay}
  </svg>;
}

// A normal univariate map has one legend and one export target. Split
// panels and cross-statistic comparisons retain their own legends.
function ClusterGrid({split,setPage,...props}: { split: LisaMapsSplit; setPage: (index: number) => void; display?: LisaMapsDisplay | null; geo: LisaMapsGeo; keys: string[]; selected: number[]; onSelect: SelectSlots; result: LisaMapsResult; view: LisaMapValues; [attribute: string]: unknown }){
  const id=React.useId();
  const backdrop=useMemo(()=>props.geo.paths.join(' '),[props.geo]);
  const active=new Set(props.selected);
  const t=usePlotText();
  const {sheet}=split;
  const [x,y]=split.recipe.horizontalField?split.axes:[null,split.axes[0]];
  const digits=split.recipe.axisDigits??3;
  const ticks=(a: ClusterAxis,n: number,reverse: boolean)=>(a?.labels??a?.ticks??a?.breaks)?.map((value: number|string,i: number)=>{
    const position=(100*(i+(a.labels ? .5 : 1))/n)+'%';
    return <span key={i} data-axis-break={value} title={String(value)}
      style={reverse?{top:position}:{left:position}}>{a.labels?t(String(value)):(value as number).toFixed(digits)}</span>;
  });
  const label=(a: ClusterAxis)=>a&&a.method!=='none'&&<>{a.method.startsWith('custom:')?a.method.slice(7):t(lisaMethods[a.method as keyof typeof lisaMethods])} · <b>{periodLabel(props.display?.time,a.field)}</b></>;
  return <div className="lm-grid">
    <svg aria-hidden="true" style={{position:'absolute',width:0,height:0,minHeight:0}}>
      <defs><path id={id} d={backdrop}/></defs>
    </svg>
    {sheet&&<div className="xp-row" data-lisa-sheet={sheet.index}>
      <button data-sheet-prev="" disabled={sheet.index===0} onClick={()=>setPage(sheet.index-1)}>{t('Previous page')}</button>
      <select data-sheet-picker="" aria-label={t('Page')} value={sheet.index} onChange={e=>setPage(+e.target.value)}>
        {Array.from({length:sheet.pages},(_,i)=><option key={i} value={i}>{i+1} / {sheet.pages}</option>)}
      </select>
      <button data-sheet-next="" disabled={sheet.index+1>=sheet.pages} onClick={()=>setPage(sheet.index+1)}>{t('Next page')}</button>
    </div>}
    <div className="lm-matrix" style={{minWidth:split.cols*145+(y?80:0),minHeight:split.rows*48+(x?54:0)}}>
      {y&&<div className="lm-y">{label(y)}{ticks(y,split.rows,true)}</div>}
      <div className="lisa-facets" style={{gridTemplateColumns:'repeat('+split.cols+',minmax(0,1fr))',
        gridTemplateRows:'repeat('+split.rows+',minmax(0,1fr))'}}>
        {split.groups.map(({label,slots,cell}: { label: string; slots: number[]; cell?: number },index: number)=>{
          const i=cell??index;
          const n=slots.filter(slot=>active.has(slot)).length;
          return <div className="lisa-cell" key={i}>
            <button data-lisa-bin={i} data-selected={n} title={label+' ('+slots.length+')'}
              onClick={e=>props.onSelect(slots,mode(e))}>
              {n>0?<strong>{n} / {slots.length}</strong>:slots.length}
            </button>
            <GeoMap {...props} type="cluster" slots={slots} contextId={id} outlines/>
          </div>;
        })}
      </div>
      {x&&<div className="lm-x">{ticks(x,split.cols,false)}{label(x)}</div>}
    </div>
  </div>;
}

function MoranPanel({type,display,...props}: {
  type: string;
  split?: LisaMapsSplit | null;
  display: LisaMapsDisplay;
  geo: LisaMapsGeo; keys: string[]; selected: number[]; onSelect: SelectSlots; result: LisaMapsResult; view: LisaMapValues; [prop: string]: unknown;
}){
  const t=useLisaText();
  const {view,selected,onSelect,result,keys}=props;
  const {id,status,colors,changeColors,epoch,warn}=display;
  const [hover,inspect]=useState<number | null>(null);
  const [draft,edit]=useState<string[] | null>(null);
  const tools=React.useRef<HTMLDivElement>(null);
  const [camera,setCamera]=useState([.5,.5,1]);
  const [redraw,refresh]=useState(0);
  const [preview,setPreview]=useState<LegacyRecord | null>(null);
  const stack=useLisaLayers(props,display,camera[2]);
  const appearance=display.appearance;
  const border=useLisaPerimeter(props.geo,appearance,camera[2],!props.split);
  const graph=useLisaGraph(display,props.geo,selected,hover,props.split,camera[2]);
  const base=useLisaBase(props.geo,camera,epoch,display.run,props.split,redraw);
  const nav=useSvgNavigation(camera,setCamera,type,()=>{
    const marked=new Set(selected);
    onSelect(keys.flatMap((_: unknown,i: number)=>marked.has(i)?[]:[i]),'replace');
  },()=>refresh(v=>v+1),584,370,'Map tools',true,{basemap:base.button,layers:stack.buttons});
  const [page,setPage]=useState(0);
  const sheet=useMemo(()=>lisaSheet(props.split,page),[props.split,page]);
  const panel={...props,sheet,status,time:display.time,weightsLabel:display.weightsLabel,scopeRows:display.scopeRows,components:display.components,
    ...(!props.split&&{camera,setCamera,base,stack,graph,appearance,border})};
  const title=t(titles[type as keyof typeof titles]);
  const legend=view.legends[type];
  const tally=new Map();
  for(const i of selected)tally.set(view[type as keyof typeof titles]![i],(tally.get(view[type as keyof typeof titles]![i])||0)+1);
  React.useLayoutEffect(()=>registerLisaMap(id,type,panel));
  useEffect(()=>{
    if(!draft)return;
    const dismiss=()=>edit(null);
    const outside=(e: PointerEvent)=>{if(!tools.current?.contains(e.target as Node))dismiss()};
    const escape=(e: KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();dismiss()}};
    window.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',escape,true);
    return ()=>{
      window.removeEventListener('pointerdown',outside);
      window.removeEventListener('keydown',escape,true);
    };
  },[draft]);
  function save(action: string){
    warn('');
    if(action==='save'&&!props.split){
      try{setPreview(captureLayout(panel,type,t))}
      catch(e){warn(t(errorMessage(e)))}
      return;
    }
    exportLisaMap(panel,type,action,epoch).catch(e=>warn(e.message));
  }
  React.useImperativeHandle(display.controls,()=>({save,colors:()=>edit(colors[type as keyof typeof colors].slice())}));
  const info=hover!=null?legend.find((row: LisaMapsLegendItem)=>row.i===view[type as keyof typeof titles]![hover]):null;
  return <div className="lisa-panel lm-panel" data-lisa-map={type}>
    <div ref={tools}>
        {draft&&<div className="lm-menu lm-colors" role="dialog" aria-label={titles[type as keyof typeof titles]+' colors'}>
          <b>{title} · {t('Color')}</b>
          {legend.filter((row: LisaMapsLegendItem)=>row.i>=0).map(({i,label,paletteIndex=i}: { i: number; label: string; paletteIndex?: number })=>
            <label key={i}><input aria-label={label} type="color" value={draft[paletteIndex]}
              onChange={e=>edit(draft.map((c: string,j: number)=>j===paletteIndex?e.target.value:c))}/>{t(label)}</label>)}
          <div><button onClick={()=>edit(lisaStyle(result.kind)[type==='cluster'?'clusterColors':'significanceColors'].slice())}>{t('Reset')}</button>
            <button onClick={()=>edit(null)}>{t('Cancel')}</button>
            <button className="lisa-main" onClick={()=>{changeColors({...colors,[type]:draft});edit(null)}}>{t('OK')}</button></div>
        </div>}
    </div>
    {preview&&<LisaLayoutPreview scene={preview as LisaLayoutPreviewScene} close={()=>setPreview(null)} {...{epoch,type}}/>}
    {!props.split&&nav.toolbar}
    {base.prompt}{base.connection}
    <div className="lm-body" data-overlays-ready={stack.ready}>
      <div className="lisa-legend">{legend.map(({i,label,color,n}: { i: number; label: string; color: string; n: number })=>
        <button key={i} {...{['data-lisa-'+type]:i}} data-n={n} data-selected={tally.get(i)||0}
          onClick={e=>onSelect(matching(view[type as keyof typeof titles]!,i),mode(e))}>
          <i style={{background:color}}/>{t(label)} ({n}){!!tally.get(i)&&<strong>{tally.get(i)}</strong>}
        </button>)}</div>
      <div ref={base.canvas} className="lm-canvas" style={{backgroundColor:!props.split?appearance.summary.background??undefined:undefined}} onPointerLeave={()=>inspect(null)}
        onPointerMove={e=>inspect((e.target as HTMLElement).dataset.slot==null?null:Number((e.target as HTMLElement).dataset.slot))}>
        {props.split?<ClusterGrid {...props} display={display} split={sheet!} setPage={setPage}/>:
          <GeoMap key={redraw} {...props} type={type} navigation={nav} appearance={appearance} border={border} graph={graph} stack={stack} base={base} outlines/>}
      </div>
    </div>
    {status&&info&&<div className="lm-status" role="status">
      {keys[hover!]+' · '+t(info.label)+(['gearyMulti','gearyLocal'].includes(result.kind)?' · C = ':result.save?.[0]==='JC'?' · JC = ':result.kind==='getis'?' · Gi = ':result.kind==='getisStar'?' · Gi* = ':' · I = ')+format(result.local[hover!])+' · p = '+format(result.p[hover!])}
    </div>}
  </div>;
}

export function PairMap({type,panel}: { type: string; panel: Omit<React.ComponentProps<typeof GeoMap>, "type"> & {selected: number[]; onSelect: SelectSlots} }){
  const t=useLisaText();
  const {view,selected,onSelect}=panel;
  const tally: Record<string, number>={};
  for(const slot of selected)tally[view[type as keyof typeof titles]![slot]]=(tally[view[type as keyof typeof titles]![slot]]||0)+1;
  return <div className="lisa-panel lm-panel lm-pair-map" data-lisa-map={type}>
    <div className="lm-body">
      <div className="lisa-legend">{view.legends[type].map(({i,label,color,n}: { i: number; label: string; color: string; n: number })=>
        <button key={i} {...{['data-lisa-'+type]:i}} data-n={n} data-selected={tally[i]||0}
          onClick={e=>onSelect(matching(view[type as keyof typeof titles]!,i),mode(e))}>
          <i style={{background:color}}/>{t(label)} ({n}){tally[i]>0&&<strong>{tally[i]}</strong>}
        </button>)}</div>
      <div className="lm-canvas"><GeoMap {...panel} type={type} fit/></div>
    </div>
  </div>;
}

function pairSettings(right: LisaMapsRight,type: string){
  const {kind,fields,standard=true,medianAxes='legacy'}=right;
  if(kind==='localBi')return {compareKind:'reverse',compareMap:type};
  return {compareKind:kind,compareField:fields[0],compareMap:type,...(fields[1]?{compareSecond:fields[1]}:{}),
    ...(kind==='medianLocal'?{medianAxes}:{}),...(['getis','getisStar'].includes(kind)?{compareStandard:standard}:{})};
}

export function Panel({type,split,caption,...props}: {
  type: string;
  split?: LisaMapsSplit | null;
  caption?: string;
  display?: LisaMapsDisplay | null;
  geo: LisaMapsGeo; keys: string[]; selected: number[]; onSelect: SelectSlots; result: LisaMapsResult; view: LisaMapValues; [prop: string]: unknown;
}){
  const t=useLisaText();
  if(props.display)return <MoranPanel {...props} type={type} display={props.display} split={split}/>;
  const {view,selected,onSelect}=props;
  const tally: Record<string, number>={};
  for(const i of selected)tally[view[type as keyof typeof titles]![i]]=(tally[view[type as keyof typeof titles]![i]]||0)+1;
  return <div className="lisa-panel" data-lisa-map={type}>
    <h3>{caption||titles[type as keyof typeof titles]}{split&&' · '+split.title}</h3>
    {split?<div className="lisa-facets" style={{gridTemplateColumns:'repeat('+split.cols+', minmax(152px,1fr))'}}>
      {split.groups.map(({label,slots}: { label: string; slots: number[] },i: number)=><div className="lisa-cell" key={i}>
        <button data-lisa-bin={i} onClick={e=>onSelect(slots,mode(e))}>{t(label)} ({slots.length})</button>
        <GeoMap {...props} type={type} slots={slots}/>
      </div>)}
    </div>:<GeoMap {...props} type={type}/>}
    <div className="lisa-legend">{view.legends[type].map(({i,label,color,n,exact}: { i: number; label: string; color: string; n: number; exact?:boolean })=>
      <button key={i} title={String(exact)} {...{['data-lisa-'+type]:i}} data-n={n} data-selected={tally[i]||0}
        onClick={e=>onSelect(matching(view[type as keyof typeof titles]!,i),mode(e))}>
        <i style={{background:color}}/>{t(label)} ({n}){tally[i]>0&&<strong>{tally[i]}</strong>}
      </button>)}</div>
  </div>;
}

export function Scatter({result,keys,onSelect,onPreview,onCancel,selected,probe}: {
  result: LisaMapsResult;
  keys: string[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  selected: number[];
  probe: boolean;
}){
  const t=usePlotText();
  const options=useMemo(()=>{
    const names=result.kind==='localBi'?[result.fields[0],t('Spatial lag')+' ('+result.fields[1]+')']:
      [t('Standardized value'),t('Spatial lag')];
    const columns={[names[0]]:result.z,[names[1]]:result.lag};
    return {kind:'SCATTER',t,columns,names,origin:!result.center,fixed:true,standard:true,axisDigits:1,
      shape:'rectangle',curve:[],point:'#327bab',contextMenu:true};
  },[result,t]);
  function overlay(ctx: CanvasRenderingContext2D,{x,y,w,h,dx,dy}: { x: number; y: number; w: number; h: number; dx: number[]; dy: number[] }){
    if(!result.center)return;
    const [z,lag]=result.center.reference;
    const a=x+w*(z-dx[0])/(dx[1]-dx[0]),b=y+h*(dy[1]-lag)/(dy[1]-dy[0]);
    ctx.save();ctx.setLineDash([5,3]);ctx.strokeStyle='#5b7392';
    ctx.beginPath();ctx.moveTo(x,b);ctx.lineTo(x+w,b);ctx.moveTo(a,y);ctx.lineTo(a,y+h);ctx.stroke();ctx.restore();
  }
  return <div className="lisa-panel">
    <h3>{t(result.center?'Median Scatter Plot':'Moran Scatter Plot')}</h3>
    <Plot data={{keys,columns:options.columns}} {...{options,probe,overlay,onSelect,onPreview,onCancel,selected}}/>
    <div className="lisa-legend">
      {result.labels.slice(1).map((label: string,i: number)=>{
        const slots=matching(result.quadrant,i+1);
        return <button key={label} data-lisa-quadrant={i+1} onClick={e=>onSelect(slots,mode(e))}>
          <i style={{background:result.colors[i+1]}}/>{t(label)} ({slots.length})
        </button>;
      })}
    </div>
  </div>;
}

export function ConditionalVariables({variables:{columns,text,time},field,recipe,apply,close,allowInline=false,inline=false,busy,error}: {
  variables: LisaMapsVariables;
  field: string;
  recipe?: LisaMapsRecipe;
  apply: (value: LisaMapsRecipe) => void;
  close: () => void;
  allowInline?: boolean;
  inline?: boolean;
  busy?: boolean;
  error?: string;
}){
  const t=usePlotText();
  const [x,setX]=useState<ClusterVariable>({field:recipe?.horizontalField??(recipe?.verticalField?'':field),method:recipe?.hm??'geoquantile',k:recipe?.hk??3});
  const [y,setY]=useState<ClusterVariable>({field:recipe?.verticalField??'',method:recipe?.vm??'geoquantile',k:recipe?.vk??3});
  const [separate,detach]=useState(!inline);
  return <fieldset className="lisa-popup" data-lisa-variables="" role="dialog" aria-label={t('Conditional LISA Map Variables')}
      disabled={busy} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
    <h3>{t('Conditional LISA Map Variables')}</h3>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:12}}>
      <Axis axis="Horizontal" value={x} update={setX} {...{columns,text,time}}/>
      <Axis axis="Vertical" value={y} update={setY} {...{columns,text,time}}/>
    </div>
    {error&&<div role="alert">{t(error)}</div>}
    <div className="xp-row">
      {allowInline&&<label><input data-conditional-window="" type="checkbox" checked={separate}
        onChange={e=>detach(e.target.checked)}/>{t('Open in a new window')}</label>}
      <button className="lisa-main" disabled={!x.field&&!y.field} id="lisa26-split" onClick={()=>apply({
        ...(x.field?{horizontalField:x.field,hm:x.method,hk:x.k}:{}),...(y.field?{verticalField:y.field,vm:y.method,vk:y.k}:{}),
        ...(x.field&&recipe?.syncX!=null?{syncX:recipe.syncX}:{}),...(y.field&&recipe?.syncY!=null?{syncY:recipe.syncY}:{}),
        ...(recipe?.axisDigits!=null?{axisDigits:recipe.axisDigits}:{}),...(separate?{conditionalWindow:true}:{})
      })}>{t('OK')}</button>
      <button id="lisa26-done" onClick={close}>{t('Cancel')}</button>
    </div>
  </fieldset>;
}

function Axis({axis,value,update,columns,text,time}: {
  axis: string;
  value: LisaMapsValue;
  update: (value: LisaMapsValue) => void;
  columns: string[];
  text: string[];
  time: LisaMapsTime;
}){
  const group=groupOf(time,value.field);
  const list=periodColumns(columns,time,time?.index);
  const t=usePlotText();
  const set=(v: LegacyRecord)=>update({...value,...v});
  return <div style={{display:'grid',gap:6,alignContent:'start'}}>
    <label style={{display:'grid',gap:4}}>{t(axis+' Cells')}<select size={10} style={{height:'auto',width:'100%',maxWidth:'none'}} id={'lisa26-'+axis} value={value.field} onChange={e=>set({field:e.target.value,...(text.includes(e.target.value)?{method:'unique'}:text.includes(value.field)?{method:'geoquantile'}:{})})}>
      <option value="">{t('None')}</option>
      {list.map(([field])=>{
        const g=groupOf(time,field);
        return <option key={field} value={g&&g===group?value.field:field}>{g?g.name+' ('+time.labels[0]+'–'+time.labels.at(-1)+')':field}</option>;
      })}
    </select></label>
    {group&&<label>{t('Time')} <select data-axis-time={axis} value={value.field} onChange={e=>set({field:e.target.value})}>
      {group.fields.map((f: string,i: number)=><option key={i} value={f} disabled={!f}>
        {f?time.labels[i]:time.labels[i]+' · '+t('<placeholder>')}
      </option>)}
    </select></label>}
    {value.field&&<>
      {lisaBinsByMethod(value.method)&&<label>{t('Bin Breaks')} <select id={'lisa26-'+axis+'-k'} value={value.k} onChange={e=>set({k:Number(e.target.value)})}>
        {lisaBins.map(n=><option key={n}>{n}</option>)}
      </select></label>}
      <select disabled={text.includes(value.field)} id={'lisa26-'+axis+'-method'} aria-label={axis+' classification'} value={value.method} onChange={e=>set({method:e.target.value})}>
        {value.method.startsWith('custom:')&&<option value={value.method}>{value.method.slice(7)}</option>}
        {Object.entries<string>(lisaMethods).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select>
    </>}
  </div>;
}

export function LisaMaps(props: LisaMapsProps){
  const [plot,openPlot]=useState<LisaMapsPlot | null>(()=>scatterOnly(props.view) as LisaMapsPlot|null);
  if(plot)return <MoranScatterPlot {...props as React.ComponentProps<typeof MoranScatterPlot>} view={plot} kind={plot.kind}
    record={(...[fields,options,summary])=>fields?props.record?.(fields,{...options,resultKind:plot.kind},summary):props.record?.(null,null)}/>;
  return <LisaStudy {...props as React.ComponentProps<typeof LisaStudy>} openPlot={openPlot}/>;
}

export function LisaPeriodNotice({issue,time}: { issue: LisaMapsIssue | null; time: LisaMapsTime }){
  const t=usePlotText();
  if(!issue||!time)return null;
  const {missingPeriods,conflicts}=issue;
  return <div className="lisa-warn" data-lisa-period-notice="" role="status">
    {missingPeriods.length>0&&<span>{t('No variable for this period')} · {missingPeriods.map((g: LisaMapsMissingPeriodItem)=>
      (g.axis??g.name)+' ('+time.labels[g.period]+') → '+periodLabel(time,g.field)).join(', ')}</span>}
    {conflicts.length>0&&<span>{t('A fixed axis already shows this period')} · {conflicts.map((f: string)=>periodLabel(time,f)).join(', ')}</span>}
  </div>;
}

export function FieldTimeOptions({time,fields,flags,update}: {
  time: LisaMapsTime;
  fields: string[];
  flags: boolean[];
  update: (flags: boolean[]) => void;
}){
  const t=usePlotText();
  return fields.map((name,i)=>groupOf(time,name)&&<label key={name}>
    <input type="checkbox" data-lisa-sync-field={i} checked={flags[i]}
      onChange={e=>update(flags.map((v,j)=>j===i?e.target.checked:v))}/>
    {t('Synchronize with Time Player')} · {periodLabel(time,name)}</label>);
}

function LisaStudy({openPlot,kind,data,profiles,time,owner,epoch,view:restored,initialResult,record,activeWeights,weightNames=[],selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}: {
  openPlot: (value: LisaMapsPlot) => void;
  kind: string;
  data: LisaMapsData;
  profiles:import('./Theme.tsx').MapTheme['profiles'];
  time: LisaMapsTime;
  owner: number;
  epoch: number|string;
  view: LisaMapsView;
  initialResult: LisaMapsInitialResult;
  record: RecordView;
  activeWeights: string;
  weightNames?: string[];
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  run: RunModel;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const t=usePlotText();
  const geary=kind==='gearyLocal'||kind==='gearyMulti';
  const uni=kind==='lisa26',getis=kind==='getis'||kind==='getisStar',median=kind==='medianLocal';
  const timed=timedLisaKinds.includes(kind),lists=getis||kind==='localBi'||kind==='ebLocal'||kind==='gearyLocal';
  const classic=localMoranKinds.includes(kind)||geary||getis||kind==='localBi';
  const join=joinKinds.includes(kind),quantile=quantileKinds.includes(kind);
  const portable=localMaps.includes(kind);
  const host=React.useContext(MapHost) as LisaMapsHost,hiddenMaps=host?.closed;
  const running=React.useRef(false);
  const [initial]=useState(()=>portable?restored:null);
  const saved=initial?.options;
  const [writeIndicators,setWriteIndicators]=useState(!saved);
  const [options,setOptions]=useState<LisaMapsOptions>(()=>({
    quantiles:saved?.quantiles??[{k:5,at:1,field:'QT'}],noColocation:saved?.noColocation??false,upperTail:saved?.upperTail??false
  }));
  const multi=kind==='gearyMulti',advanced=kind==='localBi'||multi;
  const [knn,configure]=useState<LisaMapsKnn>(()=>saved?.weights==='@knn'?
    {k:saved.neighborCount,metric:saved.metric,epsg:saved.epsg}:geographic(data));
  const [fields,choose]=useState(()=>initial?initial.fields:advanced?initialMatchFields(data,time,kind):uni?['p_PHA10' in data.columns?'p_PHA10':data.x]:join?initialJoinFields(data,time,kind):initialLocalFields(data,time,kind));
  const [name,pick]=useState(saved?saved.weights:activeWeights||(advanced?'@knn':''));
  const [draftStandard,stageStandard]=useState(true);
  const [standard,normalize]=useState(saved?.rowStandardized??true),[separate,axes]=useState(saved?.separateMedians??false);
  const repeats=[99,199,499,999,9999,99999];
  const [count,setCount]=useState(saved&&!repeats.includes(saved.permutations)?'other':String(saved?.permutations??999));
  const [custom,setCustom]=useState(String(saved?.permutations??9999));
  const {seed,setSeed,ranges,setRanges,fixed,fix}=useSeed();
  const [result,accept]=useState<LisaMapsResult | null>(()=>quantile&&initialResult?{...initialResult,quantiles:options.quantiles}:getis&&initialResult?{...initialResult,standard}:initialResult??null);
  const [other,compare]=useState<LisaMapsOther | null>(()=>initialResult?.paired?{...initialResult.paired,standard:saved?.compareStandard,medianAxes:saved?.medianAxes}:null);
  const [pairType,setPairType]=useState(saved?.compareMap??'cluster');
  const [pairAxes,setPairAxes]=useState(saved?.medianAxes??'legacy');
  const [pairStandard,setPairStandard]=useState(saved?.compareStandard??true);
  const [comparison,chooseOther]=useState(uni?'gearyLocal':'lisa26');
  const [sensitivity,showSensitivity]=useState(false);
  const [box,inspectBox]=useState<React.ComponentProps<typeof LisaBoxPlot>['box'] | null>(null);
  const [groups,setGroups]=useState<LisaMapsGroups | null>(null);
  const [reference,referenceField]=useState('');
  const [secondRef,setSecondRef]=useState('');
  const [rankFields,prepareRanks]=useState<LisaMapsValuesToSaveItem[] | null>(null);
  const [cross,inspectQuantiles]=useState(false);
  const [binary,displayBinary]=useState(false),[focalOnly,limitRows]=useState(false);

  const [busy,wait]=useState(false),[error,warn]=useState(''),[popup,open]=useState('');
  const [visible,toggle]=useState({cluster:saved?.cluster??!join,significance:saved?.significance??!classic,scatter:saved?.scatter??false});
  const [chooseOutputs,promptOutputs]=useState(classic&&!saved);
  const [draftOutputs,stageOutputs]=useState<typeof visible | null>(null);
  const [method,adjust]=useState(saved?.correction??'alpha');
  const [save,rename]=useState<React.ComponentProps<typeof LisaSaveFields>['save']>([]);
  const columns=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const variables=useMemo(()=>{
    const text=Object.keys(data.textConditions??{});
    return {columns:[...columns,...text],text,time};
  },[columns,data.textConditions,time]);
  const validation=useMemo(()=>validateLisaFields(save,variables.columns),[save,variables]);
  const [split,condition]=useState<LisaMapsSplit|null>(initialResult?.partition??null);
  const detached=split?.recipe.conditionalWindow;
  // Large saved analyses wait for an explicit OK. Keep their axes until that run.
  const pendingAxes=React.useRef<LisaMapsConfig|null|undefined>(initialResult?null:saved);
  const geo=useMemo(()=>layout(data.geometry,true),[data.geometry]);
  const cutoff=result?.inference[method]!;
  const otherView=useMemo(()=>{
    if(!other)return null;
    const v=screen(other,other.inference[method]);
    const palette=lisaStyle(other.kind);
    for(const t of ['cluster','significance'])for(const row of v.legends[t as keyof typeof v.legends]){
      if(row.i>=0)row.color=palette[t==='cluster'?'clusterColors':'significanceColors'][row.paletteIndex??row.i];
    }
    return v;
  },[other,method]);
  const rawView=useMemo(()=>result&&screen(result,cutoff),[result,cutoff]);
  const joinSetup=join&&!quantile&&!result;
  const warning=useMemo(()=>joinWarning(kind,fields,data.columns),[kind,fields,data.columns]);
  const conflict: LisaMapsConflict | false | undefined=quantile&&!result&&writeIndicators&&options.quantiles.find((q: LisaMapsQuantileItem)=>
    variables.columns.some(f=>f.toLowerCase()===q.field?.trim().toLowerCase()));
  const ready=!warning&&!conflict&&(!classic||new Set(fields).size===fields.length&&validMoranTime(kind,fields,time))&&(join?joinFieldsReady(kind,fields,options):kind==='gearyMulti'?fields.length>=2:fields.length===(['diffLocal','ebLocal','localBi'].includes(kind)?2:1))&&fields.every((field: string)=>field in data.columns)&&
    (name===''||name==='@rook'||name==='@knn'||weightNames.includes(name));
  const [shape,setShape]=useState(saved?.shape??'rectangle');
  const [status,setStatus]=useState(saved?.status??true);
  const [colors,changeColors]=useState(()=>({
    cluster:saved?.clusterColors??lisaStyle(kind).clusterColors,
    significance:saved?.significanceColors??lisaStyle(kind).significanceColors
  }));
  const [editing,editSettings]=useState(false);
  const {menu,setMenu,dismiss,toggleMenu,openMapMenu,trigger}=useLisaMenu(!result||busy||!!popup,'lisa26-options',undefined,t);
  const controls=React.useRef<LisaMapsControls>(null);
  const connectivity=useLisaConnectivity();
  const appearance=useLisaAppearance(shape,setShape,status,setStatus);
  const [sync,follow]=useState(saved?.sync??true);
  const [syncSecond,followSecond]=useState(saved?.syncSecond??true);
  const [syncFields,setSyncFields]=useState(()=>saved?.syncFields??fields.map(()=>true));
  const multiTime=multi&&result&&!other&&result.fields.some((f: string)=>groupOf(time,f));
  function updateSyncFields(flags: boolean[]){
    pendingTime.current=flags.some((v: boolean,i)=>v&&!syncFields[i]);
    setSyncFields(flags);
  }
  const timeTarget=result&&!other&&time?lisaPeriods(time,kind,result.fields,{sync,syncSecond,syncFields,...split?.recipe}):null;
  const periodIssue=timeTarget&&(timeTarget.missingPeriods.length||timeTarget.conflicts.length)?{
    missingPeriods:timeTarget.missingPeriods.map(g=>{
      const field='axis' in g?split!.recipe[g.axis==='X'?'horizontalField':'verticalField']:result!.fields[g.slot];
      return {...g,field:field??'',name:groupOf(time,field)?.name};
    }),conflicts:timeTarget.conflicts
  }:null;
  const period=React.useRef(time?.index);
  const pendingTime=React.useRef(false);
  useEffect(()=>{
    if(period.current!==time?.index){
      period.current=time?.index;
      pendingTime.current=!!result;
    }
    if(!pendingTime.current||!time||busy||editing||popup||running.current)return;
    pendingTime.current=false;
    if(!timeTarget||!result)return;
    const recipe=split?.recipe;
    const move=timeTarget.fields.some((f: string,i: number)=>f!==result.fields[i]);
    const regroup=timeTarget.horizontalField!==recipe?.horizontalField||timeTarget.verticalField!==recipe?.verticalField;
    if(!move&&!regroup)return;
    const index=time.index;
    execute(async()=>{
      const nextSplit=regroup?await lisaPartition({...recipe,horizontalField:timeTarget.horizontalField,
        verticalField:timeTarget.verticalField},run,profiles,columns):split;
      const next=move?await request('lisa',{kind,fields:timeTarget.fields,seed:result.seed,ranges:result.ranges,
        ...(getis?{standard}:{}),
        permutations:result.permutations,alpha:result.inference.alpha}):result;
      if(index!==period.current)return;
      if(move&&next){
        choose(next.fields);accept(getis?{...next,standard}:next);
        inspectBox(null);setGroups(null);showSensitivity(false);
      }
      condition(nextSplit);
    });
  },[time?.index,sync,syncSecond,syncFields,busy,editing,popup,result,split]);
  const graphSpec=name==='@knn'?{name:'',params:{knn}}:{name,params:{}};
  const display={time,periodIssue,controls,run,appearance,connectivity,graphSpec,id:epoch+'/'+owner,epoch,status,setStatus,colors,changeColors,warn,
    scopeRows,components,
    weightsLabel:name==='@knn'?knn.k+'-NN · '+t(knn.metric==='euclidean'?'Euclidean':knn.metric==='km'?'Arc Distance (km)':'Arc Distance (mi)'):undefined};
  const view=useMemo(()=>{
    if(!rawView||!portable)return rawView;
    const legends:Record<string,LisaMapsRow[]>={};
    for(const type of ['cluster','significance']){
      legends[type as keyof typeof legends]=rawView.legends[type as keyof typeof rawView.legends].map((row: LisaMapsRow)=>row.i<0?row:{...row,color:colors[type as keyof typeof colors][row.paletteIndex??row.i]});
    }
    return {...rawView,legends};
  },[rawView,colors,portable]);
  const paired=useMemo(()=>otherView&&view?pairedCounts(view,otherView,pairType):null,[other,view,otherView,pairType]);
  React.useLayoutEffect(()=>{
    if(!portable||!result||!view)return;
    record?.(result.fields,{
      ...(multiTime?{syncFields}:{}),
      ...(timed&&groupOf(time,result.fields[0])?{sync}:{}),
      ...(kind==='localBi'&&groupOf(time,result.fields[1])?{syncSecond}:{}),weights:name,permutations:result.permutations,seed:result.seed,ranges:result.ranges,
      ...(median?{separateMedians:separate}:{}),
      ...(getis?{rowStandardized:result.standard}:{}),
      ...(join?{upperTail:result.upperTail}:{}),
      ...(quantile?{quantiles:result.quantiles,noColocation:result.noColocation}:{}),
      ...(name==='@knn'?{neighborCount:knn.k,metric:knn.metric,epsg:knn.epsg}:{}),
      threshold:result.inference.alpha,correction:method,shape,status,...visible,...split?.recipe,...(other?pairSettings(other,pairType):{}),
      clusterColors:colors.cluster,significanceColors:colors.significance
    },{...periodIssue,members:{keys:data.keys,columns:outputs(result,view).map((c: LisaMapsOutputItem)=>c.values),
        ...(join?{focal:joinGroups(result,data.columns).binary}:{})},...(join?{sites:result.sites,joinPopulation:result.joinPopulation,targetCount:result.targetCount,...(time?{inputLabels:result.fields.map((f: string)=>periodLabel(time,f))}:{})}:{}),...(median?{center:result.center}:{}),cutoff,permutationFloor:view.floor,significant:view.cores.length,tested:result.inference.tested,neighborless:view.neighborless,counts:view.counts,cuts:view.cuts,
       legends:view.legends,...(paired?{comparison:paired.summary}:{}),...(split?{conditional:cellSummary(split,view)}:{})});
  },[portable,result,name,knn,method,shape,status,visible,view,colors,split,paired,other,pairType,sync,syncSecond,syncFields,time]);
  useEffect(()=>{
    if(!saved)return;
    fix(true);setSeed(String(saved.seed));setRanges(String(saved.ranges));
    if(initialResult)return;
    if(!autoRestore(initial,data)||!ready){
      warn('Review the variable, weights and permutation count before running this saved analysis.');
      return;
    }
    calculate(saved);
  },[]);
  useEffect(()=>{
    if(!onStatistics)return;
    if(!result||!view){onStatistics(null);return}
    const {fields,seed,permutations,ranges,center,inference}=result;
    onStatistics({kind,name,fields,seed,permutations,ranges,center,inference,cutoff,counts:view.counts,cuts:view.cuts,
      sites:result.sites,breaks:result.breaks,
      bins:split?.groups.map((g: LisaMapsGroupItem)=>g.slots.length)});
  },[result,view,split,onStatistics]);
  function show(s: string){
    setMenu(null);
    if(result&&(s==='Randomization'||popup==='Randomization'&&!s&&!busy)){
      setCount(repeats.includes(result.permutations)?String(result.permutations):'other');
      if(!repeats.includes(result.permutations))setCustom(String(result.permutations));
    }
    if(s==='Compare Cluster Maps'){
      referenceField(other?.fields[0]||fields[0]);
      setSecondRef(other?.fields[1]||'');
      setPairAxes(other?.medianAxes??(separate?'separate':'legacy'));
      setPairStandard(other?.standard??standard);
      chooseOther(other?.kind||(kind==='localBi'?'localBi':uni?'gearyLocal':'lisa26'));
    }
    open(s);warn('');
  }
  function reset(keepAxes=false){
    editSettings(false);
    if(portable&&result)record?.(null,null);
    if(keepAxes&&result)pendingAxes.current={threshold:result.inference.alpha,correction:method,
      ...split?.recipe,...(other?pairSettings(other,pairType):{})};
    inspectBox(null);showSensitivity(false);setGroups(null);accept(null);compare(null);
    if(!keepAxes){condition(null);pendingAxes.current=null}
    show('');
  }
  function change(v: string[]){
    reset();
    if(multi)setSyncFields(v.map((name)=>syncFields[fields.indexOf(name)]??true));
    choose(v);
  }
  function askOutputs(){
    stageOutputs({...visible});stageStandard(standard);
    show('What windows to open?');
  }
  function check(key: string,label: string){
    if(popup==='What windows to open?')return <label>
      <input type="checkbox" id={'lisa26-show-'+key} checked={draftOutputs![key as keyof typeof visible]}
        onChange={e=>stageOutputs({...draftOutputs!,[key]:e.target.checked})}/>{t(label)}</label>;
    return <label><input type="checkbox" checked={visible[key as keyof typeof visible]} id={'lisa26-show-'+key}
      disabled={visible[key as keyof typeof visible]&&Object.values(visible).filter(Boolean).length===1}
      onChange={e=>toggle({...visible,[key]:e.target.checked})}/>{t(label)}</label>;
  }
  type LisaReplies = {
    lisa:LisaMapsResult;
    lisaFilter:LisaMapsResult['inference'];
    lisaBox:React.ComponentProps<typeof LisaBoxPlot>['box'];
    lisaGroups:LisaMapsGroups;
    lisaSelect:Record<string,number[]>;
  };
  const request=<K extends string,>(action:K,params:LegacyRecord)=>run({model:'weights22',options:name==='@knn'?
    {action,name:'',params:{...params,knn}}:{action,name,params}}) as Promise<K extends keyof LisaReplies?LisaReplies[K]:LegacyRecord>;
  async function execute(fn: () => void){
    if(busy||running.current)return false;
    running.current=true;
    wait(true);warn('');
    try{await fn();setMenu(null);open('');warn('');return true}
    catch(e){warn(errorMessage(e));return false}
    finally{running.current=false;wait(false)}
  }
  React.useLayoutEffect(()=>{
    if(!portable||!result||(!visible.significance&&!detached))return;
    return host?.onInference?.(async (action: InferenceAction)=>{
      if(editing||popup||busy||running.current)return false;
      if(action?.conditional?.conditionalWindow===true&&Object.keys(action).length===1&&!join)
        return conditional(action.conditional);
      if(action?.scope&&['cores','neighbors','both'].includes(action.scope)&&Object.keys(action).length===1)
        return expand(action.scope);
      if(Array.isArray(action?.save)&&Object.keys(action).every(key=>['save','focalOnly'].includes(key))){
        const prepared=saveColumns();
        if(action.save.length!==prepared.length||action.save.some((v: LisaMapsSaveItem)=>typeof v?.field!=='string'||typeof v.enabled!=='boolean')||
           typeof action.focalOnly!=='boolean'||(!join&&action.focalOnly))return false;
        return saveResults(prepared,action.save,join&&action.focalOnly);
      }
      if(multiTime&&Array.isArray(action?.syncFields)&&Object.keys(action).length===1){
        const flags=action.syncFields;
        if(flags.length!==syncFields.length||flags.some((v:boolean)=>typeof v!=='boolean'))return false;
        if(flags.every((v:boolean,i)=>v===syncFields[i]))return 'unchanged';
        updateSyncFields(flags);
        return true;
      }
      const second=typeof action?.syncSecond==='boolean';
      if((second?secondGroup:typeof action?.sync==='boolean'&&sourceGroup)&&Object.keys(action).length===1){
        const value=second?action.syncSecond:action.sync;
        if(typeof value!=='boolean')return false;
        if((second?syncSecond:sync)===value)return 'unchanged';
        pendingTime.current=value;
        if(second)followSecond(value);
        else follow(value);
        return true;
      }
      if(!inferenceAction(action))return false;
      if(action.threshold!==undefined){
        const correction=action.correction??'alpha';
        if(method===correction&&action.threshold===result.inference.alpha)return 'unchanged';
        return filter(action.threshold,correction);
      }
      const {permutations,seed:nextSeed=result.seed,ranges:nextRanges=result.ranges}=action;
      if(permutations===undefined)return false;
      if(!await calculate({permutations,seed:nextSeed,ranges:nextRanges}))return false;
      setCount(repeats.includes(permutations)?String(permutations):'other');
      setCustom(String(permutations));
      fix(true);setSeed(String(nextSeed));setRanges(String(nextRanges));
      return true;
    });
  });
  function calculate(config: LisaMapsConfig | null=null){
    if(!config&&popup==='What windows to open?'){
      const plot=scatterOnly({kind,fields,options:{...draftOutputs,...plotWeights}});
      if(plot){openPlot(plot as LisaMapsPlot);return}
    }
    return execute(async()=>{
      const n=config?.permutations??Number(count==='other'?custom:count);
      const value=config?.seed??(fixed?Number(seed):Date.now());
      if(!config&&!seed.trim()&&fixed)throw Error('Enter a random seed.');
      const recipe=config??pendingAxes.current;
      const partition=split??await lisaPartition(recipe,run,profiles,columns);
      const useRows=getis&&popup==='What windows to open?'?draftStandard:standard;
      const bins=quantile?options.quantiles.map((q: LisaMapsQuantileItem)=>({...q,field:q.field.trim()})):[];
      const write=quantile&&!config&&!result&&writeIndicators;
      if(write&&conflict)throw Error(t('Choose distinct new field names.'));
      const next=await request('lisa',{...(join?options:{}),...(quantile?{quantiles:bins}:{}),kind,fields,seed:value,ranges:config?.ranges??Number(ranges),permutations:n,alpha:recipe?.threshold??result?.inference.alpha??.05,
        standard:useRows,medianAxes:separate?'separate':'legacy'}) as LisaMapsNext;
      if(quantile)next.quantiles=bins;
      if(write){
        const resultView={kind,fields,options:{...options,quantiles:bins,
          weights:name,permutations:n,seed:value,ranges:next.ranges,threshold:next.inference.alpha,correction:method,
          shape,status,clusterColors:colors.cluster,significanceColors:colors.significance,...(name==='@knn'?{neighborCount:knn.k,metric:knn.metric,epsg:knn.epsg}:{})}};
        await run({model:'save_lisa',keys:data.keys,fields:next.extra.slice(1).map(({field,values})=>({field,values})),resultView});
        return;
      }
      const settings=other?pairSettings(other,pairType):(config??pendingAxes.current);
      const right=settings?.compareKind?await computeRight(next,settings as Parameters<typeof computeRight>[1]):null;
      if(popup==='What windows to open?')toggle(draftOutputs!);
      if(getis)normalize(useRows);
      promptOutputs(false);
      pendingAxes.current=null;
      editSettings(false);inspectBox(null);setGroups(null);compare(right);accept(getis?{...next,standard:useRows}:next);adjust(recipe?.correction??method);condition(partition);
    });
  }
  function classifyBox(method: string){
    if(!result)return;
    execute(async()=>{
      const next=await request('lisaBox',{field:result.fields[0],method});
      compare(null);condition(null);showSensitivity(false);setGroups(null);inspectBox(next);
    });
  }
  async function computeRight(base: LisaMapsBase,{compareKind,compareField,compareSecond,medianAxes='legacy',compareStandard=true}: { compareKind: string; compareField: string; compareSecond: string; medianAxes?: string; compareStandard?: boolean }){
    const {seed,ranges,permutations,inference}=base;
    if(compareKind==='reverse')compareKind='localBi';
    const refs=compareKind==='localBi'?fields.slice().reverse():['ebLocal','diffLocal'].includes(compareKind)?
      [compareField,compareSecond]:[compareField];
    const next=await request('lisa',{kind:compareKind,fields:refs,seed,ranges,permutations,
      alpha:inference.alpha,standard:compareStandard,medianAxes});
    return {...next,medianAxes,standard:compareStandard};
  }
  function launchComparison(){
    if(!result||!methodNames[kind as keyof typeof methodNames]||!reference)return;
    execute(async()=>{
      if(['diffLocal','ebLocal'].includes(comparison)&&(!secondRef||secondRef===reference))
        throw Error('Choose two distinct numeric fields.');
      if(comparison!=='localBi'&&comparison===kind&&reference===fields[0]&&(!fields[1]||fields[1]===secondRef))throw Error('Choose a different variable or statistic.');
      const next=await computeRight(result,{compareKind:comparison,compareField:reference,compareSecond:secondRef,
        medianAxes:pairAxes,compareStandard:pairStandard});
      inspectBox(null);setGroups(null);compare(next);
    });
  }
  function filter(value: number | string,method='alpha'){
    if(!result)return;
    return execute(async()=>{
      const alpha=Number(value);
      if(alpha!==result.inference.alpha){
        const inference=await request('lisaFilter',filterParams(result,alpha));
        if(other){
          const next=await request('lisaFilter',filterParams(other,alpha));
          compare({...other,inference:next});
        }
        accept({...result,inference});
      }
      setGroups(null);adjust(method);
    });
  }
  function components(mutual: boolean){if(!view)throw Error('No analysis result');
    return request('lisaGroups',{cluster:view.cluster,mutual});
  }
  function connect(mutual=true){
    execute(async()=>{
      const summary=await components(mutual);
      inspectBox(null);showSensitivity(false);compare(null);condition(null);setGroups(summary);
      toggle({cluster:true,significance:false,scatter:multi});
    });
  }
  async function scopeRows(key: string,cores=view?.cores??[]){
    return key==='cores'?cores:(await request('lisaSelect',{cores}))[key];
  }
  function expand(key: string,cores?: number[]){
    return execute(async()=>onSelect(await scopeRows(key,cores),'replace'));
  }
  function conditional(options: LisaMapsRecipe){
    if(!result)return;
    const axes=viewState(kind,result.fields,{...(quantile?{quantiles:result.quantiles,noColocation:result.noColocation}:{}),...options,weights:name,...(name==='@knn'?{neighborCount:knn.k,metric:knn.metric,epsg:knn.epsg}:{}),
      cluster:!join,significance:true}) as LisaMapsAxes|null;
    if(!(axes?.options.horizontalField||axes?.options.verticalField)||![axes.options.horizontalField,axes.options.verticalField].every(k=>!k||variables.columns.includes(k)))return false;
    return execute(async()=>{
      const partition=await lisaPartition(axes.options,run,profiles,columns);
      setGroups(null);compare(null);
      inspectBox(null);inspectQuantiles(false);condition(partition);
      if(partition && !partition.recipe.conditionalWindow)toggle({cluster:!join,significance:join,scatter:false});
    });
  }
  function saveColumns(){
    if(!result||!view)return [];
    const all=outputs(result,view);
    return quantile?all.filter(({field,values},i: number)=>i<3||!data.columns[field]||
      !values.every((v,j)=>v===data.columns[field][j])):all;
  }
  function saveChoices(items: LisaMapsValuesToSaveItem[] | null){
    const taken=new Set(variables.columns.map(f=>f.toLowerCase()));
    return (items||saveColumns()).map(({field,label}: { field: string; label: string },i: number)=>{
      let name=field;
      for(let n=2;taken.has(name.toLowerCase());n++)name=field+'_'+n;
      taken.add(name.toLowerCase());
      return {field:name,enabled:true,label,caption:classic&&!items&&i<3?saveNames[i]:label};
    });
  }
  function savePopup(extra:unknown){
    const items=Array.isArray(extra)?extra:null;
    prepareRanks(items);
    rename(saveChoices(items));
    show('Save Results');
  }
  function commit(){
    return saveResults(rankFields||saveColumns(),save,join&&focalOnly&&!rankFields);
  }
  function saveResults(prepared: LisaMapsValuesToSaveItem[],choices: React.ComponentProps<typeof LisaSaveFields>['save'],limit: boolean){
    if(!result)return;
    return execute(async()=>{
      const valuesToSave=limit?focalIndicatorFields(prepared,result,data.columns):prepared;
      const fields=valuesToSave.flatMap(({values},i)=>choices[i].enabled?[{field:choices[i].field.trim(),values}]:[]);
      if(!validateLisaFields(choices,variables.columns).valid)
        throw Error('Choose distinct new field names.');
      await run({model:'save_lisa',keys:data.keys,fields});
    });
  }
  const mapProps={geo,result:result!,view:view!,keys:data.keys,selected,onSelect,onPreview,onCancel,shape,setShape};
  const pair=paired&&result&&other&&view&&otherView&&{...paired,type:pairType,
    left:{...mapProps,status,columns:data.columns,caption:comparisonTitle(result)+' · '+titles[pairType as keyof typeof titles]},
    right:{...mapProps,status,columns:data.columns,view:otherView,result:other,caption:comparisonTitle(other)+' · '+titles[pairType as keyof typeof titles]+
      (other.kind==='medianLocal'?(other.medianAxes==='separate'?' · Separate medians':' · Shared median'):
        ['getis','getisStar'].includes(other.kind)?(other.standard?' · Row-standardized':' · Binary'):'')}};
  React.useLayoutEffect(()=>{
    if(portable&&result&&!pair&&!box&&visible.cluster&&visible.significance&&!hiddenMaps?.includes('significance'))
      return registerLisaMap(display.id,'significance',{...mapProps,status,time,weightsLabel:display.weightsLabel,
        scopeRows:display.scopeRows,components:display.components});
    if(portable&&pair&&!hiddenMaps?.includes('paired'))return registerLisaMap(display.id,'comparison',pair);
  });
  function exportPair(action: string){
    exportLisaMap(pair,'comparison',action,epoch).catch(e=>warn(e.message));
  }
  function savePair(){if(!result||!other||!view||!otherView)return;
    const side=(r: LisaMapsResult,v: {cluster:number[]},prefix: string)=>outputs(r,v).map((item: LisaMapsOutputItem)=>({...item,
      label:prefix+' · '+item.label,field:prefix+'_'+item.field}));
    savePopup([...side(result,view,'Main'),...side(other,otherView,'Linked')]);
  }
  const saveTitle=geary?'Save Results: LocalGeary':'Save Results: LISA';
  const saveNames=getis?[kind==='getis'?'G':'G*','cluster category','pseudo p-value']:
    [geary?'LocalGeary Indices':'Lisa Indices','Clusters','Significance'];
  const saveInfo=useMemo(()=>portable&&result&&visible.significance?{
    title:join?'Save Results: Local Join Count':getis?'Save Results':saveTitle,
    choices:saveChoices(null),join,columns:variables.columns
  }:null,[result,variables,visible.significance]);
  const page=menu?.page;
  function submenu(id: string | null,label: string,key: string){
    return <button id={id??undefined} data-submenu={key} onClick={()=>setMenu({...menu,page:key})}>{t(label)}</button>;
  }
  const customInference=()=>show('Custom Inference');
  const filterSelect=result&&<select id="lisa26-filter" aria-label="Significance Filter" title="Significance Filter"
    disabled={busy||!!popup} value={method==='alpha'&&levels.includes(cutoff)?cutoff:'custom'}
    onChange={e=>e.target.value==='custom'?customInference():filter(e.target.value)}>
    {levels.map(v=><option key={v} value={v} title={v<(view?.floor??0)?t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.'):undefined}>p ≤ {v}</option>)}
    <option value="custom">{method==='alpha'?t('Custom Inference…'):method==='fdr'?'FDR':'Bonferroni'}</option>
  </select>;
  const sourceGroup=timed&&result&&!other&&groupOf(time,result.fields[0]);
  const secondGroup=kind==='localBi'&&result&&!other&&groupOf(time,result.fields[1]);
  const titled=result&&(join||sourceGroup||multiTime||['diffLocal','ebLocal','localBi'].includes(kind))?
    {...result,fields:result.fields.map((field: string)=>periodLabel(time,field))}:result;
  const splitTitle=split?.axes.map((a: LisaMapsAxeItem)=>periodLabel(time,a.field)).join(' × ');
  const plotWeights={weights:name,...(name==='@knn'?{neighborCount:knn.k,metric:knn.metric,epsg:knn.epsg}:{})};
  const moran=result&&visible.scatter&&scatterRecipe(kind,result.fields,plotWeights);
  const scatter=moran&&titled?{renderer:'localScatter',keys:data.keys,moran,
    title:t(commands.Space[moran.kind as keyof typeof commands.Space])+' ('+(display.weightsLabel||name||'Queen')+'): '+titled!.fields.join(kind==='localBi'?' / '+t('Lagged')+' ':kind==='ebLocal'?' / ':' - ')}:null;
  const mapType=visible.cluster?'cluster':visible.significance?'significance':null;
  const title=pair?pair.left.caption:result&&portable&&mapType&&!box?
    (split&&!detached?t('Conditional Map')+' · '+splitTitle+' · ':'')+lisaTitle(mapType,titled!,display.weightsLabel,t):result&&visible.scatter?t(multi?'Parallel Coordinate Plot':'Moran Scatter Plot')+' · '+fields.join(', '):t(commands.Space[kind as keyof typeof commands.Space]);
  const canStyle=portable&&mapType&&!pair&&!box;
  const setup=!result||editing;
  const knnControls=<MatchKnnSettings config={knn} change={patch=>{reset();configure(patch as LisaMapsKnn)}}/>;
  const counts=<label>{t('Permutations')}<select id="lisa26-permutations" value={count} onChange={e=>{
    if(!popup)reset(portable);
    setCount(e.target.value);
  }}>
    {repeats.map(n=><option key={n}>{n}</option>)}<option value="other">{t('Other…')}</option>
  </select>
  {count==='other'&&<input type="number" aria-label="Other permutations" min={9} max={99999} value={custom}
    onChange={e=>{if(!popup)reset(portable);setCustom(e.target.value)}}/>}</label>;
  const views=<>
    {check('significance','Significance Map')}{!join&&check('cluster','Cluster Map')}
    {!join&&!getis&&!(median&&chooseOutputs)&&(!geary||multi&&!chooseOutputs)&&check('scatter',multi?'Parallel Coordinate Plot':median?'Median Scatter Plot':'Moran Scatter Plot')}
  </>;
  const paths={time:'Time Variable Options',color:'Color',connectivity:'Connectivity',filter:'Significance Filter',compare:'Compare Maps',display:'Map Display',shape:'Selection Shape',
    overlap:'Map Overlap',save:'Save & Export'};
  return <section className="xp-root lisa-root" data-choosing={chooseOutputs||join&&!result||undefined} data-lisa-results={result?'':undefined} onKeyDown={e=>{
    if(e.key==='Escape'&&popup&&!busy){e.stopPropagation();show('');}
    else if(e.key==='Escape'&&editing){e.stopPropagation();editSettings(false)}
    openMapMenu(e);
  }} onContextMenu={openMapMenu}>
    <style>{style+css+menuStyle}</style>
    <header className="lisa-bar" data-window-header="">
      <h3 title={title}>{title}</h3>
      {filterSelect}
      {pair&&<button data-lisa-trigger="" id="lisa-overlap" aria-expanded={page==='overlap'} disabled={busy||!!popup}
        onClick={()=>toggleMenu('overlap')}>
        <svg width="19" height="14" viewBox="0 0 19 14" aria-hidden="true" stroke="currentColor" fill="#129688" fillOpacity=".14">
          <circle cx="6.5" cy="7" r="5.5"/><circle cx="12.5" cy="7" r="5.5"/>
        </svg>Overlap</button>}
      {result&&trigger}
      {!result&&!join&&!(lists&&chooseOutputs)&&<button onClick={onClose}>{t('Close')}</button>}
    </header>
    <div className="lisa-setup" data-quantile={quantile?kind:undefined} data-join={joinSetup?kind:undefined} data-rate={lists||undefined} data-diff={kind==='diffLocal'||undefined} hidden={!setup}>
    {join&&!result&&<h3>{t(quantile?(kind==='quantileMulti'?'Multivariate Quantile LISA':'Quantile LISA'):kind==='joinLocal'?'Binary Variable Settings':kind==='joinCo'?'Multi-Variable Settings':'Variable Settings')}</h3>}
    {chooseOutputs&&<h3>{t(kind==='diffLocal'?'Differential Moran Variable Settings':multi?'Multi-Variable Settings':kind==='ebLocal'?'Rates Variable Settings':'Variable Settings')}</h3>}
    <fieldset className="xp-row xp-controls" disabled={busy||!!popup}>
      {uni?<Variable id="lisa26-variable" data={data} time={time} field={fields[0]} onChange={change}/>:
        advanced?<NeighborMatchVariables expanded={chooseOutputs} {...{data,time,kind,fields}} onChange={change}/>:
        join?<LocalJoinCounts {...{kind,data,time,fields,options,warning}} onChange={change} update={next=>{reset();setOptions(next as LisaMapsOptions)}}/>:
        <LocalSpatialStatistics {...{kind,data,time,fields}} onChange={change}/>}
      <label>{t(quantile?'Select Spatial Weights':'Weights')}<select id="lisa26-weights" value={name} onChange={e=>{reset();pick(e.target.value)}}>
        <option value="">{t('Queen · first order')}</option>
        {!weightNames.includes('@rook')&&<option value="@rook">{t('Rook · first order')}</option>}
        <option value="@knn">{t('K-Nearest Neighbors…')}</option>
        {weightNames.map(k=><option key={k}>{k}</option>)}
      </select></label>
      {quantile&&<button type="button" id="lisa29-manager" title={t('Weights Manager')} aria-label={t('Weights Manager')}
        onClick={()=>run({model:'open_weights'}).catch(e=>warn(e.message))}><ClassicIcon id="weights22" size={21}/></button>}
      {name==='@knn'&&(quantile?<div className="lisa29-geo">{knnControls}</div>:knnControls)}
      {getis&&!chooseOutputs&&<label><input id="lisa26-standard" type="checkbox" checked={standard}
        onChange={e=>{reset();normalize(e.target.checked)}}/>{t('using row-standardized weights')}</label>}
      {median&&!chooseOutputs&&<label><input id="lisa26-separate" type="checkbox" checked={separate}
        onChange={e=>{reset();axes(e.target.checked)}}/>{t('Separate median for spatial lag')}</label>}
      {quantile&&!result&&<label><input id="lisa29-write" type="checkbox" checked={writeIndicators}
        onChange={e=>setWriteIndicators(e.target.checked)}/>{t('Save indicators on Run')}</label>}
      {conflict&&<small role="alert" data-quantile-conflict="">{conflict.field} · {t('Field already exists.')}</small>}
      {join&&!result&&popup!=='Randomization'&&<details><summary>{t('Randomization')}</summary>{counts}</details>}
      {!chooseOutputs&&(!join||result)&&popup!=='Randomization'&&counts}
      <button className="lisa-main" id={chooseOutputs?'lisa26-next':'lisa26-run'} disabled={!ready}
        onClick={()=>chooseOutputs?askOutputs():calculate()}>{t(busy?'Working…':quantile?'Run':'OK')}</button>
      {join&&!result&&<button type="button" id="lisa29-cancel" onClick={onClose}>{t(quantile||kind==='joinCo'?'Close':'Cancel')}</button>}
      {lists&&chooseOutputs&&<button type="button" onClick={onClose}>{t('Cancel')}</button>}
    </fieldset>
    <footer>
      {!join&&!result&&!chooseOutputs&&<button id="lisa26-random" disabled={busy||!!popup} onClick={()=>show('Randomization')}>{t('Randomization…')}</button>}
      {!join&&!result&&!chooseOutputs&&popup!=='What windows to open?'&&views}
      {result&&<button onClick={()=>editSettings(false)}>{t('Done')}</button>}
    </footer>
    </div>
    {error&&!popup&&<div role="alert">{t(error)}</div>}
    {result&&view?<><LisaMenu anchor={menu} close={dismiss}>
      {page&&page!=='main'&&<><button data-back="" data-submenu="main" onClick={()=>setMenu({...menu,page:'main'})}>‹　{t(paths[page as keyof typeof paths])}</button><hr/></>}
      <div hidden={page!=='main'}>
        <button id="lisa-settings" onClick={()=>editSettings(!editing)}>{t(editing?'Hide Settings':'Variables & Weights…')}</button>
        <button id="lisa26-random" onClick={()=>show('Randomization')}>{t('Randomization…')}<small>{result.permutations}</small></button>
        {submenu('lisa-filter-menu','Significance Filter','filter')}
        <hr/>
        {(methodNames[kind as keyof typeof methodNames]||join)&&submenu('lisa-compare-menu','Compare Maps','compare')}
        <button id="lisa26-conditional" onClick={()=>show('Show As Conditional Map')}>{t('Show As Conditional Map…')}</button>
        {split&&!other&&<button onClick={()=>condition(null)}>{t(detached?'Close Conditional Map':'Single Map')}</button>}
        <hr/>
        {canStyle&&(!split||detached)&&submenu('lisa-connectivity','Connectivity','connectivity')}
        <button id="lisa26-select" onClick={()=>show('Select All')}>{t('Select All…')}</button>
        {submenu('lisa-shape-menu','Selection Shape','shape')}
        {canStyle&&(!split||detached)&&submenu('lisa-color-menu','Color','color')}
        {(sourceGroup||secondGroup||multiTime)&&submenu('lisa-time-menu','Time Variable Options','time')}
        {submenu('lisa-display-menu','Map Display','display')}
        <hr/>
        <button id="lisa26-save" onClick={savePopup}>{t('Save Results…')}</button>
        {submenu('lisa-export-menu','Save & Export','save')}
      </div>
      {multiTime&&page==='time'&&<FieldTimeOptions time={time} fields={result.fields} flags={syncFields} update={updateSyncFields}/>}
      {sourceGroup&&page==='time'&&<label><input type="checkbox" data-lisa-sync="" checked={sync}
        onChange={e=>{pendingTime.current=e.target.checked;follow(e.target.checked)}}/>
        {t('Synchronize with Time Player')} · {sourceGroup.name}</label>}
      {secondGroup&&page==='time'&&<label><input type="checkbox" data-lisa-sync-second="" checked={syncSecond}
        onChange={e=>{pendingTime.current=e.target.checked;followSecond(e.target.checked)}}/>
        {t('Synchronize with Time Player')} · {secondGroup.name}</label>}
      <div hidden={page!=='color'}><MapColors appearance={appearance} edit={()=>controls.current?.colors()}/></div>
      <div hidden={page!=='connectivity'}><ConnectivityMenu state={connectivity}/></div>
      <div hidden={page!=='filter'}>
        {levels.map(v=><button key={v} title={v<(view?.floor??0)?t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.'):undefined} aria-pressed={method==='alpha'&&v===cutoff}
          onClick={()=>filter(v)}>p ≤ {v}</button>)}
        <hr/>
        <button id="lisa26-inference" onClick={customInference}>{t('Custom Inference…')}</button>
        <button onClick={()=>show('Ranked Tests')}>{t('Ranked Tests…')}</button>
        {!join&&<button id="sensitivity58" aria-pressed={sensitivity}
          onClick={()=>{setGroups(null);showSensitivity(!sensitivity)}}>{t('Sensitivity…')}</button>}
      </div>
      <div hidden={page!=='compare'}>
        {methodNames[kind as keyof typeof methodNames]&&<button id="compare46" onClick={()=>show('Compare Cluster Maps')}>{t('Compare Cluster Maps…')}</button>}
        {uni&&<button id="box86" aria-pressed={!!box}
          onClick={()=>box?inspectBox(null):classifyBox('box15')}>{t(box?'Close Box Map':'Compare with Box Map…')}</button>}
        {kind.startsWith('quantile')&&<button id="compare-quantile92" aria-pressed={cross}
          onClick={()=>{displayBinary(false);inspectQuantiles(!cross)}}>Compare Continuous Values</button>}
        {join&&<button id="binary88" aria-pressed={binary} onClick={()=>{inspectQuantiles(false);displayBinary(!binary)}}>{t('Indicator Map')}</button>}
        {pair&&<><hr/>{submenu(null,'Map Overlap','overlap')}
          <button id="lisa46-cross" onClick={()=>show('Cluster Intersections')}>Cross Table…</button>
          <button id="lisa46-stop" onClick={()=>compare(null)}>End Comparison</button></>}
      </div>
      <div hidden={page!=='shape'}>
        <ShapeOptions {...{shape,setShape}}/>
      </div>
      <div hidden={page!=='display'}>
        {!join&&!pair&&!box&&views}
        {canStyle&&<button id="lisa-colors" onClick={()=>controls.current?.colors()}>{t('Color…')}</button>}
        {(pair||canStyle)&&<label><input type="checkbox" checked={status} onChange={e=>setStatus(e.target.checked)}/>{t('Show Status Bar')}</label>}
        {box&&<button onClick={()=>inspectBox(null)}>{t('Close Box Map')}</button>}
        {pair&&<label>Map type<select aria-label="Compare maps" value={pairType} onChange={e=>setPairType(e.target.value)}>
          <option value="cluster">Cluster Maps</option><option value="significance">Significance Maps</option>
        </select></label>}
      </div>
      <div hidden={page!=='save'}>
        <button onClick={()=>execute(()=>run({model:'plot_selection'}))}>{t('Save Selection…')}</button>
        {canStyle&&<>
          <button onClick={()=>controls.current?.save('copy')}>{t('Copy Image to Clipboard')}</button>
          <button onClick={()=>controls.current?.save('save')}>{t('Save Image As…')}</button>
        </>}
        {pair&&portable&&<div className="lm-pair"><div className="actions">
          <button onClick={savePair}>Save Both to Table…</button>
          <button onClick={()=>exportPair('copy')}>Copy Both Maps</button>
          <button onClick={()=>exportPair('save')}>Save Both Maps As…</button>
        </div></div>}
      </div>
      {pair&&<div className="lm-pair" hidden={page!=='overlap'}>
        <small className="aside">Select significant observations across both maps</small>
        {(Object.keys(overlapLabels) as (keyof typeof overlapLabels)[]).map(key=>
          (key!=='omitted'||pair.slots[key].length>0)&&<button key={key} data-overlap={key}
            disabled={!pair.slots[key].length||busy} onClick={e=>onSelect(pair.slots[key],mode(e))}>
            {overlapLabels[key]} <strong>{pair.slots[key].length}</strong></button>)}
        <hr/><button onClick={()=>show('Cluster Intersections')}>Cross Table…</button>
      </div>}
    </LisaMenu>
    <LisaPeriodNotice issue={periodIssue} time={time}/>
    {cutoff<view.floor&&<span className="lisa-warn">{t('The cutoff is below the smallest possible pseudo p-value. Increase the permutation count.')}</span>}
    {box?<LisaBoxPlot {...mapProps} {...{Panel,box,request,execute}} raw={data.columns[result.fields[0]]}
      busy={busy||!!popup} change={classifyBox} close={()=>inspectBox(null)}/>:
    cross&&kind.startsWith('quantile')?<WeightsComparison
      key={JSON.stringify([result.fields,result.seed,result.permutations,result.ranges,result.breaks,result.noColocation,name,knn])}
      {...mapProps} {...{run,name,weightNames,knn,execute}} disabled={busy||!!popup} Panel={Panel}/>:
    <div className={'lisa-work'+(popup==='Cluster Intersections'?' has-cross':'')}>
      {other?<><PairMap type={pairType} panel={pair!.left}/>
        <LinkedLisa role="paired" paired type={pairType} {...pair!.right}/>
        {popup==='Cluster Intersections'&&result&&other&&view&&otherView&&<fieldset className="lisa-popup" role="dialog" aria-label={popup}>
          <div className="xp-row"><h3>{popup}</h3><button id="lisa26-done" onClick={()=>show('')}>{t('Close')}</button></div>
          <LocalStatisticComparison pair={portable?pair:null} type={pairType} {...{selected,onSelect}} a={view} b={otherView}
            leftTitle={comparisonTitle(result)} rightTitle={comparisonTitle(other)}/>
        </fieldset>}
      </>:<>
      {join&&binary&&<BinaryIndicators key={JSON.stringify([result.fields,result.seed,result.permutations,result.breaks])}
        Panel={Panel} time={time} columns={data.columns} request={request} execute={execute} disabled={busy||!!popup} {...mapProps}/>}
      {visible.scatter&&multi&&(mapType?<MapWindow role="localParallel"
        model={{renderer:'localParallel',title:t('Parallel Coordinate Plot')+' · '+titled!.fields.join(', '),labels:titled!.fields,
          keys:data.keys,fields:result.fields,columns:Object.fromEntries(result.fields.map((f: string)=>[f,data.columns[f]])),probe:!!onStatistics}}
        track={[result,t]}/>:<MatchParallelCoordinates {...mapProps} result={result} data={data} probe={!!onStatistics}/>)}
      {visible.significance&&(visible.cluster||join&&binary?
        <LinkedLisa role="significance" type="significance" sync={sourceGroup?sync:undefined} syncSecond={secondGroup?syncSecond:undefined} syncFields={multiTime?syncFields:undefined} variables={!join?variables:undefined} correction={method as React.ComponentProps<typeof InferenceSettings>['correction']} saveInfo={saveInfo} caption={portable?lisaTitle('significance',titled!,display.weightsLabel,t):titles.significance+' · '+result.fields.join(', ')}
          split={join?split:null} display={portable?display:null} {...mapProps}/>:
        <Panel type="significance" split={join?split:null} display={portable?display:null} {...mapProps}/>)}
      {detached&&<LinkedLisa role="conditionalLisa" type="cluster" split={split}
        caption={t('Conditional Map')+' · '+splitTitle+' · '+lisaTitle('cluster',titled!,display.weightsLabel,t)}
        display={display} {...mapProps}/>}
      {visible.cluster&&<Panel type="cluster" split={detached?null:split} display={portable?display:null} {...mapProps}/>}
      {visible.scatter&&!multi&&(mapType?<MapWindow role="localScatter"
        model={scatter??{renderer:'localScatter',title:t(result.center?'Median Scatter Plot':'Moran Scatter Plot')+' · '+fields.join(', '),keys:data.keys,result}}
        track={[result,t,scatter?.title]}/>:<Scatter {...mapProps} result={result} probe={!!onStatistics}/>)}</>}
    </div>}
    {sensitivity&&popup!=='Cluster Intersections'&&<SignificanceSensitivity a={result} b={other}
      {...{selected,onSelect,filter,method}} disabled={busy||!!popup}
      close={()=>showSensitivity(false)} extend={(ids,type)=>expand(type,ids)}/>}
    {groups&&<NeighborComponents key={String(groups.mutual)} summary={groups}
      {...{view,result,data,selected,onSelect,busy}} change={connect} close={()=>setGroups(null)}/>}
    {(status||!portable&&!pair)&&<div className="lisa-summary" role="status" title={'Seed '+result.seed+' · '+result.ranges+' CPU ranges'}>
      {join&&!result.inference.tested?<b>{t('No neighboring pairs')}</b>:
        <b>{view.cores.length} {t('of')} {result.inference.tested} {t('significant')}</b>}
      {view.neighborless>0&&<span data-lisa-neighborless={view.neighborless}>{view.neighborless} {t('without neighbors')}</span>}
      <span>{result.permutations} {t('permutations')}{method!=='alpha'||!levels.includes(cutoff)?' · p ≤ '+format(cutoff):''}</span>
      {join&&<div data-lisa-sites="">{result.sites} {t('focal locations · binary weights · locations with zero joins are not tested')}</div>}
      {result.center&&<div data-lisa-center="">{t('Median')} {format(result.center.z)} · {t('Lag median')} {format(result.center.lag)} · {t('Quadrant cutoffs')} {result.center.reference.map(format).join(' / ')}</div>}
      <span>{shape!=='rectangle'?shapes.find(([key])=>key===shape)?.[1]+' · ':''}{selected.length} {t('selected')}</span>
    </div>}
    </>:<div className="xp-empty">{t(busy?'Running conditional permutations…':'Choose variables and weights, then click OK.')}</div>}
    {popup==='Custom Inference'&&result?<InferenceSettings linked={false} {...{result:result as React.ComponentProps<typeof InferenceSettings>['result'],t,busy,error}} correction={method as React.ComponentProps<typeof InferenceSettings>['correction']}
      close={()=>show('')} ranked={()=>show('Ranked Tests')} apply={({threshold,correction})=>filter(threshold,correction)}/>:
      popup==='Show As Conditional Map'&&result?<ConditionalVariables variables={variables} field={result.fields[0]}
      recipe={split?.recipe} allowInline={portable&&!join} inline={join||!portable||!!split&&!detached}
      apply={conditional} close={()=>show('')} {...{busy,error}}/>:popup&&popup!=='Cluster Intersections'&&<fieldset className="lisa-popup" role="dialog" aria-label={popup} disabled={busy}>
      <div className="xp-row"><h3>{result&&join&&popup==='Save Results'&&!rankFields?t('Save Results: Local Join Count')+' · '+result.permutations+' '+t('permutations'):getis&&popup==='Save Results'&&!rankFields?getisSaveTitle(result!,t):
        t(classic&&popup==='Save Results'&&!rankFields?saveTitle:popup)}</h3>
        <button id="lisa26-done" onClick={()=>show('')}>{t('Close')}</button></div>
      {error&&<div role="alert">{error}</div>}
      {popup==='What windows to open?'&&<div className="lisa-outputs">
        {views}
        {getis&&<label><input id="lisa26-standard" type="checkbox" checked={draftStandard}
          onChange={e=>stageStandard(e.target.checked)}/>{t('using row-standardized weights')}</label>}
        <details><summary>{t('Randomization')}</summary>{counts}</details>
        <button id="lisa26-run" className="lisa-main" disabled={!Object.values(draftOutputs??{}).some(Boolean)}
          onClick={()=>calculate()}>{t(busy?'Working…':'OK')}</button>
      </div>}
      {popup==='Ranked Tests'&&result&&<LocalStatisticRanking result={result} keys={data.keys} {...{selected,onSelect}} save={savePopup}/>}
      {popup==='Compare Cluster Maps'&&result&&<div className="xp-row">
        <b>{comparisonTitle(result)}</b>
        <label>Compare with <select id="lisa46-other" value={comparison} onChange={e=>chooseOther(e.target.value)}>
          {kind==='localBi'&&<option value="localBi">{t('Reverse X and Y')}</option>}
          {Object.entries<string>(alternatives).map(([v,title])=><option key={v} value={v}>{title}</option>)}
        </select></label>
        {comparison==='localBi'?<small>{fields[1]} with spatial lag of {fields[0]}</small>:
        <label>{comparison==='ebLocal'?'Events':comparison==='diffLocal'?'Time 1':'Variable'} <select id="lisa50-reference" value={reference} onChange={e=>referenceField(e.target.value)}>
          {columns.map(f=><option key={f}>{f}</option>)}
        </select></label>}
        {['ebLocal','diffLocal'].includes(comparison)&&<label>{comparison==='ebLocal'?'Population':'Subtract time 2'}
          <select id="lisa-compare-second" value={secondRef} onChange={e=>setSecondRef(e.target.value)}>
            <option value="">Choose field…</option>
            {columns.map(f=><option key={f} disabled={f===reference}>{f}</option>)}
          </select>
        </label>}
        {comparison==='medianLocal'&&<label>Quadrant axes <select value={pairAxes} onChange={e=>setPairAxes(e.target.value)}>
          <option value="legacy">Shared X median</option><option value="separate">Separate medians</option>
        </select></label>}
        {['getis','getisStar'].includes(comparison)&&<label><input type="checkbox" checked={pairStandard}
          onChange={e=>setPairStandard(e.target.checked)}/>{t('using row-standardized weights')}</label>}
        <button id="lisa46-go" className="lisa-main" disabled={['ebLocal','diffLocal'].includes(comparison)&&(!secondRef||secondRef===reference)} onClick={launchComparison}>Compare</button>
        <small>Uses matching neighbors, seed, CPU ranges and permutation count. G and G* require nonnegative values.
          {kind==='diffLocal'&&' Compare the change with either original period. High and low changes are relative to the mean change.'}
          {kind==='ebLocal'&&' Choose a crude rate to compare against the standardized rate.'}</small>
      </div>}
      {popup==='Select All'&&<div className="xp-row">
        {!join&&<button id="connected54" onClick={()=>connect()}>{t('Connected Cores…')}</button>}
        {Object.entries({cores:'Cores',neighbors:'Neighbors of Cores',both:'Cores and Neighbors'}).map(([key,label])=>
          <button key={key} id={'lisa26-'+key} onClick={()=>expand(key)}>{t(label)}</button>)}
      </div>}
      {popup==='Save Results'&&<div className="lisa-save">
        <LisaSaveFields {...{save,rename,t,validation}} rows={data.keys.length}/>
        {join&&result&&!rankFields&&<div className="xp-row">
          <label><input type="checkbox" id="focal88" checked={focalOnly} onChange={e=>limitRows(e.target.checked)}/>
            {t('Focal locations only')} · {result.sites} {t('rows')}</label>
          <small>{t(focalOnly?'JC and NN will be missing outside the focal group.':'GeoDa saves JC and NN on all complete rows.')} {t('PP_VAL is missing for zero joins.')}</small>
        </div>}
        {!join&&!rankFields&&<small>{t('Cluster IDs use the current significance filter')} (p ≤ {format(cutoff)}). {t('Non-significant locations are coded 0.')}</small>}
        <div className="xp-row"><button id="lisa26-commit" disabled={!validation.valid} className="lisa-main" onClick={commit}>{t('Save to Table')}</button></div>
      </div>}
      {popup==='Randomization'&&<>
        <div className="xp-row">
          {counts}
          <label><input type="checkbox" checked={fixed} onChange={e=>fix(e.target.checked)}/>{t('Use specified seed')}</label>
          <input type="text" inputMode="numeric" id="lisa26-seed" aria-label="Random seed" disabled={!fixed}
            value={seed} onChange={e=>setSeed(e.target.value)}/>
          <label>{t('CPU ranges')}<input id="lisa26-ranges" type="number" min={1} max={256} value={ranges} onChange={e=>setRanges(e.target.value)}/></label>
        </div>
        <small>{t('GeoDa starts one random stream per CPU range. Use 6 to reproduce the textbook examples.')}</small>
        <div className="xp-row"><button className="lisa-main" disabled={!ready} onClick={()=>calculate()}>{t('Run')}</button></div>
      </>}
    </fieldset>}
  </section>;
}
