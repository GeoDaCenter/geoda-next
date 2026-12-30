import type {RateMapsResult} from './RateMaps.tsx';
import type {MedoidClusteringResult} from './MedoidClustering.tsx';
import type {SpectralClusteringResult} from './SpectralClustering.tsx';
import type {MultidimensionalScalingResult} from './MultidimensionalScaling.tsx';
import type {ZoningResult, MedoidSpectralResult, MedoidSpectralReportOptions} from './PartitionClustering.tsx';
import type {EmbeddingPlotStyle} from './EmbeddingPlot.tsx';
import type {TsneSettingsOptions} from './TsneSettings.tsx';
import type {AzpSearchOpts} from './AzpSearch.tsx';
import type {MultidimensionalScalingFrame} from './MultidimensionalScaling.tsx';
import type {StudyGeometry} from './types.ts';
import type {EmbeddingWeightsData} from './EmbeddingWeightsPanel.tsx';
import type {MedoidClusteringOptions} from './MedoidClustering.tsx';
import {runModel, type PcaResult} from './modelResults.ts';

import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {expandedColumns,periodLabel,groupOf,parallelPeriods} from './periods.ts';
import {useDark,paper} from './Appearance.tsx';
import {useMapGraph,graphMark} from './LisaConnectivity.tsx';
import {usePlotText} from './locale.tsx';
import {clusterPages} from './ClusterPages.tsx';
import {clusterSwatch as clusterColor} from './clusterViews.ts';
import {readRandomization,randomSeed} from './randomization.ts';
import {ImageDimensions} from './ImageDimensions.tsx';
import {PrecisionDialog} from './PlotSettings.tsx';
import {EmbeddingPlot,embeddingAxes,embeddingDisplay,embeddingMenu,useEmbeddingPng} from './EmbeddingPlot.tsx';
import {autoRestore} from './view-state.ts';
import {mdsSettings,snePerplexity,methods,analysisSpec,splitAnalysis,analysisOptions} from './analysisViews.ts';
import {saveMembership} from './HierarchicalClustering.tsx';
import {clusterSummary} from './clusterViews.ts';
import {AnalysisFrame} from './WindowFrame.tsx';
import {VariablePicker} from './VariablePicker.tsx';
import { useBrush, useMapBrush } from './Brush.tsx';
import React, { useEffect, useMemo, useState } from 'react';
import {PairedMap} from './PairedMap.tsx';
import tools from './analysis-tools.json';
import profiles from './advanced.json';
import extensions from './extensions.json';
// Restored analyses share the view with live results.
function hasPca(result: LegacyRecord): result is PcaResult {
  return !!result.pca && typeof result.pca==="object" && "loadings" in result.pca && Array.isArray(result.coordinates) && Array.isArray(result.pca.loadings);
}

const advanced = { ...profiles, ...extensions };
import commands from './commands.json';
import { Parameters, Playback, Regions, RegionAudit, optionsForRun, swatch } from './Advanced.tsx';
import { exportCSV } from './Models.tsx';
import {ReportTextArea} from './TextReport.tsx';
import {medoidSpectralText,zoningText} from './PartitionClustering.tsx';
import {spectralDefaults} from './spectralOptions.ts';
import {isSpirals,SpectralChoices,SpectralSummary} from './SpectralClustering.tsx';
import {SpectralModeControls,spectralModeOptions} from './SpectralModes.tsx';
import {cearaFields,cearaExample} from './SpatialClustering.tsx';
import {EnclaveAssignment} from './EnclaveAssignment.tsx';
import {RegionMoves} from './RegionMoves.tsx';
import {TsneForces} from './TsneForces.tsx';
import {defaultTabuLength,prepareSearchOptions,AzpSearch} from './AzpSearch.tsx';
import {populationFloor} from './PartitionClustering.tsx';
import {ZoningSettings,ZoningSummary,zoningDefaults} from './ZoningSettings.tsx';
import {MaxpGrowthControls,MaxpGrowth} from './MaxpGrowth.tsx';
import { PamSettings, PamSummary, pamDefaults, pamInput } from './MedoidClustering.tsx';
import { sdohFields } from './PartitionClustering.tsx';
import {useSneRun,SneProgress} from './SneProgress.tsx';
import { SneSettings, snePresets, sneOptions } from "./TsneSettings.tsx";
import { EmbeddingWeights } from './EmbeddingWeightsPanel.tsx';
import { bank2013 } from './mds-neighbors.ts';
import { MdsSettings, MdsResults, mdsDefaults, grouped, project3D } from './MultidimensionalScaling.tsx';
import {type PcaLog,rememberPca,pcaReports} from './pca-report.ts';
import { PcaAxes, PcaResults, PcaSettings, ContributionPlot, reverseVertical } from './PrincipalComponents.tsx';

import {rateLegend,rateRows} from './rateCalculations.ts';
import { RateFields, RateRevision, rateHeading, RateSettings, RateResult, rateLabel, rateCases, rateAppearance } from './RateMaps.tsx';
import { RateWeightsPicker } from './SpatialLag.tsx';

export type AnalysisToolData = EmbeddingWeightsData &
  StudyData & {
    geometry: StudyGeometry[];
    x: string;
  };

export type AnalysisToolAnalysisResult = LegacyRecord & {
  periods: number[][];
  metrics: LegacyRecord & {
    '\u65ad\u70b9': number[];
    kl: number;
    sizes: number[];
    '\u76f8\u5173': number[];
    rank: number;
    iterations: number;
    initialSS: number;
    withinSS: number;
    totalSS: number;
    betweenRatio: number;
    moves: number;
    components: number;
    lowerSums: number[];
    upperSums: number[];
    within: number;
    eigenvalues: number[];
    ncut: number;
    isolates: number;
    cost: number;
    overlap: number;
    fdr: number;
    '\u6700\u5c0f\u53ef\u8fbe p': number;
  };
  map: LegacyRecord & {legend: (LegacyRecord & {color: string; label: string})[]; classes: number[]};
  neighbors?: number[][];
  frames: AnalysisToolFrameItem[];
  mds: MultidimensionalScalingResult['mds'];
  localFit: MultidimensionalScalingResult['localFit'];
  coordinates: number[][];
  pca: PcaResult['pca'];
  trace: {iteration: number; error: number}[];
  statistics: {
    centers: number[][];
    rawCenters: number[][];
    components: number;
    within: number[] | number;
  } & (
    | ZoningResult['statistics']
    | MedoidSpectralResult['statistics']
    | SpectralClusteringResult['statistics']
  );
  modes: SpectralClusteringResult['modes'];
  sampling: MedoidClusteringResult['sampling'];
  pamSteps: MedoidClusteringResult['pamSteps'];
  points: number[][];
  distances: MedoidSpectralResult['distances'] | MedoidClusteringResult['distances'];
  growth: React.ComponentProps<typeof MaxpGrowth>['result']['growth'];
  searchTrace: React.ComponentProps<typeof AzpSearch>['result']['searchTrace'];
  groups: (LegacyRecord & {label: string; slots: number[]})[];
  graphRow: SpectralClusteringResult['graphRow'];
  medoids: number[];
  coordinatesOfMedoids: number[][];
  values: number[];
  selfNeighborSlots: number[];
  probabilities: number[];
  weightsName: string;
  searchOptions: Partial<
    ZoningResult['searchOptions'] & React.ComponentProps<typeof AzpSearch>['result']['searchOptions']
  >;
  intersection: MultidimensionalScalingResult['intersection'];
  worksheet: React.ComponentProps<typeof RegionMoves>['w'];
  inspection: React.ComponentProps<typeof TsneForces>['result']['inspection'];
  rate: RateMapsResult['rate'];
};

type AnalysisToolNetwork = LegacyRecord & {
  graph?: ReturnType<typeof useMapGraph>['graph'];
  inspect?: (slot: number | null) => void;
};

type AnalysisToolViewport = LegacyRecord & {
  paths: string[];
  h: number;
};

type AnalysisToolProps = LegacyRecord & {
  pcaLog: PcaLog;
  kind: string;
  view: LegacyRecord;
  activeWeights: string;
  onClose: () => void;
  title: string;
};

type AnalysisToolMethod = AnalysisToolRateSetup &
  LegacyRecord & {
    id: string;
  };

type AnalysisToolTime = import('./VariableColumn.tsx').VariableColumnTime;

type AnalysisToolView = LegacyRecord & {
  options: LegacyRecord & {
    definition: LegacyRecord & {colors: string[]; title: string; breaks: number[]};
    angles: number[];
    axes: number[];
    axisNames: string[];
    graphRow: number;
    modeSolver: string;
    initialSchc: boolean;
    referenceRate: string;
    weightsName: string;
    classification: string;
    naturalBreaks: string;
    syncFields: boolean[];
    reverse: boolean;
    searchTrace: boolean;
    serialSa: boolean;
    inspectGrowth: boolean;
    colorField: string;
    mapGraph: LegacyRecord;
    captureIteration: number;
  };
  fields: string[];
  kind: string;
};

type AnalysisToolRateSetup = LegacyRecord & {
  params: Record<string, string | number>;
  weightsName: string;
  classification: string;
  solver: string;
  fields: string[];
  syncFields: boolean[];
  mapGraph?: LegacyRecord | null;
};

type AnalysisToolPublication = LegacyRecord & {
  answer: AnalysisToolAnalysisResult;
  field: string;
};

type AnalysisToolPam = ReturnType<typeof pamDefaults> & Partial<MedoidClusteringOptions>;

type AnalysisToolRatePeriods = LegacyRecord & {
  fields: string[];
  missingPeriods: {slot: number; period: number}[];
  conflicts?: string[];
};

export type AnalysisToolOptions = LegacyRecord & {
  classification: string;
  definition: AnalysisToolView['options']['definition'];
  scale: number;
  classes: number;
  naturalBreaks: string;
  weightsName: string;
};

type AnalysisToolSne = TsneSettingsOptions;

type AnalysisToolFrameItem = LegacyRecord & {
  rank?: number;
  iteration: number;
  points: number[][];
};

type AnalysisToolSummary = LegacyRecord & {members?: LegacyRecord; outputs?: LegacyRecord};

type AnalysisClassification = LegacyRecord & {
  x: string[];
  classification: string;
  classes: number;
};

type AnalysisToolAnswer = AnalysisToolAnalysisResult;

const names = {
  rate: ['Event Variable', 'Base Variable'],
  change: ['First events', 'First base', 'Second events', 'Second base'],
  constrained: ['Linkage field'],
  relocate: ['X', 'Y', 'Linkage field'],
};
const settings = {
  scale: 'Rate multiplier',
  classes: 'Categories',
  keys: 'Row keys',
  threshold: 'Threshold',
  k: 'Clusters',
  seed: 'Seed',
  sigma: 'Bandwidth',
  interval: 'Band width (km)',
  radius: 'Radius',
  minPts: 'Minimum points',
  alpha: 'Significance',
  permutations: 'Permutations',
};
const metrics = {
  cost: 'Total dissimilarity',
  swaps: 'Accepted swaps',
  regions: 'Regions found',
  components: 'Connected components',
  totalSS: 'Total SS',
  lowerSums: 'Lower bound sums',
  upperSums: 'Upper bound sums',
  tests: 'Tests',
  fdr: 'FDR cutoff',
  significant: 'FDR significant',
  bonferroni: 'Bonferroni cutoff',
  kl: 'KL divergence',
  rank: 'Rank correlation',
  stress: 'Stress value',
  overlap: '5-neighbor overlap',
  iterations: 'Iterations',
  sizes: 'Group sizes',
  within: 'Within SS',
  ncut: 'Normalized cut',
  eigenvalues: 'Eigenvalues',
  isolates: 'Isolates',
  withinSS: 'Within SS',
  betweenRatio: 'Between / total SS',
  initialSS: 'Initial SS',
  moves: 'Moves',
  总体率: 'Pooled rate',
  县均值: 'Mean rate',
  断点: 'Breaks',
  上升: 'Increased',
  下降: 'Decreased',
  持平: 'Unchanged',
  平均变化: 'Mean change',
  有向边: 'Directed links',
  邻居均值: 'Spatial lags',
  正向: 'X vs lag Y',
  反向: 'Y vs lag X',
  对数: 'Pairs',
  相关: 'Correlation',
  局部乘积: 'Local products',
  无向边: 'Joins',
  最大值: 'Maximum',
  keys: 'Highest rows',
  核心点: 'Core points',
  分组人数: 'Cluster sizes',
  未分组: 'Unassigned',
  原始: 'Unadjusted',
  校正后: 'Bonferroni',
  '最小可达 p': 'Minimum p',
  均值: 'Means',
  标准差: 'Sample SDs',
  总平方和: 'Total SS',
  特征值: 'Eigenvalues',
  第一主成分占比: 'PC1 variance share',
  迹: 'Trace',
  前两行距离: 'First pair distance',
  '重构误差低于 1e-10': 'Error < 1e−10',
  困惑度: 'Perplexity',
  代表行: 'Medoids',
  切边: 'Cut edges',
  连通块: 'Components',
  最大块: 'Largest sizes',
  组人数: 'Region sizes',
  可行移动: 'Feasible moves',
  最佳行: 'Best row',
  平方和降幅: 'SS reduction',
  分歧对: 'Disagreements',
  '局部 Geary': 'Local Geary',
};
const fmt = (x: number) => (x == null ? '—' : typeof x === 'number' ? String(+x.toPrecision(11)) : String(x));
export const mode = (e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) =>
  e.altKey ? 'subtract' : e.shiftKey ? 'add' : e.metaKey || e.ctrlKey ? 'toggle' : 'replace';
const colors = [
  '#e5f2f3',
  '#acdadd',
  '#69b8c1',
  '#318999',
  '#235076',
  '#66549a',
  '#923c68',
  '#a62b4b',
  '#601830',
];
export const style = `
.atool,.atool *{box-sizing:border-box;-webkit-app-region:no-drag}
.atool{height:100%;min-height:380px;display:grid;grid-template-columns:220px minmax(0,1fr);background:#f5f8fa;color:#17354d;font:13px/1.4 system-ui;font-variant-numeric:tabular-nums}
.atool form,.atool article{display:block;overflow:auto;padding:18px;margin:0;min-width:0}
.atool form{background:white;border-right:1px solid #d7e2ea}
.atool h2{font-size:19px;line-height:1.2;margin:5px 0 14px;letter-spacing:-.4px}
.atool small{color:#307680;font-weight:650;letter-spacing:.5px}
.atool p{font-size:12px;margin:9px 0;color:#4d6273}
.atool fieldset{border:0;padding:0;margin:0;min-width:0}
.atool label{display:block;margin-bottom:10px;color:#496275;font-size:12px;font-weight:550}
.atool input,.atool select,.atool button{border:1px solid #cbdbe3;color:#193e58;background:white;font:inherit;border-radius:6px;padding:6px 9px;min-height:30px}
.atool input,.atool select{width:100%;margin-top:4px;font-size:13px}
.atool button{cursor:pointer}.atool button:hover{border-color:#14838a;color:#086469;background:#edfafa}
.atool button:disabled{opacity:.55;cursor:default}.atool form button[type=submit]{background:#007575;color:white;border-color:#006c6c;min-width:84px;margin-right:6px;font-weight:600}
.atool .astatus,.atool .abar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0 0 12px}
.atool .astatus{justify-content:space-between;border-bottom:1px solid #d6e4eb;padding-bottom:10px}
.atool .asummary{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(175px,100%),1fr));gap:8px;margin:0 0 14px}
.atool .asummary div{border:1px solid #d4e3ea;border-radius:8px;padding:11px;background:white;overflow-wrap:anywhere}
.atool .region-divider{display:block;padding-top:12px;border-top:1px solid #c5d6df;font-size:14px;color:#17354d;margin:15px 0 10px}
.atool .region-audit{margin:12px 0;padding:10px;border:1px solid #bbd0d8;background:white;border-radius:8px;overflow:auto}
.atool .region-audit summary{cursor:pointer;color:#006c6c;font-weight:600}
.atool .region-audit table{border-collapse:collapse;width:100%;margin-top:8px;font-size:12px;text-align:right}
.atool .region-audit td,.atool .region-audit th{padding:4px 8px;border-top:1px solid #dfebef}
.atool .region-audit td strong{color:#b14418}
.atool .region-audit button[aria-pressed=true]{border-color:#b75a06;background:#fff1dc}
.atool dt{font-size:12px;color:#506c81}.atool dd{font-weight:600;font-size:15px;margin:4px 0 0}
.atool .aplot{background:white;border:1px solid #d4e3ea;border-radius:9px;padding:10px;margin:10px 0}
.atool svg{display:block;width:100%;max-height:285px;touch-action:none;cursor:crosshair}
.atool form label[hidden]{display:none}
.atool.rate-setup{grid-template-columns:minmax(0,580px);justify-content:center;padding:10px;grid-template-rows:minmax(0,1fr)}
.atool.rate-setup>article{display:none}
.atool.rate-setup>form{border:1px solid #d7e2ea;border-radius:9px;align-self:center;max-height:100%}
.atool [data-rate-revise]{width:min(540px,94vw);max-height:94vh;padding:0;border:1px solid #b6c8d6;border-radius:10px}
.atool [data-rate-revise]::backdrop{background:#142f4933}
.atool [data-rate-revise] form{border:0}
.atool [data-rate-revise] [role=alert]{color:#982920}
.atool.rate-setup .rate-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.atool.rate-setup .rate-head h2{margin:0}
.atool.rate-setup .rate-head small{color:#526b7d}
.atool.rate-setup fieldset{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:12px}
.atool.rate-setup fieldset>*{grid-column:1/-1}
.atool.rate-setup fieldset>label:has(input[data-setting]){grid-column:auto}
.atool.rate-setup .rate-actions{display:flex;justify-content:flex-end;gap:7px}
.atool.rate-setup .rate-actions button[type=submit]{margin:0;order:2}
.atool.rate-setup [role=alert]{color:#982920}
.atool .rate-variables{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.atool .rate-variables label{text-align:center}
.atool .rate-variables .rate-choice label{display:grid;grid-template-columns:minmax(0,1fr);gap:5px}
.atool .rate-variables .rate-choice label+label{grid-template-columns:auto minmax(0,1fr);align-items:center}
.atool .rate-variables .rate-choice select[size]{height:clamp(110px,28vh,230px);width:100%;text-align:left}
.atool .rate-variables select{padding:3px;overflow:auto}
.atool .rate-variables option{padding:4px 6px;border-radius:3px}
.atool .rate-variables option:checked{background:#08796f;color:white}
.atool .region-overview{display:grid;grid-template-columns:minmax(0,1fr) minmax(154px,26%);gap:10px;align-items:stretch;margin-bottom:10px}
.atool .region-overview .aplot{padding:4px;margin:0;min-width:0}
.atool .region-overview svg{height:clamp(304px,56vh,540px);max-height:none}
.atool .region-overview .abar{align-content:start;display:grid;grid-template-columns:1fr;gap:3px;overflow:auto;max-height:clamp(310px,56vh,548px);margin:0}
.atool .region-overview button{text-align:left;display:flex;align-items:center;padding:3px 4px;gap:4px;min-height:27px}
.atool .region-overview button span{flex:1}
.atool .region-overview button i{border-radius:2px}
.atool .zone-results .asummary{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}
.atool .zone-results .asummary div{padding:5px 9px;flex:auto}
.atool .zone-results dd{font-size:13px;margin:1px 0 0}
.atool .zone-results details>summary{cursor:pointer;font-weight:600;color:#006c6c}
.atool .zone-results .astatus{margin-bottom:8px;padding-bottom:7px}
.atool .zone-results{container-type:inline-size;padding:12px}
@container (max-width:520px){
  .atool .region-overview{grid-template-columns:1fr}
  .atool .region-overview .abar{grid-template-columns:repeat(auto-fit,minmax(120px,1fr));max-height:140px}
}
.atool .alist{display:grid;grid-template-columns:repeat(auto-fill,minmax(141px,1fr));gap:5px}
.atool .alist button{display:flex;justify-content:space-between;font-size:12px;gap:6px}
.atool [aria-pressed=true]{background:#fff1df;color:#913900;border-color:#e98b52}
.atool [role=alert]{color:#963417;background:#fff4eb;padding:10px;border-radius:8px}
.atool [data-distances] table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
.atool [data-distances] :is(td,th){text-align:right;padding:5px 9px;white-space:nowrap;border-bottom:1px solid #a0b5c433}
.atool .cluster-map-grid{display:grid;grid-template-columns:minmax(110px,22%) minmax(0,1fr);gap:8px;align-items:center}
.atool .cluster-map-grid>.abar{display:grid;grid-template-columns:1fr;overflow:auto;max-height:400px}
.atool .cluster-map-grid>.abar button{text-align:left;white-space:normal}
.atool .cluster-map-grid .aplot{min-width:0}
.atool .cluster-map-grid svg{width:100%;max-height:none}
.atool .akey{display:inline-block;height:10px;width:13px;margin:0 5px;background:var(--swatch)}
`;
function range(a: number[]) {
  let min = Infinity,
    max = -Infinity;
  for (const v of a)
    if (Number.isFinite(v)) {
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  return [min, max];
}

function Scatter({ coords, keys, selected, onSelect, axis, categories, pointColors, onPreview, onCancel, weights }: {
  coords: number[][];
  keys: string[];
  selected: Set<number>;
  onSelect: SelectSlots;
  axis: string;
  categories?: number[]|null;
  pointColors: string[] | undefined;
  onPreview: SelectSlots;
  onCancel: () => void;
  weights?: Omit<React.ComponentProps<typeof EmbeddingWeights>, 'keys' | 'children'>;
}) {
  const positions = useMemo(() => {
    const [a, b] = range(coords.map((p: number[]) => p[0])),
      [c, d] = range(coords.map((p: number[]) => p[1]));
    return coords.map(([x, y]: number[]) => [
      35 + ((x - a) / (b - a || 1)) * 430,
      240 - ((y - c) / (d - c || 1)) * 215,
    ]);
  }, [coords]);
  const brush = useBrush(
    positions,
    ([l, t, r, b]: number[]) => positions.flatMap(([x, y]: number[], i: number) => (x >= l && x <= r && y >= t && y <= b ? [i] : [])),
    { onSelect, onPreview, onCancel },
    ([x, y]: number[]) => {
      let best = 25,
        slot = null;
      positions.forEach(([u, v]: number[], i: number) => {
        const d = (x - u) ** 2 + (y - v) ** 2;
        if (d < best) {
          best = d;
          slot = i;
        }
      });
      return slot == null ? [] : [slot];
    }
  );
  const plot = (
    <svg data-scatter="" viewBox="0 0 500 268" aria-label={axis} {...brush.bind}>
      <path d="M25 15V247H475" fill="none" stroke="#94aab8" />
      <text x="250" y="264" fontSize="11" fill="#536c7a" textAnchor="middle">
        {axis}
      </text>
      {positions.map(([x, y]: number[], i: number) => (
        <circle
          key={i}
          data-slot={i}
          data-coordinate={coords[i].join(',')}
          cx={x}
          cy={y}
          r={selected.has(i) ? 5 : coords.length > 1500 ? 1.15 : 3.2}
          fill={
            selected.has(i)
              ? '#ff6313'
              : pointColors ? pointColors[i] : categories
              ? colors[(categories[i] || 0) % colors.length]
              : '#217888'
          }
          opacity={selected.size && !selected.has(i) ? 0.4 : 0.94}
        >
          <title>
            {keys[i]} · {coords![i].map(fmt).join(', ')}
          </title>
        </circle>
      ))}
      {brush.overlay}
    </svg>
  );
  return weights && keys.length<=5000 ? <EmbeddingWeights {...weights} keys={keys}>{plot}</EmbeddingWeights> : plot;
}

export function rateShapes(geometry: StudyGeometry[]){
  const rings = geometry.map((g: StudyGeometry) => (g?.type === 'MultiPolygon' ? g.coordinates.flat() : []));
  const points = rings.flat(2).concat(geometry.filter(g=>g?.type==='Point').map(g=>g.coordinates));
  const [w, e] = range(points.map((p: number[]) => p[0])),
    [s, n] = range(points.map((p: number[]) => p[1]));
  const ratio = Math.cos(((n + s) * Math.PI) / 360);
  const width = e-w || n-s || 1;
  const height = n-s || width;
  const h = Math.max(1, (480 * height) / (width * ratio));
  const project=([x,y]: number[])=>[e===w?240:(x-w)/width*480,s===n?h/2:(n-y)/height*h];
  return {
    h,project,
    paths: rings.map((parts: number[][][],i) => {
      const g=geometry[i];
      if (g?.type==='Point') {
        const [x,y]=project(g.coordinates);
        return 'M'+x+','+(y-4)+'L'+(x+4)+','+y+'L'+x+','+(y+4)+'L'+(x-4)+','+y+'Z';
      }
      return (
      parts
        .map(
          (r: number[][]) =>
            'M' +
            r
              .map((p: number[])=>project(p).map(v=>v.toFixed(2)).join(','))
              .join('L') +
            'Z'
        )
        .join('')
      );
    }),
  };
}

export function RateMap({ data, result, fields, selected, onSelect, onPreview, onCancel, network, viewport }: {
  data:Pick<AnalysisToolData,'keys'|'geometry'>;
  result: Pick<AnalysisToolAnalysisResult,'values'|'neighbors'> & Partial<Pick<AnalysisToolAnalysisResult,'map'|'periods'>> & {metrics:{'断点'?:number[]}};
  fields: string[];
  selected: Set<number>;
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  network?: AnalysisToolNetwork;
  viewport?: AnalysisToolViewport | null;
}) {
  const [step, move] = useState(2),
    [playing, play] = useState(false);
  const pair = result.periods;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => move((t) => 1 - t), 1100);
    return () => clearInterval(timer);
  }, [playing]);
  const shapes=useMemo(()=>viewport??rateShapes(data.geometry),[viewport,data.geometry]);
  const brush = useMapBrush(shapes.paths, { onSelect, onPreview, onCancel });
  if (!shapes.paths.some(Boolean)) return null;
  const values = pair && step < 2 ? pair[step] : result.values;
  const [lo, hi] = range(pair && step < 2 ? pair.flat() : values);
  const breaks =
    result.metrics['断点'] || (step === 2 ? [0] : [1, 2, 3].map((i) => lo + (i * (hi - lo)) / 4));
  const fill = (v: number,i?: number) =>
    result.map ? result.map.legend[result.map.classes[i!]].color :
    v == null
      ? '#e6e9ec'
      : pair && step === 2
      ? v === 0
        ? '#ddd'
        : v < 0
        ? '#3c739c'
        : '#a34870'
      : colors[Math.min(colors.length-1,breaks.filter((b: number) => v > b).length)];
  return (
    <div className="aplot">
      {pair && (
        <div className="abar">
          {[fields[0], fields[2], 'Change'].map((x, i) => (
            <button
              key={i}
              data-period={i}
              aria-pressed={step === i}
              onClick={() => {
                move(i);
                play(false);
              }}
            >
              {x}
            </button>
          ))}
          <button
            onClick={() => {
              if (step === 2) move(0);
              play(!playing);
            }}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      )}
      <svg {...brush.bind} data-rate-map="" viewBox={`-5 -5 490 ${shapes.h + 10}`}>
        {!network?.graph && result.neighbors && data.geometry.every((g: StudyGeometry)=>g?.type==='Point') && <g stroke="#265473" opacity=".4" pointerEvents="none">
          {result.neighbors.map((row: number[],i: number)=>row.map((j: number)=>{
            const from=shapes.paths[i].split('L')[0], to=shapes.paths[j].split('L')[0];
            return <path transform="translate(0 4)" key={i+'-'+j} d={from+'L'+to.slice(1)}/>;
          }))}
        </g>}
        {shapes.paths.map(
          (d: string, i: number) =>
            d && (
              <path
                key={i}
                d={d}
                fillRule="evenodd"
                data-slot={i}
                data-value={values[i]}
                data-class={result.map?.classes[i]}
                data-selected={selected.has(i)}
                {...graphMark(network?.graph,i,selected,{stroke:'#fff',strokeWidth:.65,
                  opacity:selected.size&&!selected.has(i)?.28:1,fill:fill(values[i],i)})}
                onPointerMove={()=>network?.inspect?.(i)} onPointerLeave={()=>network?.inspect?.(null)}
                onClick={(e) => onSelect([i], mode(e))}
              >
                <title>
                  {data.keys[i]} · {fmt(values[i])}
                </title>
              </path>
            )
        )}
        {network?.graph?.artwork}
        {brush.overlay}
      </svg>
      {!result.map && <p>
        {pair && step === 2
          ? ['Decrease', 'Unchanged', 'Increase'].map((x, i) => (
              <span key={x}>
                <i className="akey" style={{ '--swatch': fill(i - 1) }} />
                {x}
              </span>
            ))
          : [...breaks, hi].map((b, i) => (
              <span key={i}>
                <i className="akey" style={{ '--swatch': colors[Math.min(colors.length-1,i)] }} />≤ {+b.toFixed(4)}{' '}
              </span>
            ))}
      </p>}
    </div>
  );
}

function needsWeights(kind: string){
  return kind==='spatialrate'||kind==='spatialeb';
}

function NoWeights({close}: { close: () => void }){
  const ref=React.useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog ref={ref} className="missing-weights" aria-labelledby="weights-required" onCancel={close}
    style={{maxWidth:'min(380px,85vw)',border:'1px solid #bfccd6',borderRadius:10,color:'#173f60',padding:20}}>
    <strong id="weights-required">No Weights Found</strong>
    <p>Use Tools → Weights Manager to create or load spatial weights first.</p>
    <button type="button" autoFocus onClick={close}>OK</button>
  </dialog>;
}

export function AnalysisTool(props: AnalysisToolProps) {
  const [method,setMethod]=useState<AnalysisToolMethod | null>(null);
  const kind=method?.id ?? props.kind;
  // Existing project views and explicit automation recipes may use implicit Queen.
  if(!method&&!props.view&&needsWeights(kind)&&!props.activeWeights)
    return <NoWeights close={props.onClose}/>;
  return <AnalysisPanel key={kind} {...props as React.ComponentProps<typeof AnalysisPanel>} kind={kind} title={method?commands.Rates[kind as keyof typeof commands.Rates]:props.title} rateSetup={method}
    switchRate={setMethod}/>;
}

function AnalysisPanel({ time, owner, rateState, pcaLog, epoch, kind, view, initialFit, record, title, activeWeights, weightNames, data, run, onSelect, selected, onClose, onPreview, onCancel, switchRate, rateSetup }: {
  time: AnalysisToolTime;
  owner: number;
  rateState:React.ComponentProps<typeof RateResult>['rateState'];
  pcaLog: PcaLog;
  epoch: number|string;
  kind: string;
  view: AnalysisToolView;
  initialFit: AnalysisToolAnalysisResult;
  record: RecordView;
  title: string;
  activeWeights: string;
  weightNames: string[];
  data: AnalysisToolData;
  run: RunModel;
  onSelect: SelectSlots;
  selected: number[];
  onClose: () => void;
  onPreview: SelectSlots;
  onCancel: () => void;
  switchRate: (value: AnalysisToolMethod) => void;
  rateSetup: AnalysisToolRateSetup | null;
}) {
  // A right-click method change starts a new form. A previous fit may still
  // arrive with a selection update while the old map is closing.
  const t=usePlotText(),night=useDark();
  const saved=!rateSetup&&view?.kind===kind&&methods.includes(kind)?view.options:null;
  const restored=saved?splitAnalysis(kind,saved):null;
  const smooth = Object.hasOwn(commands.Rates, kind) && kind !== 'rate' && kind !== 'change';
  const extra = Object.hasOwn(advanced, kind);
  const regions = ['spectral', 'azp', 'maxp', 'pam', 'inference'].includes(kind);
  const config = extra
      ? advanced[kind as keyof typeof advanced]
      : smooth
      ? {
          ...tools.rate,
          options: kind === 'risk' ? { classes: 6, scale: 1 } : tools.rate.options,
          value: title,
          note:
            kind === 'risk'
              ? 'Observed / expected events. A value of one matches the pooled rate.'
              : kind === 'eb'
              ? 'Shrink each raw rate toward the pooled rate.'
              : 'The focal area and neighbors each count once. To apply inverse or kernel values, divide spatial lags of the event and base variables in Calculator.',
        }
      : tools[kind as keyof typeof tools],
    columns = Object.keys(data.columns);
  const pca = kind==='pca', mds=kind==='mds', embedding=pca||mds;
  const tsne=kind==='tsne';
  const [graphSlot,setGraphSlot]=useState(saved?.graphRow?String(saved.graphRow-1):'');
  const [modeChoice,setModeChoice]=useState(saved?.modeSolver??'');
  const spectral=kind==='spectral', spirals=spectral && isSpirals(data);
  const zoning=kind==='azp'||kind==='maxp';
  const ceara=zoning&&cearaExample(data)&&columns.includes('pop');
  const azExample=zoning && data.name==='Arizona14' && ['ue90','PO90','INITIAL'].every(f=>columns.includes(f));
  const [schc,setSchc]=useState(saved?.initialSchc??false);
  const medoid=kind==='pam';
  const classicMap=medoid||spectral||zoning;
  const clusterReport=React.useRef<HTMLElement>(null);
  const publication=React.useRef<AnalysisToolPublication>(null);
  const clusterOutput=useState('CL');
  const pamSample=kind==='pam' && sdohFields.every(c=>columns.includes(c));
  const [pam,setPam]=useState<AnalysisToolPam>(()=>kind==='pam'&&restored?restored.settings as AnalysisToolPam:pamDefaults(pamSample));
  const centroids=kind==='pam' && !!pam.centroid;
  const multiple=embedding || (extra && kind!=='inference' && !centroids);
  const minimum=embedding||tsne?2:1;
  const [pickerKey,resetPicker]=useState(0);
  const banks=bank2013;
  const chapter=(embedding || tsne) && banks.every(f=>columns.includes(f));
  const [referenceRate,setReferenceRate]=useState(saved?.referenceRate||'');
  const isRate=smooth || kind==='rate';
  const [summary,setSummary]=useState(!isRate && !embedding);
  const localRate=needsWeights(kind);
  const [missingWeights,warnWeights]=useState(false);
  const [weightsName,pickWeights]=useState(saved?.weightsName??rateSetup?.weightsName??activeWeights??'');
  const examples=isRate ? rateCases(columns,kind) : [];
  const initialTheme='geoquantile';
  const [classification,setClassification]=useState(saved?.classification??rateSetup?.classification??initialTheme);
  const [solver,setSolver]=useState(saved?.naturalBreaks??rateSetup?.solver??(saved?.classification==='geojenks'?'exact':'classic'));
  const naturalBreaks=isRate&&kind!=='risk'&&classification==='geojenks'?solver:undefined;
  const [rateScheme,setScheme]=useState(saved?.definition);
  const definition=rateScheme&&classification==='custom:'+rateScheme.title?rateScheme:undefined;
  const fixedClasses=!!definition||kind==='risk'||['box15','box30','stddev','percentile','unique'].includes(classification);
  const example=(embedding||tsne)&&(chapter?banks:sdohFields.every(c=>columns.includes(c))?sdohFields:null);
  const init = () => {
    if(embedding||tsne||medoid)return [];
    if (examples.length) return examples[0].x;
    if (chapter) return banks;
    if(spectral)return spirals?['x','y']:[];
    if (ceara) return cearaFields;
    if (azExample) return ['ue90'];
    if (zoning) return [];
    if (!extra) return config.x.map((x, i) => (columns.includes(x) ? x : columns[i % columns.length]));
    const cols = config.x.filter((x) => columns.includes(x));
    return [...new Set([...cols, ...columns])].slice(0, config.x.length);
  };
  const defaults = () =>
    ceara ? zoningDefaults(kind,config.options,data) :
    azExample ? {...config.options,seed:123456789,...(kind==='azp'?{initialField:'INITIAL',k:4}:
      {boundField:'PO90',bound:250000,minSize:1,starts:99,iterations:1})} :
    kind==='maxp'?{...config.options,starts:99,iterations:1,seed:123456789}:
    isRate ? {classes:kind==='risk'?6:4,scale:1} :
    Object.fromEntries(
      Object.entries(spectral ? {...config.options,...spectralDefaults(data.keys.length,spirals?2:0),k:spirals?2:''} : medoid ? {...config.options,k:pamSample?8:'',distance:'manhattan'} : tsne ? {...config.options,...snePresets[0].params,perplexity:snePerplexity(data.keys.length),seed:readRandomization(window).seed} : config.options).map(([k, v]) => [
        k,
        k === 'keys' && typeof v==='string' && !v.split(', ').every((s) => data.keys.includes(s))
          ? data.keys.slice(0, v.split(', ').length).join(', ')
          : v,
      ])
    );
  const [fields, setFields] = useState(()=>saved&&view.fields.length?view.fields:rateSetup?.fields??init()),
    [params, setParams] = useState<AnalysisToolRateSetup['params']>(()=>restored&&Object.keys(restored.params).length?restored.params:rateSetup?.params??defaults());
  const labelFor=(f: string)=>periodLabel(time,f);
  const inputLabels=fields.map(labelFor);
  // Rates is a change of method within the current map. Keep the event,
  // base and classification, even while displaying the fixed SMR bands.
  const [revising,revise]=useState(false),[rateVersion,renew]=useState(0);
  const [rateSync,setRateSync]=useState(()=>saved?.syncFields??rateSetup?.syncFields??[true,true]);
  const timedRate=isRate&&fields.some((f: string)=>groupOf(time,f));
  const ratePeriods: AnalysisToolRatePeriods | null=timedRate?parallelPeriods(time,fields,rateSync):null;
  const [failedPeriod,setFailedPeriod]=useState<number>();
  const lastRateTime=React.useRef(time?.index);
  function applyRate(next: string[],options: AnalysisToolOptions,fit: AnalysisToolAnalysisResult){
    setFailedPeriod(undefined);
    setFields(next);
    setClassification(options.classification);
    setScheme(options.definition);
    setParams({scale:options.scale,classes:options.classes});
    setSolver(options.naturalBreaks??'classic');
    if(localRate)pickWeights(options.weightsName);
    setReferenceRate('');
    show(fit);go(0);fail('');renew(n=>n+1);revise(false);
  }
  function changeRate(id: string){
    if(id===kind){revise(true);return}
    if(needsWeights(id)&&!activeWeights){warnWeights(true);return}
    record?.(null,null);
    switchRate({id,fields,syncFields:rateSync,mapGraph:network.settings,classification:definition?'geoquantile':classification,solver,
      params:definition?{...params,classes:4}:params,weightsName:weightsName||activeWeights||''});
  }
  const rawOptions={classification,definition,naturalBreaks,scale:Number(params.scale??1),
    classes:['box15','box30','stddev','percentile'].includes(classification)?6:
      classification==='unique'?5:Number(params.classes??6)};
  const [answerData, show] = useState<AnalysisToolAnalysisResult | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const result=useMemo(()=>rateAppearance(answerData,naturalBreaks),[answerData,naturalBreaks]);
  const [page, go] = useState(0);
  // A seek is a single new fit. Keep the prior field names, map and
  // values together until Rust has returned every rate for this frame.
  useEffect(()=>{
    if(!isRate||lastRateTime.current===time?.index)return;
    if(busy||revising)return;
    const period=time?.index;
    const next=ratePeriods?.fields;
    if(!result?.map||!next||next.every((f: string,i: number)=>f===fields[i])){
      lastRateTime.current=period;
      setFailedPeriod(undefined);
      return;
    }
    let live=true;
    const options=analysisOptions(kind,next,{...rawOptions,weightsName});
    async function refresh(){
      try{
        if(!options||!next)throw Error('Check rate settings.');
        const fit=await run(analysisSpec({kind,fields:next,options})) as AnalysisToolAnalysisResult;
        if(!live)return;
        if(fit.values.length!==data.keys.length)throw Error('Row count changed');
        lastRateTime.current=period;
        setFields(next);show(typeof options.weightsName==='string'&&options.weightsName?{...fit,weightsName:options.weightsName}:fit);
        setFailedPeriod(undefined);go(0);renew(n=>n+1);
      }catch{
        if(live){lastRateTime.current=period;setFailedPeriod(period)}
      }
    }
    refresh();
    return ()=>{live=false};
  },[time?.index,rateSync,busy,revising,result,fields]);
  const [pcaOptions,setPcaOptions]=useState<{solver:string;transform:string}>(pca&&restored?restored.settings as {solver:string;transform:string}:{solver:'SVD',transform:'z'});
  const [axes,chooseAxes]=useState(saved?.axes??[0,1]);
  const [angles,setAngles]=useState(saved?.angles??[0,0]);
  const [reverse,setReverse]=useState(saved?.reverse??false);
  const [mdsOptions,setMdsOptions]=useState<React.ComponentProps<typeof MdsSettings>['options']>(()=>
    mds&&restored?mdsSettings(restored.settings):mdsDefaults);
  const initialSne={localFit:chapter,neighbors:6,ties:'first'};
  const [sne,setSne]=useState<AnalysisToolSne>(tsne&&restored?restored.settings as AnalysisToolSne:initialSne);
  const [searchSettings,updateSearch]=useState<{seeded:boolean; trace?:boolean; serial?:boolean; growth?:boolean}>(()=>({seeded:zoning||(!tsne&&!classicMap)||!!saved||readRandomization(window).fixed,trace:saved?.searchTrace??ceara,serial:saved?.serialSa??false,growth:saved?.inspectGrowth??false}));
  const [frameIndex,seekFrame]=useState<number | null>(null);
  const pauseReplay=React.useRef<() => void>(null);
  const task=useSneRun(run,epoch+'/'+owner);
  const frames=tsne?result?.frames:null;
  const index=frameIndex??(frames?.length??0)-1;
  const frame=frames?.[index];
  const rank=frame&&index===frames.length-1?result!.metrics.rank:frame?.rank;
  function openFrame(fit: AnalysisToolAnalysisResult,iteration?: number){
    const at=fit.frames.findIndex((f: AnalysisToolFrameItem)=>f.iteration===iteration);
    seekFrame(at>=0?at:null);
  }
  const [categoryName,setCategory]=useState(saved?.colorField??'');
  const intFields=useMemo(()=>mds||tsne?columns.filter(c=>data.columns[c].every(Number.isInteger)):[],[mds,tsne,data]);
  const svg=React.useRef<SVGSVGElement>(null),openWeights=React.useRef<() => void>(null);
  const [prompt,setPrompt]=useState(false);
  const [axisNames,setAxisNames]=useState(saved?.axisNames);
  const axisLabels=mds&&axisNames&&!angles.some(Boolean)?axes.map((i: number)=>axisNames[i]||'V'+(i+1)):
    tsne&&axisNames&&frame?.iteration===sne.axisIteration?axes.map((i: number)=>axisNames[i]||'V'+(i+1)+'tsne'):null;
  const [precision,setPrecision]=useState('');
  const [plotStyle,setPlotStyle]=useState<EmbeddingPlotStyle>(()=>Object.fromEntries(['point','background','shape','origin','fixed','showStats','axisDigits','displayDigits','axisFixed','displayFixed','standard','status']
    .filter(k=>saved?.[k]!==undefined).map(k=>[k,saved![k]])));
  const category=useMemo(()=>grouped(data,categoryName),[data,categoryName]);
  const [dimension, mapDimension] = useState(-1);
  const active = new Set(selected);
  const viewport=useMemo(()=>isRate&&result?.map?rateShapes(data.geometry):null,[isRate,!!result?.map,data.geometry]);
  const network=useMapGraph({saved:saved?.mapGraph??rateSetup?.mapGraph,run,epoch,
    activeWeights:result?.weightsName||activeWeights,weightNames,selected,project:viewport?.project});
  const graphKey=JSON.stringify(network.summary);
  useEffect(()=>{
    if(!saved)return;
    if(!autoRestore(view,data)||saved.weightsName&&!weightNames?.includes(saved.weightsName)){
      fail('Review the saved fields, weights and settings, then press Run.');return;
    }
    let live=true;
    function accept(fit: AnalysisToolAnalysisResult){
      if(!live)return;
      if(pca)rememberPca(pcaLog,inputLabels,pcaOptions,fit.pca);
      if(tsne)openFrame(fit,saved!.captureIteration);
      if(zoning)fit={...fit,searchOptions:analysisSpec(view as Parameters<typeof analysisSpec>[0]).options};
      show(saved!.weightsName?{...fit,weightsName:saved!.weightsName}:fit);
    }
    if(initialFit)accept(initialFit);
    else {
      wait(true);
      (tsne?task.fit:run)(analysisSpec(view as Parameters<typeof analysisSpec>[0])).then(answer=>accept(answer as AnalysisToolAnalysisResult),e=>{if(live)fail(e.message)}).finally(()=>{if(live)wait(false)});
    }
    return ()=>{live=false};
  },[]);
  const clear = () => {
    if(result&&methods.includes(kind))record?.(null,null);
    if(isRate){setReferenceRate('');setFailedPeriod(undefined)}
    mapDimension(-1);
    if (embedding) chooseAxes([0,1]);
    if (tsne) {seekFrame(null);setAxisNames(undefined)}
    if (mds) {setAngles([0,0]);setAxisNames(undefined)}
    if (pca) setReverse(false);
    show(null);
    go(0);
    fail('');
  };
  const incomplete=multiple && fields.length<minimum||isRate&&fields[0]===fields[1];
  async function openCentroids(){
    try{
      await run({model:'open_centroids',fields:centroids?[]:fields,
        k:params.k?+params.k:undefined,transform:params.transform,
        ...(medoid?{seed:+pam.seed,epsg:pam.centroid}:
          {neighbors:+params.neighbors,seed:+params.seed,starts:+params.starts,iterations:+params.iterations})});
    }catch(e){fail(t(errorMessage(e)))}
  }
  function selectFields(next: string[]){
    clear();
    if(mds && next.length<3 && mdsOptions.dimensions===3)setMdsOptions({...mdsOptions,dimensions:2});
    if(spectral&&+params.sigma===spectralDefaults(data.keys.length,fields.length).sigma)
      setParams({...params,sigma:spectralDefaults(data.keys.length,next.length).sigma});
    setFields(next);
  }
  async function compute(e: React.SyntheticEvent | null,swaps: number[][]=[],captureIteration?: number) {
    e?.preventDefault();
    if (busy || incomplete) return;
    const publish=(e?.nativeEvent as SubmitEvent | undefined)?.submitter?.id==='analysis-publish'&&classicMap;
    clear();
    if(tsne&&captureIteration)setAxisNames(axisNames);
    wait(true);
    const options: LegacyRecord = extra
      ? optionsForRun(params)
      : Object.fromEntries(
          Object.entries<unknown>(params).map(([k, v]) => [
            k,
            k === 'keys' ? (v as string).split(',').map((s: string) => s.trim()) : Number(v),
          ])
        );
    if (kind==='risk') {
      options.scale=1;
      options.classes=6;
    } else if (isRate) {
      options.classification=classification;
      if(naturalBreaks)options.naturalBreaks=naturalBreaks;
      if(definition)Object.assign(options,{definition,classes:definition.colors.length});
      else if (fixedClasses) options.classes=classification==='unique'?5:6;
    }
    try {
      if(tsne){
        if((options.perplexity as number)<1||(options.perplexity as number)>Math.floor((data.keys.length-1)/3))
          throw Error('Perplexity must be between 1 and floor((rows − 1) / 3).');
        if(captureIteration){
          options.captureIteration=captureIteration;
          if(result && result.metrics.iterations<Number(options.iterations))options.stopIteration=result!.metrics.iterations;
        }
        else if(!searchSettings.seeded){
          options.seed=randomSeed();
          setParams(p=>({...p,seed:Number(options.seed)}));
        }
      }
      if(spectral&&!searchSettings.seeded){
        options.seed=randomSeed();setParams(p=>({...p,seed:Number(options.seed)}));
      }
      let medoidOptions=pam;
      if(medoid&&!searchSettings.seeded){
        medoidOptions={...pam,seed:randomSeed()};
        setPam(medoidOptions);
      }
      const useSaved=localRate && weightsName;
      const zoneOptions=kind==='azp'?prepareSearchOptions(options as AzpSearchOpts,data.keys.length,params,schc,searchSettings):
        kind==='maxp'?{...options,statistics:true,seed:searchSettings.seeded?options.seed:randomSeed(),
          inspectGrowth:!!searchSettings.growth,serialSa:!!searchSettings.serial&&params.search==='sa'}:null;
      if(zoneOptions&&!searchSettings.seeded)setParams(p=>({...p,seed:Number(zoneOptions.seed)}));
      const answer = (pca
        ? await runModel(run,{model:'cluster_tool',method:'pca',x:fields,options:pcaOptions})
        : await (tsne?task.fit:run)(useSaved ? {
        model:'weights22',options:{action:'transform',name:weightsName,
          params:{...options,op:kind,x:fields[0],y:fields[1]}}
      } : {
        model: config.id.startsWith('1.') ? 'spatial_tool' : 'cluster_tool',
        method: kind,
        x: centroids ? [] : fields,
        options: zoning ? zoneOptions : spectral ? {...options,statistics:true,...spectralModeOptions(modeChoice,options.affinity),...(graphSlot===''?{}:{inspect:+graphSlot})} : kind==='pam' ? {...pamInput(options,medoidOptions),...(swaps.length?{swaps}:{})} : tsne ? sneOptions(options,sne) : mds
          ? {...mdsOptions,neighbors:Number(mdsOptions.neighbors),iterations:Number(mdsOptions.iterations),epsilon:Number(mdsOptions.epsilon)} : options,
      })) as AnalysisToolAnswer;
      if (answer.values && answer.values.length !== data.keys.length) throw Error('Row count changed');
      if(pca)rememberPca(pcaLog,inputLabels,pcaOptions,answer.pca);
      if(tsne)openFrame(answer,captureIteration);
      if(mds)setPrompt(true);
      const displayed=useSaved?{...answer,weightsName}:zoneOptions?{...answer,searchOptions:zoneOptions as AnalysisToolAnalysisResult['searchOptions']}:answer;
      if(publish&&zoning&&answer.metrics.sizes.length>64)fail(t('Unique Values supports up to 64 categories. Save the field without a map.'));
      else if(publish)publication.current={answer:displayed,field:clusterOutput[0]};
      show(displayed);
    } catch (e) {
      fail(errorMessage(e));
    } finally {
      if(!publication.current)wait(false);
    }
  }
  const labels = smooth ? names.rate : names[kind as keyof typeof names] || (fields.length === 1 ? ['Variable'] : ['X', 'Y']);
  const baseCoords = useMemo(
    () =>
      (result?.mds?.third && angles.some(Boolean) ? project3D(result,angles) :
        result?.mds?.third ? result.coordinates.map((p: number[],i: number)=>axes.map((j: number)=>j===2?result.mds.third[i]:p[j])) : result?.pca && (axes[0]!==0 || axes[1]!==1)
        ? result.coordinates.map((pair: number[],i: number)=>axes.map((axis: number)=>axis<2 ? pair[axis] : result.pca.remaining[axis-2][i]))
        : tsne ? frame?.points : result?.coordinates) ||
      (result && kind === 'dbscan' ? data.keys.map((_, i) => fields.map((f: string) => data.columns[f][i])) : null),
    [result, kind, fields, data, axes, angles, frame]
  );
  // Iteration errors precede the update. The final KL is evaluated separately.
  const iterationLog=useMemo(()=>tsne&&result?.trace?[
    t('Final cost')+': '+result.metrics.kl.toFixed(6),
    ...result.trace.slice().reverse().map(({iteration,error}: { iteration: number; error: number })=>t('Iteration')+' '+iteration+' · '+t('Error')+': '+error.toFixed(6))
  ].join('\n'):null,[tsne,result,t]);
  const clusterText=useMemo(()=>zoning&&result&&(result.statistics as ZoningResult['statistics'])?.rawCenters?
    zoningText(data,kind,result as ZoningResult,labelFor,t):medoid&&result?.distances?.groupSS||spectral&&result&&(result.statistics as MedoidSpectralResult['statistics'])?.originalCenters?
    medoidSpectralText(data,fields,(medoid?{...params,...pam}:params) as MedoidSpectralReportOptions,result as MedoidSpectralResult,labelFor,t):null,[result,time,fields,params,pam,t,data]);
  const reports=useMemo(()=>result?.pca?pcaReports(pcaLog,t):null,[result,pcaLog,t]);
  const coords=useMemo(()=>reverse ? reverseVertical(baseCoords!) : baseCoords,[reverse,baseCoords]);
  const displayCoords=useMemo(()=>(mds||tsne)&&plotStyle.standard&&coords && coords.length<=5000?
    embeddingDisplay(coords):coords,[mds,tsne,coords,plotStyle.standard]);
  useEffect(()=>{
    if(!result||!record||!methods.includes(kind))return;
    // Never restore a different recipe for a manually edited or diagnostic fit.
    if(mdsOptions.match||sne.match||sne.inspect!=null){
      record(null,null);return;
    }
    const x=centroids?[]:fields;
    const base:LegacyRecord=extra?optionsForRun(params):{};
    const values=zoning?{...result.searchOptions,...plotStyle}:pca?{...pcaOptions,axes,reverse}:mds?{...mdsOptions,...plotStyle,axes,angles,axisNames,colorField:categoryName,
      iterations:+mdsOptions.iterations,neighbors:+mdsOptions.neighbors,epsilon:+mdsOptions.epsilon}:
      tsne?{...base,...sne,...plotStyle,axisNames,colorField:categoryName,captureIteration:frame!.iteration,
        stopIteration:result.metrics.iterations<Number(base.iterations)?result.metrics.iterations:undefined}:kind==='pam'?{...base,...pam,...plotStyle,samples:+pam.samples!,sampling:+pam.sampling!}:
      spectral?{...base,...plotStyle,graphRow:graphSlot===''?0:+graphSlot+1,
        modeSolver:params.affinity==='gaussian'?'standard':modeChoice||'standard'}:{classification,definition,naturalBreaks,scale:+params.scale,classes:+params.classes,weightsName,referenceRate};
    const recipe=analysisOptions(kind,x,values);
    if(!recipe){record(null,null);return}
    const summary: AnalysisToolSummary=kind==='pam'||spectral||zoning?clusterSummary(data.keys,result.values,result.metrics.sizes):
      {n:data.keys.length,...(pca?{divisor:result.pca.divisor,offsets:result.pca.offsets,scales:result.pca.scales,
        eigenvalues:result.pca.eigenvalues,proportion:result.pca.proportion,
        cumulative:result.pca.cumulative,kaiser:result.pca.kaiser,recommended:result.pca.recommended,reaches95:result.pca.reaches95,
        loadings:result.pca.loadings,squared:result.pca.squared}:{})};
    if(zoning){
      const {initialSS,withinSS,totalSS,betweenRatio,moves,components,lowerSums,upperSums}=result.metrics;
      if(result.growth&&summary.members)summary.members.finalists=result.growth.finalists;
      if(typeof recipe.boundField==='string'&&recipe.boundField&&typeof recipe.bound==='number'){
        const total=populationFloor(data.columns[recipe.boundField],100);
        summary.boundLabel=labelFor(recipe.boundField);
        summary.boundPercent=total>0?100*recipe.bound/total:null;
      }
      if(typeof recipe.upperField==='string'&&recipe.upperField)summary.upperLabel=labelFor(recipe.upperField);
      if(typeof recipe.initialField==='string'&&recipe.initialField)summary.initialLabel=labelFor(recipe.initialField);
      Object.assign(summary,{initialSS,withinSS,totalSS,betweenRatio,moves,components,lowerSums,upperSums,
        centers:result.statistics.centers,rawCenters:result.statistics.rawCenters,clusterWithin:result.statistics.within,seed:recipe.seed,chosen:result.searchTrace?.chosen,
        steps:result.searchTrace?.total,regions:result.groups.length,
        ...(result.growth?{finalists:result.growth.finalists.length,winningIndex:result.growth.best,winningFinalist:result.growth.best+1,constructions:result.growth.counts.length}:{})});
    }
    if(spectral){
      const {within,eigenvalues,ncut,isolates}=result.metrics;
      const g=result.graphRow;
      Object.assign(summary,{...result.statistics,embeddingWithin:within,eigenvalues,ncut,isolates,
        nonUnique:result.statistics.components>result.groups.length,
        ...(g?{graphRow:{row:g.slot+1,key:data.keys[g.slot],degree:g.degrees[g.slot],
          weights:g.weights,laplacian:g.raw,normalized:g.normalized}}:{})});
    }
    if(medoid)Object.assign(summary,{cost:result.metrics.cost,distances:result.distances,
      medoids:result.medoids.map((slot: number,i: number)=>({row:slot+1,key:data.keys[slot],cluster:i+1,
        coordinates:result.coordinatesOfMedoids?.[i]??fields.map((f: string)=>data.columns[f][slot])}))});
    if((mds||tsne)&&coords && coords.length<=5000)summary.plotAxes=embeddingAxes(displayCoords!,plotStyle);
    if(tsne)Object.assign(summary,{...(axisLabels?{axisLabels}:{}),kl:result.metrics.kl,iterations:result.metrics.iterations,
      captureIteration:frame!.iteration,rank:rank??null,finalRank:result.metrics.rank??null,finalOverlap:result.metrics.overlap,frames:frames!.map((f: AnalysisToolFrameItem)=>f.iteration),
      categories:category?.groups.map(g=>({label:g.label,count:g.slots.length}))});
    if(mds)Object.assign(summary,{...(axisLabels?{axisLabels}:{}),...result.metrics,converged:result.mds.converged,
      categories:category?.groups.map(g=>({label:g.label,count:g.slots.length}))});
    if(isRate&&result.map){
      summary.legend=rateLegend(result);
      if(timedRate){
        recipe.syncFields=rateSync;
        summary.missingPeriods=ratePeriods!.missingPeriods;
        summary.conflicts=ratePeriods!.conflicts??[];
        if(failedPeriod!==undefined)summary.failedPeriod=failedPeriod;
      }
      if(network.settings)summary.mapGraph=network.summary;
      if(definition)summary.breaks=definition.breaks;
      if(naturalBreaks){
        summary.breaks=result.metrics['断点'];
        if(naturalBreaks==='classic')summary.naturalSeed=123456789;
      }
      if(data.keys.length<=1000)summary.outputs=rateRows(data.keys,result);
    }else if(!summary.members&&data.keys.length<=1000){
      summary.outputs={keys:data.keys,coordinates:coords,values:result.values};
      if(displayCoords!==coords)summary.outputs!.displayCoordinates=displayCoords;
      if(tsne)summary.outputs!.axes=[0,1].map(k=>coords!.map((p: number[])=>p[k]));
      if(mds)summary.outputs!.axes=Array.from({length:result.mds.dimensions},(_,k)=>
        k===2?result.mds.third:result.coordinates.map((p: number[])=>p[k]));
    }
    if((mds||tsne)&&data.keys.length>1000&&data.keys.length<=5000){
      summary.outputs={embedding:{keys:data.keys,points:mds&&result.mds.third?
        result.coordinates.map((p: number[],i: number)=>[...p,result.mds.third[i]]):mds?result.coordinates:frame!.points}};
    }
    if(clusterText)summary.outputs={...summary.outputs,partitionReport:clusterText};
    if(iterationLog)summary.outputs={...summary.outputs,iterationLog,trace:result.trace};
    if((multiple||isRate)&&time)summary.inputLabels=inputLabels;
    if(reports){
      summary.reportCount=reports.length;
      summary.outputs={...summary.outputs,reports};
    }
    record(x,isRate?{...recipe,resultKind:kind,mapGraph:network.settings}:recipe,summary);
  },[result,time,rateSync,failedPeriod,axes,angles,axisNames,reverse,referenceRate,plotStyle,categoryName,frame,reports,iterationLog,clusterText,network.settings,graphKey]);
  // Record the fitted recipe first. Restore and display changes never queue writes.
  useEffect(()=>{
    const pending=publication.current;
    if(!pending||pending.answer!==result)return;
    publication.current=null;
    run(saveMembership(data.keys,{model:kind,labels:result!.values},pending.field,true))
      .catch(error=>fail(error.message)).finally(()=>wait(false));
  },[result]);
  const spatialScores = coords && (embedding || (tsne && coords.length<=5000)) &&
    data.geometry?.some((g: StudyGeometry)=>g?.type==='MultiPolygon' || g?.type==='Point');
  const mapped = useMemo(()=>{
    if (!spatialScores || dimension < 0) return null;
    const fit=result?.mds?.intersection || result?.intersection;
    if (dimension===2 && fit) {
      const {card,neighbors}=fit;
      const levels=[...new Set<number>(card)].sort((a,b)=>a-b);
      return {values:card,neighbors,metrics:{'断点':levels.slice(0,-1)}};
    }
    const values = coords.map((pair: number[])=>pair[dimension]);
    const sorted = values.slice().sort((a: number,b: number)=>a-b);
    const breaks = [...new Set([1,2,3,4].map(i=>sorted[Math.ceil(i*sorted.length/5)-1]))]
      .filter(x=>x<sorted.at(-1)!);
    return {values,metrics:{'断点':breaks}};
  }, [spatialScores,coords,dimension,result]);
  const hasMap=classicMap&&result&&data.geometry?.some(Boolean);
  const visibleGroups=useMemo(()=>{
    if(!tsne||!frame||index===frames.length-1)return result?.groups??[];
    const groups=result!.groups.map(({label}: { label: string })=>({label,slots:[] as number[]}));
    frame.points.forEach(([x]: number[],slot: number)=>groups[x>=0?0:1].slots.push(slot));
    return groups;
  },[tsne,result,frame,index]);
  const frameMetrics=tsne&&frame?{...result!.metrics,iterations:frame.iteration,rank}:result?.metrics;
  const groupButtons = result && visibleGroups.length > 0 && (
              <div className="abar">
                {visibleGroups.map(({ label, slots }: { label: string; slots: number[] }, i: number) => (
                  <button
                    data-group={i}
                    key={i}
                    disabled={!slots.length}
                    aria-pressed={
                      !!slots.length && slots.length === active.size && slots.every((s) => active.has(s))
                    }
                    onClick={(e) => onSelect(slots, mode(e))}
                  >
                    {regions &&
                      (kind === 'pam' ? i < result.metrics.sizes.length : kind !== 'inference' || i < 3) && (
                        <i className="akey" style={{ '--swatch': classicMap?clusterColor(i):swatch(i) }} />
                      )}
                    {result.map && <i className="akey" style={{'--swatch':result.map.legend[i].color}}/>}
                    <span title={label}>{result.map?rateLabel(label):zoning?t('Region')+' '+(i+1):classicMap&&/^Cluster [0-9]+$/.test(label)?t('Cluster')+' '+(i+1):t(label)}</span> · {slots.length}
                  </button>
                ))}
              </div>
            );
  const [imageSize,resize]=useState<LegacyRecord | null>(null);
  const plotReady=(mds||tsne)&&!mapped&&!!coords&&coords.length<=5000;
  useEmbeddingPng(epoch,owner,plotReady,svg);
  const menu=hasMap&&data.keys.length<=3000?{pages:clusterPages({t,report:clusterReport,style:plotStyle,
    update:setPlotStyle,epoch,fail,title,fit:result.metrics,colors:k=>clusterColor(k-1)})}:mds||tsne?embeddingMenu({t,setPrecision,style:plotStyle,update:patch=>setPlotStyle(s=>({...s,...patch})),
    openWeights,svg,epoch,fail,run,resize,selected:active.size,title:tsne?'t-SNE':'MDS',enabled:plotReady}):null;
  return (
    <AnalysisFrame pageLabel={t} pages={menu?.pages} heading={(tsne?t('t-SNE Plot')+(axisLabels?' - '+axisLabels.join(', '):''):mds?t('MDS Plot')+' ('+t(mdsOptions.algorithm==='classic'?'classic metric':'SMACOF')+')'+(axisLabels?' - '+axisLabels.join(', '):''):t(title))+' · '+data.name}
      shortcuts={hasMap&&<button data-show-clusters="" onClick={()=>
        clusterReport.current?.querySelector('[data-cluster-map]')?.scrollIntoView({block:'center'})}>{t('Cluster Map')}</button>}
      actions={<>
        {menu && 'actions' in menu && menu.actions}
        {classicMap&&<button onClick={()=>clusterReport.current?.querySelector<HTMLElement>('#hierarchy-field')?.focus()}>{t('Save Categories')}…</button>}
        <label><input type="checkbox" checked={summary} onChange={e=>setSummary(e.target.checked)}/>{t('Display Statistics')}</label>
          {(extra || smooth) && result && (
            <button
              data-export=""
              onClick={() =>
                exportCSV(data.keys, {
                  model: kind,
                  valueName: smooth || kind === 'inference' ? title : undefined,
                  labels: tsne ? coords!.map((p: number[])=>p[0]) : result.values,
                  points: tsne ? coords! : undefined,
                })
              }
            >
              {t('Save Results CSV')}
            </button>
          )}
      </>} rows={data.keys.length} {...{result,busy,error,selected,onSelect,onClose}}
      className={isRate&&!result?'atool rate-setup':'atool'}
      data-chapter={config.id}
      style={isRate&&result?{gridTemplateColumns:'minmax(310px,min(540px,65%)) minmax(0,1fr)'}:extra || embedding ? { gridTemplateColumns: '245px minmax(0,1fr)' } : undefined}
    >
      <style>{style}</style>
      {precision&&plotReady&&<div className="xp-root" style={{display:'contents'}}>
        <PrecisionDialog axes={precision==='axisDigits'} digits={plotStyle[precision as "axisDigits"|"displayDigits"]??(precision==='axisDigits'?2:3)}
          fixed={plotStyle[precision==='axisDigits'?'axisFixed':'displayFixed']??false} close={()=>setPrecision('')}
          apply={(digits,fixed)=>setPlotStyle(s=>({...s,[precision]:digits,
            [precision==='axisDigits'?'axisFixed':'displayFixed']:fixed}))}/>
      </div>}
      {imageSize&&plotReady&&<ImageDimensions {...imageSize as React.ComponentProps<typeof ImageDimensions>} close={()=>resize(null)}/>}
      {missingWeights&&<NoWeights close={()=>warnWeights(false)}/>}
      <form onSubmit={compute}>
        {isRate?<div className="rate-head"><h2>{t(rateHeading(kind))}</h2>
          <small>{data.name} · {data.keys.length.toLocaleString()} {t('rows')}</small></div>:
          zoning?<h2>{t(kind==='azp'?'AZP Settings':'Max-p Settings')}</h2>:spectral?<h2>{t('Spectral Clustering Settings')}</h2>:medoid?<h2>{t('K-Medoids Clustering Settings')}</h2>:tsne?<h2>{t('t-SNE Settings')}</h2>:embedding?<h2>{t(mds?'MDS Settings':'PCA Settings')}</h2>:<><small>{config.menu.toUpperCase()}　/　{config.id}</small><h2>{title}</h2></>}
        <fieldset disabled={busy}>
          {kind==='pam' && <PamSettings fixed={searchSettings.seeded} onFixed={seeded=>{clear();updateSearch({seeded})}} keys={data.keys} options={pam as MedoidClusteringOptions} n={data.keys.length} k={+params.k} change={o=>{clear();setPam(o)}}/>}
          {example&&<button type="button" data-study-example="" style={{marginBottom:10}} onClick={()=>{selectFields(example);resetPicker(n=>n+1)}}>
            {t('Use textbook variables')} ({example.length})
          </button>}
          {multiple && <VariablePicker key={pickerKey} columns={expandedColumns(columns,time)} {...{fields,labelFor}} min={minimum} onChange={selectFields}/>}
          {(medoid||spectral)&&data.geometry?.some(Boolean)&&<button type="button" data-centroid-setup=""
            onClick={openCentroids}>{t('Use geometric centroids')}…</button>}
          {isRate&&<RateFields {...{time,columns,fields}} choose={selectFields}/>}
          {!isRate && !multiple && !centroids && fields.map((field: string, i: number) => (
            <label key={i}>
              {labels[i]||'Variable'}
              <select
                data-variable={i}
                value={field}
                onChange={(e) => {
                  clear();
                  setFields(fields.map((v: string, j: number) => (j === i ? e.target.value : v)));
                }}
              >
                {columns.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          ))}
          {localRate && <RateWeightsPicker names={weightNames} value={weightsName} onChange={v=>{clear();pickWeights(v)}}/>}
          {isRate && <RateSettings cases={examples} kind={kind} classification={classification} definition={definition}
            naturalBreaks={naturalBreaks!} setSolver={v=>{clear();setSolver(v)}}
            preset={(rawC: LegacyRecord)=>{
    const c = rawC as AnalysisClassification;clear();setFields(c.x);setClassification(c.classification);setParams({...defaults(),classes:c.classes??4})}}
            change={v=>{clear();if(definition)setParams({...params,classes:4});setSolver("classic");setClassification(v)}}/>}
          {tsne&&<label>{t('Category Variable')}
            <select data-category-input="" value={categoryName} onChange={e=>setCategory(e.target.value)}>
              <option value="">{t('None')}</option>
              {intFields.map(f=><option key={f} value={f}>{labelFor(f)}</option>)}</select>
          </label>}
          {mds && <MdsSettings {...{labelFor,fields,columns,categoryName,setCategory,intFields}} options={mdsOptions}
            onOptions={next=>{clear();setMdsOptions(next)}}/>}
          {pca && <PcaSettings {...pcaOptions}
            onOptions={next=>{clear();setPcaOptions(next)}}/>}
          {extra ? (
            <>
              {tsne && <SneSettings labelFor={labelFor} columns={columns} options={sne} rows={data.keys.length} ids={data.keys}
                setOptions={value=>{clear();setSne(value as AnalysisToolSne)}}
                preset={value=>{clear();setParams({...config.options,...value,seed:params.seed})}}/>}
              {spectral&&data.keys.length<=512&&<label>{t('Inspect graph row')}
                <select data-graph-focus="" value={graphSlot} onChange={e=>{clear();setGraphSlot(e.target.value)}}>
                  <option value="">None</option>
                  {data.keys.map((id,i)=><option key={id} value={i}>ID {id}</option>)}
                </select>
              </label>}
              {spectral && data.keys.length<=512 && params.affinity!=='gaussian' && <SpectralModeControls
                choice={modeChoice} change={choice=>{clear();setModeChoice(choice)}}/>}
              {spectral && fields.length>0 && <SpectralChoices {...{spirals,params,fields}} rows={data.keys.length}
                change={changes=>{clear();setParams({...params,...changes})}}/>}
              {zoning && <ZoningSettings {...{kind,data,params,schc}} chapter={ceara}
                change={(changes,init)=>{clear();setSchc(init);setParams({...params,...changes})}}/>}
              {kind==='maxp' && <MaxpGrowthControls settings={searchSettings} search={String(params.search)}
                change={patch=>{clear();updateSearch({...searchSettings,...patch})}}/>}
              <Parameters
                searchControls={tsne||spectral||zoning?{
                  ...searchSettings,auto:defaultTabuLength(data.keys.length,+params.k),
                  change:(setting: LegacyRecord)=>{clear();updateSearch({...searchSettings,...setting})}
                }:null}
                columns={zoning?expandedColumns(columns,time):columns} data={zoning?data:null}
                labelFor={labelFor} manageWeights={zoning?()=>run({model:'open_weights'}).catch(e=>fail(t(e.message))):undefined}
                kind={kind}
                params={kind==='pam'&&pam.method==='classic'?Object.fromEntries(Object.entries(params).filter(([key])=>key!=='fastSwap')):kind==='pam'&&pam.method==='clarans'?Object.fromEntries(Object.entries(params).filter(([key])=>!['iterations','fastSwap'].includes(key))):params}
                change={(k, v) => {
                  clear();
                  if(zoning && (k==='initialField' || k==='starts')) setSchc(false);
                  setParams({
                    ...params,
                    ...(kind==='azp' && k==='search'?{iterations:v==='tabu'?'':1}:
                      kind==='maxp'&&k==='search'?{iterations:v==='tabu'?10:1}:{}),
                    ...(kind==='azp' && k==='initialField' && v?{starts:1}:{}),
                    ...(kind==='azp' && k==='starts' && +v>1?{initialField:''}:{}),
                    [k]: v,
                    ...(zoning&&k==='boundField'&&v?{bound:populationFloor(data.columns[v]),minSize:1}:{}),
                    ...(k === 'boundField' && !v ? { bound: 0 } : {}),
                    ...(k === 'upperField' && !v ? { upperBound: 0 } : {}),
                  });
                }}
              />
            </>
          ) : (
            Object.entries(params).map(([k, v]) => (
              <label key={k} hidden={isRate && ((k==='classes' && fixedClasses)||(kind==='risk'&&k==='scale'))}>
                {isRate ? t(k==='classes'?'Categories':settings[k as keyof typeof settings]) : k === 'k' && kind === 'knn' ? 'Neighbors' : settings[k as keyof typeof settings]}
                <input
                  required
                  data-setting={k}
                  value={v}
                  type={k === 'keys' ? 'text' : 'number'}
                  step={isRate&&k==='classes'?1:'any'}
                  min={isRate&&k==='classes'?2:undefined}
                  max={isRate&&k==='classes'?(classification==='quantile'?9:10):undefined}
                  disabled={isRate&&((k==='classes'&&fixedClasses)||(kind==='risk'&&k==='scale'))}
                  onChange={(e) => {
                    clear();
                    setParams({ ...params, [k]: e.target.value });
                  }}
                />
              </label>
            ))
          )}
          {isRate&&fields[0]===fields[1]&&<p role="alert">{t('Choose different event and base variables.')}</p>}
          {isRate&&!result&&error&&<p role="alert">{error}</p>}
          <div className={isRate?'rate-actions':undefined}
            style={
              extra || embedding
                ? {
                    position: 'sticky',
                    bottom: -18,
                    background: paper(night),
                    padding: '10px 0',
                    borderTop: '1px solid #dae5ea',
                  }
                : undefined
            }
          >
            {classicMap&&<label>{t('Save Cluster in Field')}<input data-cluster-output="" maxLength={64}
              value={clusterOutput[0]} onChange={e=>clusterOutput[1](e.target.value)}/></label>}
            <button type="submit" disabled={incomplete}>{t(busy ? 'Running…' : isRate?'OK':'Run')}</button>
            {classicMap&&!!data.geometry?.length&&<button type="submit" id="analysis-publish" disabled={incomplete||!clusterOutput[0].trim()}>
              {t('Run & Show Map')}
            </button>}
            <button
              type="button"
              onClick={() => {
                clear();
                setFields(init());
                resetPicker(n=>n+1);
                setParams(defaults());
                if (isRate) {setClassification(initialTheme);setSolver('classic');}
                if (localRate) pickWeights(activeWeights||'');
                if (mds) {setMdsOptions(mdsDefaults);setCategory('');setPlotStyle({});}
                if (zoning) {setSchc(false);updateSearch({seeded:true,trace:ceara});}
                if (spectral) {setGraphSlot('');setModeChoice('');setPlotStyle({});clusterOutput[1]('CL');updateSearch({seeded:readRandomization().fixed})}
                if (medoid) {setPam(pamDefaults(pamSample));setPlotStyle({});clusterOutput[1]('CL');updateSearch({seeded:readRandomization().fixed})}
                if (tsne) {setSne(initialSne);setCategory('');setPlotStyle({});updateSearch({seeded:readRandomization().fixed})}
                if (pca) setPcaOptions({solver:'SVD',transform:'z'});
              }}
            >
              {t('Reset')}
            </button>
            {embedding&&<button type="button" data-close="" onClick={onClose}>{t('Close')}</button>}
            {isRate&&!result&&<button type="button" data-close="" onClick={onClose}>{t('Cancel')}</button>}
          </div>
        </fieldset>
        <p>{embedding ? t('Select 2–32 complete numeric variables. Save scores to the active table.') : t(config.note)}</p>
      </form>
      <article ref={clusterReport} className={zoning?"zone-results":undefined}>
        <div className="astatus" style={result?{display:"none"}:undefined}>
          <strong>
            {data.name} · {data.keys.length.toLocaleString()} {t('rows')}
          </strong>
          <span>{active.size} {t('selected')}</span>
          {!isRate&&!embedding&&<button data-close="" disabled={tsne&&busy} onClick={onClose}>{t('Close')}</button>}
        </div>
        {error && (!isRate||result) && <p role="alert">{tsne?t(error):error}</p>}
        {tsne&&task.progress&&<SneProgress {...{task,data,fields}} style={plotStyle} selected={active} pointColors={category?.colors}/>}
        {tsne&&result&&result.metrics.iterations<+params.iterations&&<p role="status" data-sne-stopped={result.metrics.iterations}>
          {t('Stopped at iteration')} {result.metrics.iterations} / {params.iterations}
        </p>}
        {!result && !error && !task.progress && (
          <p>
            {embedding?t(busy?'Computing…':'Choose at least two variables, then click Run.'):busy
              ? t('Computing…')
              : t('Choose variables and run the analysis. Select a group or a row to highlight it in all open views.')}
          </p>
        )}
        {result && (
          <>
            {hasMap&&<div className="cluster-map-grid">
              {groupButtons}
              <Regions mapStyle={plotStyle} pointColors={result.values.map((v: number)=>clusterColor(v-1))}
                {...{data,selected:active,onSelect,onPreview,onCancel,mode,values:result.values,medoids:result.medoids}}/>
            </div>}
            <dl className="asummary" style={summary?undefined:{display:"none"}}>
              {Object.entries(frameMetrics!).map(([key, value]) => (
                <div key={key}>
                  <dt>{t(tsne&&key==='overlap'?'Final 5-neighbor overlap':tsne&&key==='kl'?'Final cost':spectral && key==='within'?'Spectral embedding · Within SS':metrics[key as keyof typeof metrics] || key)}</dt>
                  <dd data-metric={key} title={JSON.stringify(value)}>
                    {(Array.isArray(value) ? value : [value]).map((v, i) => (
                      <React.Fragment key={i}>
                        {i ? ', ' : ''}
                        <span style={{ whiteSpace: 'nowrap' }}>{fmt(v!)}</span>
                      </React.Fragment>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            {!hasMap && !embedding && !(isRate&&result.map) && groupButtons}
            {['azp', 'maxp'].includes(kind) && (
              <RegionAudit {...{ labelFor, result, params, mode, onSelect, selected: active }} />
            )}
            {zoning && result.worksheet && <RegionMoves w={result.worksheet} selected={active}
              {...{data,onSelect,onPreview,onCancel,mode}}/>}
            {kind==='maxp' && result.worksheet && <EnclaveAssignment selected={active}
              {...{data,fields,params,run,result,azExample,onSelect,onPreview,onCancel,mode}}/>}
            {kind==='azp' && result.searchTrace && <AzpSearch {...{result:result as React.ComponentProps<typeof AzpSearch>['result'],data,onSelect}}/>}
            {kind==='maxp' && result.growth && <MaxpGrowth {...{result,onSelect}} selected={active}/>}
            {zoning && result.statistics && <ZoningSummary labelFor={labelFor} output={clusterOutput} {...{data,run,result,onSelect,kind}} selected={active}/>}
            {clusterText&&<details data-partition-report="">
              <summary>{t('Cluster summary')}</summary>
              <ReportTextArea title={t('Cluster summary')} name={kind+'-report'} text={clusterText} epoch={epoch} height={310}/>
            </details>}
            {spectral && result.statistics && <SpectralSummary output={clusterOutput} {...{data,run,result:result as SpectralClusteringResult,onSelect,params}} selected={active}/>}
            {kind==='pam' && result.distances && <PamSummary output={clusterOutput} {...{data,run,result:result as MedoidClusteringResult,onSelect,compute}} selected={active}/>}
            {result.medoids && (
              <p data-medoids="">{t('Medoid keys')} · {result.medoids.map((i: number) => data.keys[i]).join(' / ')}</p>
            )}
            {kind === 'inference' && result.metrics.fdr < result.metrics['最小可达 p'] && (
              <p>
                The FDR cutoff is below permutation resolution. Increase Permutations to test smaller
                probabilities.
              </p>
            )}
            {regions && !hasMap && !zoning && (
              <Regions
                {...{ data, selected: active, onSelect, onPreview, onCancel, mode, values: result.values, medoids:result.medoids }}
              />
            )}
            {tsne && result.selfNeighborSlots && <p data-self-slots={result.selfNeighborSlots.join(',')}>
              {t('GeoDa 1.x compatibility')} · {result.selfNeighborSlots.length} {t('self-neighbors')}
              {!!result.selfNeighborSlots.length&&<button type="button" data-self-select=""
                onClick={()=>onSelect(result.selfNeighborSlots,'replace')}>{t('Select affected records')}</button>}
            </p>}
            {tsne && !mapped && (
              <Playback epoch={epoch} iterationLog={iterationLog} result={result} index={index} set={seekFrame} pauseRef={pauseReplay}
                exact={(step: number)=>compute(null,[],step)} comparison={data.geometry&&data.keys.length<=5000?points=>(
                <section data-replay-locations="" style={{minWidth:0}}>
                  <Regions {...{data,onSelect,onPreview,onCancel,mode}} selected={active}
                    pointColors={category?.colors||points.map(()=>'#217888')}
                    values={points.map((pair: number[])=>pair.map(fmt).join(', '))}/>
                  <small>{t('Observation locations')} · {active.size} {t('selected')}</small>
                </section>
              ):null}>
                {(points: number[][],iteration: number,pause: ()=>void) => points.length<=5000?
                  <EmbeddingWeights {...{run,points,iteration,pause,openWeights,data}} keys={data.keys}>
                    <EmbeddingPlot fields={inputLabels} coords={displayCoords!} {...{svg,axes,onSelect,onPreview,onCancel}} style={plotStyle}
                      axisLabels={axisLabels} metrics={{kl:result.metrics.kl,rank,iterations:iteration}} keys={data.keys}
                      pointColors={category?.colors} selected={active}/>
                  </EmbeddingWeights>:(
                  <Scatter
                    weights={{run,points,iteration,pause,data}}
                    coords={points}
                    keys={data.keys}
                    axis="t-SNE 1 × 2"
                    pointColors={category?.colors}
                    selected={active}
                    {...{ onSelect, onPreview, onCancel }}
                  />
                )}
              </Playback>
            )}
            {tsne&&result.inspection&&<TsneForces {...{data,fields,run,result:result as React.ComponentProps<typeof TsneForces>['result'],onSelect}} selected={active} legacy={sne.legacyVp} settings={params}/>}
            {revising&&<RateRevision {...{time,kind,fields,columns,weightsName,weightNames,run}} scale={+params.scale}
              apply={applyRate} cancel={()=>revise(false)}/>}
            {isRate && result.map && <RateResult {...{inputLabels,time,rateSync,setRateSync,ratePeriods,failedPeriod}} network={network} key={rateVersion} legend={groupButtons} rateState={rateState} apply={applyRate} {...{referenceRate,setReferenceRate,kind,fields,data,result,run,onSelect,mode,rawOptions,weightNames}} switchRate={changeRate} selected={active}>
              <RateMap {...{result,fields,data,onSelect,onPreview,onCancel,network,viewport}} selected={active}/>
            </RateResult>}
            {kind==='change' && (
              <RateMap {...{ result, fields, data, onSelect, onPreview, onCancel }} selected={active} />
            )}
            {hasPca(result) && <>
              <PcaResults epoch={epoch} reports={reports??[]} labelFor={labelFor} fields={fields} options={pcaOptions} run={run} fit={result.pca} {...{data,result,onSelect}}
                reversed={reverse ? axes[1]+1 : 0}/>
              {groupButtons}
              <PcaAxes axes={axes} fields={fields} setAxes={chooseAxes}/>
              <label><input style={{width:15,minHeight:15,verticalAlign:'middle'}} type="checkbox" data-pca-reverse=""
                checked={reverse} onChange={e=>setReverse(e.target.checked)}/>{t('Reverse {pc} sign in plots and maps').replace('{pc}','PC'+(axes[1]+1))}</label>
              {data.keys.length<=5000 && <ContributionPlot {...{fields,data,result,onSelect,labelFor}} selected={active} index={axes[0]}/>}

            </>}
            {spatialScores && (
              <div className="abar" role="group" aria-label="View scores">
                {['Scatter Plot', ...(kind==='pca' ? axes.map((i: number,j: number)=>(j&&reverse?'−':'')+'PC'+(i+1)+' Map') : axes.map((i: number)=>'Dimension '+(i+1)+' Map'))]
                  .map((name,i)=><button key={name} type="button" data-dimension={i-1}
                    aria-pressed={dimension===i-1} onClick={()=>mapDimension(i-1)}
                    disabled={i===0 && coords.length>5000}>{i&&mds?t('Dimension {n} Map').replace('{n}',String(axes[i-1]+1)):t(name)}</button>)}
                {mapped && <span>{dimension===2?'Common neighbors':'Quantiles'} · {mapped.metrics['断点'].length+1} classes</span>}
              </div>
            )}
            {mapped && <RateMap key={dimension} {...{fields,data,onSelect,onPreview,onCancel}}
              selected={active} result={mapped} />}
            {!tsne && !mapped && coords && coords.length <= 5000 && (
              <div className="aplot">
                <PairedMap enabled={embedding&&data.geometry?.some(Boolean)}
                  {...{data,run,weightNames,activeWeights,onSelect,onPreview,onCancel}} selected={active}>
                {mds?<EmbeddingWeights {...{openWeights,run,data}} keys={data.keys} points={result.coordinates} third={result.mds.third}>
                  <EmbeddingPlot fields={inputLabels} coords={displayCoords!} {...{svg,axes,onSelect,onPreview,onCancel}} style={plotStyle}
                    axisLabels={axisLabels} metrics={result.metrics} keys={data.keys} pointColors={category?.colors} selected={active}/>
                </EmbeddingWeights>:<Scatter
                  coords={coords!}
                  keys={data.keys}
                  pointColors={category?.colors}
                  categories={kind === 'dbscan' ? result.values : null}
                  axis={
                    kind === 'pca' ? axes.map((i: number,j: number)=>(j&&reverse?'−':'')+'PC'+(i+1)).join(' × ') : kind === 'mds' ? angles.some(Boolean) ? '3D MDS · rotated projection' : 'Dimension '+axes.map((i: number)=>i+1).join(' × ') : fields.join(' × ')
                  }
                  selected={active}
                  {...{ onSelect, onPreview, onCancel }}
                />}
                </PairedMap>
              </div>
            )}
            {(result.mds || tsne) && <MdsResults owner={owner} labelFor={labelFor} frame={frame as MultidimensionalScalingFrame} pause={()=>pauseReplay.current?.()} prompt={mds&&prompt} fields={fields} transform={mdsOptions.transform} coords={coords!} selected={active} {...{result,run,data,category,setCategory,axes,chooseAxes,onSelect,angles,setAngles}}
              showMap={()=>mapDimension(2)}/>}
            {kind === 'correlogram' && (
              <div className="aplot">
                <svg viewBox="0 0 440 150">
                  <path d="M10 70H430" stroke="#98aab6" />
                  {result.metrics['相关'].map(
                    (v: number, i: number) =>
                      v != null && (
                        <g key={i} onClick={(e) => onSelect(result.groups[i].slots, mode(e))}>
                          <rect
                            x={35 + i * 140}
                            y={70 - Math.max(0, v) * 55}
                            width="90"
                            height={Math.abs(v) * 55}
                            fill={v < 0 ? '#935670' : '#217888'}
                          />
                          <text x={80 + i * 140} y="145" fontSize="11" textAnchor="middle">
                            {i === 2
                              ? '≥ ' + 2 * Number(params.interval)
                              : i * Number(params.interval) + '–' + (i + 1) * Number(params.interval)}{' '}
                            km
                          </text>
                        </g>
                      )
                  )}
                </svg>
              </div>
            )}
            <div className="astatus" data-record-pages="">
              <strong>{mds?t('Coordinate')+' 1':t(config.value || 'Observation keys')}</strong>
              <span>
                <button disabled={!page} onClick={() => go(page - 1)}>
                  {t('Previous page')}
                </button>{' '}
                {page + 1} / {Math.ceil(data.keys.length / 60)}{' '}
                <button disabled={(page + 1) * 60 >= data.keys.length} onClick={() => go(page + 1)}>
                  {t('Next page')}
                </button>
              </span>
            </div>
            <div className="alist">
              {data.keys.slice(page * 60, page * 60 + 60).map((key, j) => {
                const i = page * 60 + j;
                return (
                  <button
                    key={key}
                    data-record={key}
                    aria-pressed={active.has(i)}
                    onClick={(e) => onSelect([i], mode(e))}
                  >
                    <strong>{key}</strong>{' '}
                    {kind === 'tsne'
                      ? coords![i].map((v: number) => +v.toPrecision(4)).join(', ')
                      : result.probabilities
                      ? 'p ' + fmt(result.probabilities[i])
                      : result.values && fmt(result.values[i])}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </article>
    </AnalysisFrame>
  );
}
