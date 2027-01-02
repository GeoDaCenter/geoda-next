import type {PartitionSettingsData} from './PartitionClustering.tsx';
import type {HierarchicalClusteringDisplay, HierarchyOptions} from './HierarchicalClustering.tsx';
import type {ClusterDissimilarityResult} from './ClusterDissimilarity.tsx';
import type {TreeStepsResult} from './TreeSteps.tsx';
import type {PartitionClusteringResult} from './PartitionClustering.tsx';
import type {StudyGeometry} from './types.ts';
import {runModel, type PartitionRequest} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {expandedColumns,periodLabel} from './periods.ts';
import {clusterColors,clusterPages} from './ClusterPages.tsx';
import {usePlotText} from './locale.tsx';
import {ReportTextArea} from './TextReport.tsx';
import {partitionText} from './PartitionClustering.tsx';
import {randomSeed} from './randomization.ts';
import {RegressionSplitter} from './RegressionSplitter.tsx';
import {RegressionPicker,RegIcon} from './RegressionPicker.tsx';
import {RegressionOutputs,classicOutput,spregColumns,reportHistory} from './RegressionOutputs.tsx';
import {classicSpec,defaults,type RegressionColumn} from './classicRegression.ts';
import type {ClassicOptions,ClassicResult} from './modelResults.ts';
import {modelGroups,modelNames,modelNote,type RegressionModel} from './regressionCatalog.ts';
import {panelLayoutIssue} from './panelLayout.ts';
import {regressionEditorStyles} from './regressionEditorStyles.ts';
import {RegressionTools} from './RegressionTools.tsx';
import {AnalysisFrame} from './WindowFrame.tsx';
import advancedModels from './advanced-regression.json';
import gmmModels from './gmm.json';
import {autoRestore} from './view-state.ts';
import {partitions,partitionSpec,partitionSummary} from './clusterViews.ts';
import {VariablePicker} from './VariablePicker.tsx';
import {elbowRefitOptions,verifyElbowRefit} from './elbowCurve.ts';
import { sdohFields, partitionDefaults, PartitionSettings, PartitionSummary, moveCluster, orderClusters } from './PartitionClustering.tsx';
import {type RegressionWeights,reportModels,saveRegression,restoreRegression,sameRecipe} from './regression-view.ts';
import { useBrush, useMapBrush } from './Brush.tsx';
import { LinkageCutSensitivity } from './LinkageComparison.tsx';
import {ClusterDissimilarity} from './ClusterDissimilarity.tsx';
import { TreeSteps } from './TreeSteps.tsx';
import { Dendrogram, HierarchySettings, SaveHierarchy, saveMembership, describe, communityFields, hierarchyDefaults, recut } from './HierarchicalClustering.tsx';
import React, { useState, useMemo, useRef, useEffect } from 'react';

type SpatialImpact = {method: string; rows: ModelsRowItem[]};
type EquationFields = {y: string; x: string[]; yend: string[]; q: string[]};

type ClusterResult = PartitionClusteringResult & {
  valueName?: string;
  projected?: number[][];
  merges: number[][];
  cuts: (ClusterDissimilarityResult['cuts'][number] & {ratio: number;sizes: number[]})[];
  steps: TreeStepsResult['steps'];
  edges: TreeStepsResult['edges'];
  trace: TreeStepsResult['trace'];
  loss: ClusterDissimilarityResult['loss'];
  options: HierarchyOptions;
  warnings?: string[];
};
export type RegressionResult = {
  regionalization: LegacyRecord & {
    labels: number[];
    cuts: ModelsCutItem[];
    scorer: number;
    model_family: string;
    selected: number;
    automatic: boolean;
  };
  wide?: LegacyRecord & {periods: number[]; fitted: number[][]; residuals: number[][]};
  solver: LegacyRecord & {
    estimator: string;
    reduced_available: boolean;
    converged: boolean;
    method: string;
    full_weights: boolean;
    iterations: number;
    robust: string;
    neighbors: number;
    gradient: number;
    var_flag: number;
    message: string;
    fixed_step: boolean;
    ogmm_mode: string;
    kernel: LegacyRecord & {x: number; y: number; bandwidth: number};
    factor_entries: number;
    approximate: boolean;
    logdet_se: number;
    relative_residual: number;
    sig2n_k: number;
  };
  equations?: ModelsEquationItem[];
  fitted: number[];
  residuals: number[];
  pred_error: number[];
  predy: number[];
  points: number[][];
  panel?: LegacyRecord & {
    units: string;
    periods: number;
    unit: string;
    time: number;
    theta: number;
    sigma2_mu: number;
    sigma2_epsilon: number;
  };
  groups: ModelsGroupItem[];
  vm_names: number[];
  names: string[];
  marginal: LegacyRecord & {se: number[]; stat: number[]; p: number[]; scale: string};
  slopes?: number[];
  x: string[];
  instruments: number[];
  search: LegacyRecord & {
    steps: ModelsStepItem[];
    estimator: string;
    selected: Set<number>;
    p_value: number;
  };
  beta: number[];
  se: number[];
  stat: number[];
  p: number[];
  lambda: number[];
  corr: number[][];
  vif: number[][];
  diagnostics: ModelsDiagnosticItem[];
  report: {
    name_x: string[];
    name_y: string;
    name_ds?: string;
    name_w?: string;
    name_coords?: string[];
    vm?: number[][];
    latex?: string;
  };
  fit: LegacyRecord & {TPR: number; TNR: number; BA: number};
  impacts: SpatialImpact;
  projected: number[][];
  model: string;
  e_filtered: number[];
  classification: number[];
  generalized: number[];
  xb: number[];
  within_predy: number[];
  transformed_predy: number[];
  transformed_residuals: number[];
  reduced: number[];
  reduced_error: number[];
  regimes?: string;
  n: number;
  warnings: string[];
  k: number;
  predtable: ClassificationCounts;
  mcfadden: number;
  accuracy: number;
  pr2: number;
  pr2_e: number;
  r2: number;
  adjusted_r2: number;
  loglik: number;
  aic: number;
  bic: number;
  sse: number;
  sigma2: number;
  ml_sigma2: number;
  condition: number;
  df: number;
  impacts_by_method: Record<string, SpatialImpact>;
  legacy_spectrum: number;
  lambda_inference: Record<string, number[]>;
};

// Both report variants use the same view. Fields unique to the other
// variant are absent. Cluster labels distinguish the two at render time.
type Absent<T, U> = Partial<Record<Exclude<keyof T, keyof U>, undefined>>;
type DialogResult =
  | (ClusterResult & Absent<RegressionResult, ClusterResult>)
  | (RegressionResult & Absent<ClusterResult, RegressionResult>);

type ModelsEquationItem = LegacyRecord & {
  names: string[];
  y: string;
  fitted: number[];
  residuals: number[];
  sigma2: number;
};

type ModelsGroupItem = LegacyRecord & {
  instruments: number[];
  label: string;
  n: number;
};

type ClassificationCounts = LegacyRecord & {
  actpos: number;
  actneg: number;
  predpos: number;
  predneg: number;
  truepos: number;
  trueneg: number;
  falseneg: number;
  falsepos: number;
};

type ModelOptions = LegacyRecord &
  Partial<HierarchyOptions & PartitionSettingsData> & {
    coords?: string[];
    regime_mode?: string;
    legacy_optimizer?: boolean;
    legacy_tsls?: boolean;
  };
type ModelsConfig = {
  x: string[];
  y?: string;
  k?: number;
  model: string;
  options?: ModelOptions;
  weights?: string;
  seed?: number;
  csr?: RegressionWeights;
};

type ModelsRowItem = LegacyRecord & {
  name: string;
  direct: number;
  indirect: number;
  total: number;
};

type ModelsDiagnosticItem = LegacyRecord & {
  name: string;
  value: number;
  df: number;
  stat: number;
  p: number;
  id: string;
};

type ModelsStepItem = LegacyRecord & {
  parameters: number[];
  p: number[];
  diagnostics: ModelsDiagnosticItem[];
  warnings: number[];
  model: string;
  sse: number;
};

type ModelsCutItem = LegacyRecord & {
  edge: number[];
  sse: number;
  score: number;
};


type ModelsPointItem = LegacyRecord & {
  a: number;
  b: number;
};

type ModelsFilterItem = LegacyRecord & {
  i: number;
};


type ModelsTree = HierarchicalClusteringDisplay & {
  page: string;
  change: (value: string) => void;
};

type ModelsMapStyle = {shape?: string; background?: string};

type ModelsData = StudyData & {
  geometry: StudyGeometry[];
  y: string;
  x: string;
  fields: string[];
};

type ModelsReport = React.RefObject<HTMLDivElement | null>;

type ModelsReportData = {
  config: ModelsConfig; result: DialogResult;
  history?:{reports:string[];items:RegressionColumn[];signature:string};
};

type ModelsView = LegacyRecord & {
  options: HierarchyOptions & PartitionSettingsData & {
      k: number;
      seed: number;
      treeOrientation: string;
      hierarchyPage: string;
      shape: string;
      background: string;
      options: LegacyRecord;
      clusterOrder: number[];
    };
  kind: string;
  fields: string[];
};

type ModelsRestored = LegacyRecord & {
  x: string[];
  options: LegacyRecord & {
    wide: {y: string[]; x: string[][]};
    equations: EquationFields[];
    slx_vars: boolean[];
    cols2regi: boolean[];
    yend: string[];
    kernel: {x: string; y: string; bandwidth: string; function?: string};
    q: string[];
    coords: string[];
    spat_impacts: string;
    observation_weights: string;
    slx_lags: number;
    w_lags: number;
    lag_q: boolean;
    sig2n_k: boolean;
    robust: string;
    regimes: string;
    ogmm_mode: string;
    spat_diag: boolean;
    hard_bound: boolean;
    max_iter: number;
    scorer: string;
    criterion: string;
    center: string;
    reduction: string;
    n_clusters: number;
    p_value: number;
    quorum: number;
    iter: boolean;
    time_effects: boolean;
    hausman: boolean;
    full_weights: boolean;
    add_wy: boolean;
    regime_mode: string;
    constant_regi: string;
    regime_lag_sep: boolean;
    regime_err_sep: boolean;
    A1: string;
    vm: boolean;
    nonspat_diag: boolean;
    step1c: boolean;
    inv_method: string;
    distance_metric: string;
    optim: string;
    dissimilarity: string;
    islands: string;
    estimator: string;
    unit: string;
    time: string;
    key_time_suffix: boolean;
    neighbors: number;
    transform: string;
    lm_tests: boolean;
    predflag: boolean;
    scalem: string;
    vif: boolean;
    dwh: boolean;
    method: string;
    epsilon: string;
    BSK_list: string;
    var_flag: number;
    options: LegacyRecord;
  };
  model: string;
  y: string;
  weights_transform: string;
  weights: string;
  csr?: RegressionWeights;
};

type RegimeOptions = LegacyRecord & {
  regime_mode: string;
};

type ModelsWideRowItem = LegacyRecord & {
  inputs: Record<string, string>;
  outcome: string;
};

type ModelsLatest = ModelsReportData;

type ModelsFit = ModelsReportData;

function partitionRequest(config: LegacyRecord): config is PartitionRequest {
  return typeof config.model==='string' && ['kmeans','kmedians','ward'].includes(config.model) && Array.isArray(config.x) && typeof config.k==='number';
}

const models = {
  ...gmmModels,
  ...advancedModels,
  ols: 'Classic',
  slx: 'Spatially Lagged X (SLX)',
  tsls: 'Two-Stage Least Squares (TSLS)',
  gm_lag: 'Spatial Lag · IV (GM_Lag)',
  lag: 'Spatial Lag',
  error: 'Spatial Error',
  kmeans: 'K-Means',
  kmedians: 'K-Medians',
  ward: 'Hierarchical Clustering',
};
const titles = {
  ...gmmModels,
  ...advancedModels,
  ols: 'Ordinary Least Squares Estimation',
  slx: 'Spatially Lagged X · Ordinary Least Squares',
  tsls: 'Two-Stage Least Squares',
  gm_lag: 'Spatial Lag · Spatial Two-Stage Least Squares',
  lag: 'Spatial Lag Model · Maximum Likelihood',
  error: 'Spatial Error Model · Maximum Likelihood',
  kmeans: 'K-Means Clustering',
  kmedians: 'K-Medians Clustering',
  ward: 'Hierarchical Clustering · Ward',
};
const statisticLabel = (model: string) => ['ols', 'slx', 'panel_pool', 'skater_reg', 'ols_endog_regimes'].includes(model) ? 't-Statistic' : 'z-value';
const choices = {
  none: 'No weights',
  queen: 'Queen contiguity',
  rook: 'Rook contiguity',
  active: 'Active spatial weights',
};
const colors = [
  '#1275b7',
  '#bc3c67',
  '#21967f',
  '#6746af',
  '#ad7425',
  '#278eac',
  '#a74325',
  '#889c2d',
  '#312491',
  '#d6808b',
  '#365958',
  '#764e41',
  '#8879be',
  '#465c93',
  '#85bea7',
  '#a95077',
  '#8b916b',
  '#70aadc',
  '#c6aa83',
  '#614576',
];
const highlight = '#ff681d';
const fmt = (x: number|null) => {
  if (x==null || !Number.isFinite(x)) return '—';
  const v = Math.abs(x);
  return v >= 1e8 || (v > 0 && v < 1e-5) ? x.toExponential(4) : Number(x.toPrecision(6)).toString();
};
const mode = (e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) =>
  e.altKey ? 'subtract' : e.metaKey || e.ctrlKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
const dot = (label: number) => clusterColors[label-1]??colors[(label - 1) % colors.length];

function download(name: string, body: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob([body], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : name.endsWith('.json')?'application/json':'text/plain;charset=utf-8' })
  );
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const advancedKeys=['mtol','moran','white_test','GM_BSK','options','model_family','leafsize','maxiter',
  'return_last','gradient','verbose','bstart','legacy_portable','strict_rho','conv_flag','attribute_weights','attributes'];
const cutsOnly = (r: DialogResult) => !!r.regionalization && !r.beta;
function tableData(keys: string[], r: DialogResult) {
  if(cutsOnly(r))return {headings:['Key','Regression region'],row:(i: number)=>[keys[i],r.regionalization!.labels[i]]};
  if (r.wide) return {
    headings:['Key',...r.wide.periods.flatMap((t: number)=>['Prediction '+t,'Residual '+t])],
    row:(i: number)=>[keys[i],...r.wide!.periods.flatMap((_: unknown,j: number)=>[r.wide!.fitted[i][j],r.wide!.residuals[i][j]])]
  };
  const reduced = ['gm_lag','gm_sdm','gns','gm_lag_endog_regimes'].includes(r.model) || (r.solver?.estimator??r.model)?.startsWith('gm_combo');
  const unavailable = r.solver?.reduced_available===false;
  const headings = r.labels
    ? ['Key', r.valueName || 'Cluster']
    : reduced ? ['Key', 'Reduced prediction', 'Structural residual', 'Pred. error', 'Structural prediction']
    : ['Key', 'Predicted', 'Residual', ...(r.pred_error ? ['Pred. error'] : [])];
  const extra = ([
    ['Regression region',r.regionalization?.labels],
    ...(r.equations?.slice(1).flatMap((v: ModelsEquationItem)=>[[v.y+' prediction',v.fitted],[v.y+' residual',v.residuals]])||[]),
    ['Filtered error', r.e_filtered], ['Class', r.classification], ['Generalized residual', r.generalized],
    ['Linear predictor', r.xb], ['Within prediction', r.within_predy],
    ['Transformed prediction', r.transformed_predy], ['Transformed residual', r.transformed_residuals],
    [r.transformed_predy ? 'Transformed reduced prediction' : 'Within reduced prediction', r.reduced],
    [r.transformed_predy ? 'Transformed reduced error' : 'Within reduced error', r.reduced_error],
  ] as [string, number[]][]).filter(([,values]) => values);
  const row = (i: number) =>
    r.labels
      ? [keys[i], r.labels[i]]
      : [keys[i], unavailable?null:r.fitted[i], r.residuals[i], ...(r.pred_error ? [unavailable?null:r.pred_error[i]] : []), ...(reduced ? [r.predy[i]] : []), ...extra.map(([,values]) => values[i])];
  headings.push(...extra.map(([label]) => label));
  return { headings, row };
}
export function exportCSV(keys: string[], r: DialogResult | {model:string; valueName?:string; labels:number[]; points?:number[][]}) {
  const { headings, row } = r.points
    ? { headings: ['Key', 'TSNE1', 'TSNE2'], row: (i: number) => [keys[i], ...r.points![i]] }
    : 'n' in r ? tableData(keys, r)
    : {headings:['Key',r.valueName||'Cluster'],row:(i:number)=>[keys[i],r.labels[i]]};
  // Quote untrusted row keys and neutralize spreadsheet formulas.
  function quote(s: string|number|null) {
    return typeof s === 'string'
      ? '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
      : s;
  }
  download(
    r.model + '-results.csv',
    [headings.map(s=>/^[=+@-]|[",\r\n]/.test(s)?quote(s):s).join(','), ...keys.map((_: unknown, i) => row(i).map(quote).join(','))].join('\r\n') + '\r\n'
  );
}
function methodNote(result: DialogResult) {
  if(result.labels)return "";
  if(cutsOnly(result))return 'Regionalization · '+(result.regionalization.scorer??result.regionalization.model_family??'attributes')+
    ' · '+result.regionalization.selected+' regions';
  const solver = result.solver;
  const limitNote=solver?.converged===false?' · Iteration limit reached before convergence':'';
  if (result.regimes && solver.method==='GM_KKP') return 'KKP regimes by '+result.regimes+
    ' · '+result.panel!.units+' units × '+result.panel!.periods+' periods · Shared λ and variance components · '+
    (solver.full_weights?'Full':'Simplified')+' moment weights';
  if (result.regimes) return (solver.method==='Joint regimes'?'Joint regimes by ':'Separate regimes by ') + result.regimes + ' · ' +
    result.groups.map((g: ModelsGroupItem) => g.label + ' (n = ' + g.n + ')' +
      (g.instruments?.length ? ' instruments ' + g.instruments.join(', ') : '')).join(' · ') +
    (result.e_filtered && solver.method==='Joint regimes' ? ' · Full graph · Shared λ'+
      ((solver.estimator??result.model).startsWith('gm_combo')?' and ρ':'')+
      (solver.iterations?' · GMM updates '+solver.iterations:'') : '') +
    (solver.robust==='hac' ? ' · Joint HAC covariance across regimes' : '') +
    limitNote +
    (result.model === 'slx' ? ' · Spatial lags use the full graph.' : '') +
    (result.regionalization?.selected ? ' · '+(result.regionalization.automatic?'Automatic':'Fixed')+' selection · '+result.regionalization.selected+' regions' : '') +
    (result.model==='gm_lag_endog_regimes'?' · Binary weights · Shared spatial lag coefficient.' : '') +
    (result.vm_names?.length < result.names.length ? ' · Chow tests exclude λ.' : '');
  if (result.panel) return result.panel!.units + ' units × ' + result.panel!.periods + ' periods · ' +
    (result.wide?'Wide table · periods in column order':(result.panel.unit ?? 'Row key prefix') + ' / ' + result.panel.time) +
    (result.model === 'panel_gm_error_pool' ? ' · GMM updates ' + solver.iterations + limitNote : '') +
    (result.model === 'panel_gm_error_re' ? (solver.full_weights ? ' · Full moment weights' : ' · Simplified moment weights') : '') +
    (result.transformed_predy ? ' · Structural predictions use observed spatial lags. Results CSV also includes quasi-demeaned predictions and errors.' : '') +
    (result.within_predy ? ' · Predictions are in levels. Within estimates are also available in Results CSV.' : '');
  if (result.slopes) return (result.marginal?.scale==='xmean'?'Marginal effects at means · ':'Average marginal effects · ') + result.names.slice(1).map((v: string,i: number) => v + ' ' + fmt(result.slopes![i])).join(' · ');
  if (result.model === 'nslx') return solver.method + ' · ' + solver.neighbors + ' neighbors · ' + solver.iterations + ' iterations' +
    (solver.gradient ? ' · '+solver.gradient+' gradient' : '') +
    (solver.var_flag===0?' · Inverse Hessian covariance':' · Analytic covariance') +
    (solver.message?' · '+solver.message:'');
  if (result.e_filtered) {
    const method = solver.iterations === 0 ? 'Classic GMM · λ has no standard error'
      : solver.fixed_step ? 'One GMM update' : solver.iterations + ' GMM iterations';
    return method + limitNote + ' · Sigma-square uses filtered errors.';
  }
  if (solver?.ogmm_mode === 'spreg') return 'spreg OGMM · Two-stage estimates with White covariance';
  if (solver?.robust === 'ogmm') return 'Optimal GMM · Two-step instrument weighting';
  if (['FULL','ORD'].includes(solver?.method)) return 'Spatial ML · '+solver.method;
  if (solver?.robust === 'white') return 'White heteroskedasticity-consistent standard errors';
  if (solver?.kernel) {
    const {x,y,bandwidth} = solver.kernel;
    return 'HAC · Fixed triangular kernel · ' + x + ', ' + y + ' · Bandwidth ' + bandwidth;
  }
  if (solver?.method==='Sparse LU') return 'Exact sparse LU · ' + solver.factor_entries + ' factor entries';
  if (!solver?.approximate) return '';
  return (
    'Sparse ML (approx.) · log determinant SE ' +
    fmt(solver.logdet_se) +
    ' · ' +
    solver.iterations +
    ' iterations · relative residual ' +
    fmt(solver.relative_residual)
  );
}
const heading=(model: string,options?: ModelOptions,t=(s: string)=>s)=>model==='ward' && options ? t(models.ward)+' · '+t(describe(options as HierarchyOptions)[0]) : t(titles[model as keyof typeof titles]);
function predictionRows(t: ClassificationCounts) {
  return [['Observed', t.actpos, t.actneg], ['Predicted', t.predpos, t.predneg],
    ['Correctly predicted', t.truepos, t.trueneg], ['Wrongly predicted', t.falseneg, t.falsepos]];
}
export function modelReport(name: string, config: ModelsConfig, r: DialogResult, labelFor=(v: string)=>v, weightLabel?:string) {
  const { model, y, x, weights } = config;
  const lines = [
    'SUMMARY OF OUTPUT  ' + heading(model,config.options).toUpperCase(),
    'Data set  ' + name,
    'Observations  ' + (r.n??r.regionalization?.labels.length),
    'Variables  ' + x.map(labelFor).join(', '),
  ];
  if (methodNote(r)) lines.push(methodNote(r));
  for (const warning of r.warnings || []) lines.push(warning);
  if(cutsOnly(r)){
    lines.push('Regional cuts  '+JSON.stringify(r.regionalization!.cuts));
  }else if (r.labels) {
    const [,transform,distance]=config.options ? describe(config.options as HierarchyOptions) : [null,'Standardize (Z)','Euclidean'];
    lines.push('Transformation  '+transform, 'Distance  '+distance, 'Number of clusters  ' + r.k);
    lines.push(
      'Total sum of squares  ' + r.total,
      'Within-cluster sum of squares  ' + r.within,
      'Between-cluster sum of squares  ' + r.between,
      'Between / Total  ' + r.ratio,
      '',
      'Cluster centers (original units)',
      ['Cluster', 'Count', 'Within SS', ...r.x.map(labelFor)].join('\t')
    );
    r.centers.forEach((v: number[], i: number) => lines.push([i + 1, r.sizes[i], r.groups[i], ...v].join('\t')));
    if(r.distances)lines.push('Total Manhattan distance  '+r.distances.total,'Within Manhattan distance  '+r.distances.within,'Within / Total distance  '+r.distances.ratio,'Within by cluster  '+r.distances.groups.join(', '));
    if(r.boundSums)lines.push(labelFor(config.options!.boundField!)+' totals  '+r.boundSums.join(', '));
    if(r.proportion?.length)lines.push('PCA variance shares  '+r.proportion.join(', '));
  } else {
    lines.push('Dependent Variable  ' + labelFor(y!), 'Weights File  ' + (weightLabel??choices[weights as keyof typeof choices]));
    if(config.options)lines.push('Model options  '+JSON.stringify(config.options));
    if (r.instruments) lines.push('Instruments  ' + r.instruments.join(', '),
      'Variance denominator  ' + (r.solver.sig2n_k ? 'n − k' : 'n'));
    summary(r).forEach(([label, v]) => lines.push(label + '  ' + v));
    lines.push(
      '',
      [
        'Variable',
        'Coefficient',
        'Std.Error',
        statisticLabel(r.search?.estimator || model),
        'Probability',
      ].join('\t')
    );
    r.names.forEach((v: string, i: number) => lines.push([v, r.beta[i], r.se[i], r.stat[i], r.p[i]].join('\t')));
    if (r.equations) {
      lines.push('ERROR CORRELATIONS', ['Outcome','Variance','Lambda',...r.equations.map((e: ModelsEquationItem)=>e.y)].join('\t'));
      r.equations.forEach((e: ModelsEquationItem,i: number)=>lines.push([e.y,e.sigma2,r.lambda?.[i],...r.corr[i]].join('\t')));
    }
    for(const impact of impactTables(r)) {
      lines.push('SPATIAL IMPACTS · '+impact.method,'Variable\tDirect\tIndirect\tTotal');
      impact.rows.forEach((v: ModelsRowItem)=>lines.push([v.name,v.direct,v.indirect,v.total].join('\t')));
    }
    if (r.vif) r.vif.forEach(([v,t]: number[],i: number)=>lines.push(['VIF',r.names[i+1],v,t].join('\t')));
    if (r.wide) lines.push('Wide panel columns  '+JSON.stringify(config.options!.wide));
    if (r.search) lines.push('Selected model  '+r.search.selected,'Selection trace  '+JSON.stringify(r.search.steps));
    if (r.regionalization) lines.push('Regional cuts  '+JSON.stringify(r.regionalization!.cuts));
    if (r.predtable) lines.push('CONFUSION MATRIX', '\tPositive (1)\tNegative (0)',
      ...predictionRows(r.predtable).map(row=>row.join('\t')));
    if (r.marginal) lines.push('Marginal effects  '+JSON.stringify(r.marginal));
    lines.push('', 'REGRESSION DIAGNOSTICS', ['Test', 'Value', 'DF', 'Statistic', 'Probability'].join('\t'));
    r.diagnostics.forEach((d: ModelsDiagnosticItem) => lines.push([d.name, d.value, d.df, d.stat, d.p].join('\t')));
  }
  if(r.report?.name_ds)lines.push('Data set label  '+r.report.name_ds);
  if(r.report?.name_w)lines.push('Weights label  '+r.report.name_w);
  if(r.report?.name_coords)lines.push('Coordinate labels  '+r.report.name_coords.join(', '));
  if(r.report)lines.push('Response  '+r.report.name_y,'Coefficient labels  '+r.report.name_x.join(', '));
  if(r.report?.vm)lines.push('Variance-covariance matrix',...r.report.vm.map(row=>row.join('\t')));
  return lines.join('\n')+'\n';
}

function summary(r: DialogResult) {
  return ((
    r.labels
      ? [
          ['Total SS', r.total],
          ['Within SS', r.within],
          ['Between SS', r.between],
          ['Between / Total', r.ratio],
        ]
      : [
          ['McFadden R²', r.mcfadden],
          ['Classification accuracy', r.accuracy],
          ['Sensitivity (%)', r.fit?.TPR],
          ['Specificity (%)', r.fit?.TNR],
          ['Balanced accuracy (%)', r.fit?.BA],
          ['Theta', r.panel?.theta],
          ['Unit variance', r.panel?.sigma2_mu],
          ['Error variance', r.panel?.sigma2_epsilon],
          ['Pseudo R²', r.pr2],
          ['Spatial pseudo R²', r.pr2_e],
          ['R-squared', r.r2],
          ['Adjusted R²', r.adjusted_r2],
          ['Log likelihood', r.loglik],
          ['Akaike (AIC)', r.aic],
          ['Schwarz (BIC)', r.bic],
          ['Residual SS', r.sse],
          ['Sigma-square', r.sigma2],
          ['Sigma-square ML', r.ml_sigma2],
          ['Condition number', r.condition],
          ['Degrees of freedom', r.df],
        ]
  ) as [string,number][]).filter(([, v]) => Number.isFinite(v));
}
function Numbers({ result: r }: { result: DialogResult }) {
  const t=usePlotText();
  return (
    <dl className="md-metrics">
      {summary(r).map(([label, v]) => (
        <div key={label}>
          <dt>{r.labels?t(label):label}</dt>
          <dd title={String(v)}>{fmt(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
function Probability({ value }: { value: number }) {
  return (
    <td title={value == null ? 'Unavailable' : String(value)} className={Number.isFinite(value) && value <= 0.05 ? 'md-sig' : ''}>
      {fmt(value)}
    </td>
  );
}
function impactTables(r: RegressionResult) {
  if (!r.impacts) return [];
  const others=Object.values<SpatialImpact>(r.impacts_by_method??{}).filter(v=>v.method!==r.impacts.method);
  return [r.impacts,...others];
}

function RegressionTables({ result: r }: { result: RegressionResult }) {
  return (
    <>
      {r.search && <>
        <h3>Selected model · {r.search.selected} · p = {r.search.p_value}</h3>
        <section className="md-scroll"><table id="model-search">
          <thead><tr><th>Candidate</th><th>Residual SS</th><th>Coefficient probabilities</th></tr></thead>
          <tbody>{r.search.steps.map((s: ModelsStepItem)=><tr key={s.model}><td>{s.model}</td><td>{fmt(s.sse)}</td>
            <td>{s.parameters.map((v: number,i: number)=>v+' '+fmt(s.p[i])).join(' · ')}</td></tr>)}</tbody></table>
          {r.search.steps.map((s: ModelsStepItem)=><details key={s.model}><summary>{s.model} diagnostics</summary>
            {s.diagnostics.map((d: ModelsDiagnosticItem)=><p key={d.id}>{d.name} · {fmt(d.stat)} · p = {fmt(d.p)}</p>)}
            {s.warnings?.map((v: number)=><p key={v}>{v}</p>)}</details>)}
        </section></>}
      {r.regionalization && <><h3>Regional cuts</h3>{r.regionalization!.cuts.map((c: ModelsCutItem,i: number)=>
        <p key={i}>{i+2} regions · Residual SS {fmt(c.sse)}{r.regionalization.selected===i+2?' · Selected':''}</p>)}</>}
      <section className="md-scroll">
        <table id="model-coefficients">
          <thead>
            <tr>
              <th>Variable</th>
              <th>Coefficient</th>
              <th>Std. Error</th>
              <th>{statisticLabel(r.search?.estimator || r.model)}</th>
              <th>Probability</th>
            </tr>
          </thead>
          <tbody>
            {r.names.map((name: string, i: number) => (
              <tr key={i}>
                <td>{name}</td>
                <td title={String(r.beta[i])}>{fmt(r.beta[i])}</td>
                <td title={r.se[i] == null ? 'Unavailable' : String(r.se[i])}>{fmt(r.se[i])}</td>
                <td>{fmt(r.stat[i])}</td>
                <Probability value={r.p[i]} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {r.vif && <section className="md-scroll"><h3>Collinearity</h3>
        <table><thead><tr><th>Variable</th><th>VIF</th><th>Tolerance</th></tr></thead>
        <tbody>{r.vif.map(([v,t]: number[],i: number)=><tr key={i}><td>{r.names[i+1]}</td><td>{fmt(v)}</td><td>{fmt(t)}</td></tr>)}</tbody></table></section>}
      {r.predtable && <section className="md-scroll"><h3>Confusion matrix</h3>
        <table data-probit-table=""><thead><tr><th>Count</th><th>Positive (1)</th><th>Negative (0)</th></tr></thead>
          <tbody>{predictionRows(r.predtable).map(([label,pos,neg])=>
            <tr key={label}><th>{label}</th><td>{pos}</td><td>{neg}</td></tr>)}</tbody></table></section>}
      {r.marginal && <section className="md-scroll"><h3>Marginal effects</h3>
        <table><thead><tr><th>Variable</th><th>Effect</th><th>Std. Error</th><th>z-value</th><th>Probability</th></tr></thead>
        <tbody data-marginal-effects="">{r.names.slice(1).map((v: string,i: number)=><tr key={v}><td>{v}</td><td>{fmt(r.slopes![i])}</td><td>{fmt(r.marginal.se[i])}</td>
          <td>{fmt(r.marginal.stat[i])}</td><Probability value={r.marginal.p[i]}/></tr>)}</tbody></table></section>}
      {impactTables(r).map((impact,index)=><React.Fragment key={impact.method}><h3>Spatial impacts · {impact.method}</h3>
        <section className="md-scroll"><table id={index?'model-impacts-'+impact.method:'model-impacts-table'}>
          <thead><tr><th>Variable</th><th>Direct</th><th>Indirect</th><th>Total</th></tr></thead>
          <tbody>{impact.rows.map((v: ModelsRowItem)=><tr key={v.name}><td>{v.name}</td><td>{fmt(v.direct)}</td>
            <td>{fmt(v.indirect)}</td><td>{fmt(v.total)}</td></tr>)}</tbody>
        </table></section></React.Fragment>)}
      <h3>Regression diagnostics</h3>
      <section className="md-scroll">
        <table id="model-diagnostics">
          <thead>
            <tr>
              <th>Test</th>
              <th>Value</th>
              <th>DF</th>
              <th>Statistic</th>
              <th>Probability</th>
            </tr>
          </thead>
          <tbody>
            {r.diagnostics.map((d: ModelsDiagnosticItem, i: number) => (
              <tr key={i} data-diagnostic={d.id}>
                <td>{d.name}</td>
                <td>{fmt(d.value)}</td>
                <td>{d.df ?? '—'}</td>
                <td title={String(d.stat)}>{fmt(d.stat)}</td>
                <Probability value={d.p} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// Place all marks in a common SVG coordinate system. Point selection and
// source-table order remain independent of sorting and highlighting.
function box(values: number[]) {
  let lo = Infinity,
    hi = -Infinity;
  for (const x of values)
    if (Number.isFinite(x)) {
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
  return Number.isFinite(lo) ? [lo, hi] : [0, 1];
}
function scale([lo, hi]: number[], a:number, b:number) {
  return (x: number) => (hi === lo ? (a + b) / 2 : a + ((x - lo) / (hi - lo)) * (b - a));
}
// A fixed-size backing layer replaces one DOM node per row. The selected
// overlay uses original row slots so no thinning changes membership.
function Raster({ shapes, points, labels, selected, onSelect, onPreview, onCancel }: {
  shapes?: (string | number[] | null)[];
  points?: {i: number; a: number; b: number}[];
  labels: number[] | undefined;
  selected: Set<number>;
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const h = points ? 235 : 250;
  const brush = useMapBrush(shapes!, { onSelect, onPreview, onCancel }, pick);
  const layer = useMemo(() => {
    const base = document.createElement('canvas');
    base.width = 1500;
    base.height = h * 3;
    const ctx = base.getContext('2d')!;
    ctx.scale(3, 3);
    const rows: (Path2D | number[])[] = [];
    function draw(c: CanvasRenderingContext2D, i: number, active: boolean) {
      const item = rows[i];
      if (!item) return;
      c.fillStyle = active ? highlight : labels ? dot(labels[i]) : '#176ca3';
      if (item instanceof Path2D) c.fill(item, 'evenodd');
      else {
        const radius = active ? 2 : 1.15;
        c.fillRect(item[0] - radius, item[1] - radius, 2 * radius, 2 * radius);
      }
    }
    if (points) {
      for (const p of points) rows[p.i] = [p.a, p.b];
    } else {
      shapes!.forEach((shape: string | number[] | null, i: number) => {
        if (shape) rows[i] = Array.isArray(shape) ? shape : new Path2D(shape);
      });
    }
    rows.forEach((_, i) => draw(ctx, i, false));
    return { base, rows, draw };
  }, [shapes, points, labels, h]);
  React.useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.resetTransform();
    ctx.clearRect(0, 0, 1500, h * 3);
    ctx.globalAlpha = selected.size ? 0.4 : 1;
    ctx.drawImage(layer.base, 0, 0);
    ctx.globalAlpha = 1;
    ctx.scale(3, 3);
    for (const i of selected) layer.draw(ctx, i, true);
    if (brush.box) {
      const [x, y, r, b] = brush.box as number[];
      ctx.fillStyle = '#2280d325';
      ctx.strokeStyle = '#0767b9';
      ctx.fillRect(x, y, r - x, b - y);
      ctx.strokeRect(x, y, r - x, b - y);
    }
    ctx.resetTransform();
  }, [layer, selected, h, brush.box]);
  function pick([x, y]: number[]) {
    const ctx = ref.current!.getContext('2d')!;
    let best = 16,
      slot;
    for (let i = layer.rows.length - 1; i >= 0; i--) {
      const item = layer.rows[i];
      if (!item) continue;
      if (item instanceof Path2D) {
        if (ctx.isPointInPath(item, x, y, 'evenodd')) {
          slot = i;
          break;
        }
      } else {
        const d = (item[0] - x) ** 2 + (item[1] - y) ** 2;
        if (d < best) {
          slot = i;
          best = d;
        }
      }
    }
    return slot == null ? [] : [slot];
  }
  return (
    <canvas
      ref={ref}
      width={1500}
      height={h * 3}
      id={points ? undefined : 'model-chart'}
      className={points ? 'md-cloud' : 'md-map'}
      aria-label={points ? 'Observations' : 'Cluster Map'}
      data-slots={points?.length ?? shapes!.length}
      {...(points ? {} : brush.bind)}
    />
  );
}
function Marks({ keys, x, y, xName, yName, labels, selected, onSelect, onPreview, onCancel, chartId }: {
  keys: string[];
  x: number[];
  y: number[];
  xName: string;
  yName: string;
  labels?: number[];
  selected: Set<number>;
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  chartId: string;
}) {
  const [xb, yb, points] = useMemo(() => {
    const xb = box(x),
      yb = box(y);
    const sx = scale(xb, 59, 482),
      sy = scale(yb, 194, 15);
    return [
      xb,
      yb,
      keys.flatMap((key: string, i: number) =>
        Number.isFinite(x[i]) && Number.isFinite(y[i]) ? [{ key, i, a: sx(x[i]), b: sy(y[i]) }] : []
      ),
    ];
  }, [x, y, keys]);
  const brush = useBrush(
    points,
    ([l, t, r, b]: number[]) => points.filter((p: ModelsPointItem) => p.a >= l && p.a <= r && p.b >= t && p.b <= b).map((p: ModelsFilterItem) => p.i),
    { onSelect, onPreview, onCancel },
    ([x, y]: number[], slot?: string) => {
      if (slot != null) return [Number(slot)];
      let best = 25,
        nearest = null;
      for (const p of points) {
        const d = (p.a - x) ** 2 + (p.b - y) ** 2;
        if (d < best) {
          best = d;
          nearest = p.i;
        }
      }
      return nearest == null ? [] : [nearest];
    }
  );
  const dense = points.length > 3000;
  const marks = dense
    ? []
    : points.map(({ key, i, a, b }: { key: string; i: number; a: number; b: number }) => (
        <circle
          key={i}
          data-slot={i}
          cx={a}
          cy={b}
          r={selected.has(i) ? 4.4 : 3.5}
          fill={selected.has(i) ? highlight : labels ? dot(labels[i]) : '#176ca3'}
          stroke="white"
          strokeWidth=".6"
          opacity={selected.size && !selected.has(i) ? 0.42 : 0.92}
          onClick={(e) => {
            if (e.detail === 0) onSelect([i], mode(e));
          }}
        >
          <title>{key + ' · ' + fmt(x[i]) + ' / ' + fmt(y[i])}</title>
        </circle>
      ));
  return (
    <svg
      className="md-plot"
      id={chartId}
      viewBox="0 0 500 235"
      aria-label={yName + ' against ' + xName}
      {...brush.bind}
    >
      <rect x="59" y="15" width="423" height="179" fill="#f8fafc" stroke="#d4e1e9" />
      {yb[0] < 0 && yb[1] > 0 && (
        <path d={'M59 ' + scale(yb, 194, 15)(0) + 'h423'} stroke="#7292a9" strokeDasharray="4 4" />
      )}
      <g fontSize="10" fill="#537185">
        <text x="60" y="209">
          {fmt(xb[0])}
        </text>
        <text x="482" textAnchor="end" y="209">
          {fmt(xb[1])}
        </text>
        <text x="53" textAnchor="end" y="18">
          {fmt(yb[1])}
        </text>
        <text x="53" textAnchor="end" y="194">
          {fmt(yb[0])}
        </text>
        <text x="270" y="226" textAnchor="middle">
          {xName}
        </text>
        <text transform="translate(18,105) rotate(-90)" textAnchor="middle">
          {yName}
        </text>
      </g>
      {dense && (
        <foreignObject width="500" height="235" pointerEvents="none">
          <Raster points={points} labels={labels} selected={selected} />
        </foreignObject>
      )}
      {marks.filter((_: unknown, i: number) => !selected.has(points[i].i))}
      {marks.filter((_: unknown, i: number) => selected.has(points[i].i))}
      {brush.overlay}
    </svg>
  );
}

function ResultsTable({ keys, result: r, selected, onSelect }: {
  keys: string[];
  result: DialogResult;
  selected: Set<number>;
  onSelect: SelectSlots;
}) {
  const [page, go] = useState(0),
    [focus, filter] = useState(false);
  const { headings, row } = tableData(keys, r);
  const all = useMemo(() => keys.map((_, i) => i), [keys]);
  const slots = focus ? Array.from(selected) : all;
  const pages = Math.max(1, Math.ceil(slots.length / 100));
  const at = Math.min(page, pages - 1);
  return (
    <>
      <div className="md-line">
        <h3>{cutsOnly(r)?'Region membership':r.labels ? 'Cluster membership' : 'Pred. Val. and Res.'}</h3>
        <label className="md-inline">
          <input
            type="checkbox"
            checked={focus}
            onChange={(e) => {
              filter(e.target.checked);
              go(0);
            }}
          />
          Selected only
        </label>
      </div>
      <section className="md-scroll md-rows">
        <table id="model-rows">
          <thead>
            <tr>
              {headings.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.slice(at * 100, (at + 1) * 100).map((i) => (
              <tr
                key={i}
                data-slot={i}
                aria-selected={selected.has(i)}
                tabIndex={0}
                onClick={(e) => onSelect([i], mode(e))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect([i], mode(e));
                  }
                }}
              >
                {row(i).map((v, j) => (
                  <td key={j} title={String(v)}>
                    {j ? fmt(v as number|null) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {!slots.length && <p>No rows selected.</p>}
      {pages > 1 && (
        <div className="md-line">
          <button type="button" disabled={!at} onClick={() => go(at - 1)}>
            Previous
          </button>
          {at + 1} / {pages}
          <button type="button" disabled={at + 1 === pages} onClick={() => go(at + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}

export function buildGeometry(geometry: StudyGeometry[]) {
  const rows = (geometry || []).map((g: StudyGeometry) =>
    g?.type === 'Polygon'
      ? g.coordinates
      : g?.type === 'MultiPolygon'
      ? g.coordinates.flat()
      : g?.type === 'Point'
      ? [[g.coordinates]]
      : []
  );
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const project = ([lon, lat]: number[]) => [
    lon,
    (-Math.asinh(Math.tan((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)) * 180) / Math.PI,
  ];
  for (const row of rows)
    for (const ring of row)
      for (const point of ring) {
        const [x, y] = project(point);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  if (!Number.isFinite(minX)) return [];
  const zoom = maxX === minX && maxY === minY ? 1 : Math.min(480 / (maxX - minX), 235 / (maxY - minY));
  const xy = (p: number[]) => {
    const [x, y] = project(p);
    return [250 + (x - (minX + maxX) / 2) * zoom, 125 + (y - (minY + maxY) / 2) * zoom].map(
      (v) => Math.round(v * 100) / 100
    );
  };
  return rows.map((row: number[][][], i: number) =>
    geometry[i]?.type === 'Point'
      ? xy(row[0][0])
      : row.map((ring: number[][]) => 'M' + ring.map((p: number[]) => xy(p).join(',')).join('L') + 'Z').join('')
  );
}
export function ClusterView({ labelFor=(v: string)=>v,tree, mapStyle={}, data, result: r, selected, onSelect, onPreview, onCancel, onCut, onReorder }: {
  labelFor?: (field: string) => string;
  tree?: ModelsTree | false | null;
  mapStyle?: ModelsMapStyle;
  data: ModelsData;
  result: ClusterResult;
  selected: Set<number>;
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  onCut?: (k: number) => void;
  onReorder?: (from: number, to: number) => void;
}) {
  const shapes = useMemo(() => buildGeometry(data.geometry), [data.geometry]);
  const t=usePlotText();
  const brush = useMapBrush(shapes, { onSelect, onPreview, onCancel,shape:mapStyle.shape });
  const groups = useMemo(() => {
    const groups = r.sizes.map(():number[] => []);
    r.labels.forEach((g: number, i: number) => groups[g - 1].push(i));
    return groups;
  }, [r]);
  return (
    <>
      <div hidden={!!tree&&tree.page!=='map'} className={shapes.length?'cluster-map-panel':undefined}>
      {shapes.length > 0 ? (
        <>
          <h3>{t('Cluster Map')}</h3>
          {shapes.length > 3000 ? (
            <Raster
              {...{ onPreview, onCancel }}
              shapes={shapes}
              labels={r.labels}
              selected={selected}
              onSelect={onSelect}
            />
          ) : (
            <svg
              {...brush.bind}
              id="model-chart"
              className="md-map" style={{background:mapStyle.background}} data-shape={mapStyle.shape??'rectangle'}
              viewBox="0 0 500 250"
              aria-label="Cluster Map"
            >
              {shapes.map((shape: string | number[] | null, i: number) => {
                if (!shape) return null;
                const style = {
                  stroke: selected.has(i)?highlight:'white',
                  strokeWidth: selected.has(i)?1.35:0.55,
                  fill: dot(r.labels[i]),
                  opacity: selected.size && !selected.has(i) ? 0.48 : 1,
                  'data-slot': i,
                  onClick: (e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) => onSelect([i], mode(e)),
                };
                const label = (
                  <title>{data.keys[i]+' · Cluster '+r.labels[i]}</title>
                );
                return Array.isArray(shape) ? (
                  <circle key={i} {...style} cx={shape[0]} cy={shape[1]} r={3}>
                    {label}
                  </circle>
                ) : (
                  <path key={i} {...style} d={shape} fillRule="evenodd">
                    {label}
                  </path>
                );
              })}
              {brush.overlay}
            </svg>
          )}
        </>
      ) : (
        <Marks
          {...{ onPreview, onCancel }}
          keys={data.keys}
          x={r.projected?.[0]||data.columns[r.x[0]]}
          y={r.projected?.[1]||r.projected?.[0]||data.columns[r.x[1] || r.x[0]]}
          xName={r.x[0]}
          yName={r.x[1] || r.x[0]}
          labels={r.labels}
          selected={selected}
          onSelect={onSelect}
          chartId="model-chart"
        />
      )}
      <div id="cluster-legend">
        {groups.map((slots: number[], i: number) => (
          <button type="button" data-label={i + 1} key={i} onClick={(e) => onSelect(slots, mode(e))}
            draggable={!!onReorder}
            title={onReorder?'Drag to reorder, or press Alt + ↑ / ↓':undefined}
            onDragStart={e=>e.dataTransfer.setData('application/x-geoda-cluster',String(i))}
            onDragOver={e=>{if(onReorder)e.preventDefault()}}
            onDrop={e=>{
              if(!onReorder)return;
              e.preventDefault();
              const text=e.dataTransfer.getData('application/x-geoda-cluster');
              if(/^\d+$/.test(text))onReorder(+text,i);
            }}
            onKeyDown={e=>{
              if(onReorder && e.altKey && ['ArrowUp','ArrowDown'].includes(e.key)){
                e.preventDefault();onReorder(i,i+(e.key==='ArrowUp'?-1:1));
              }
            }}>
            <span style={{ background: dot(i + 1) }} />
            {t('Cluster')} {i + 1} · {slots.length}
          </button>
        ))}
      </div>
      </div>
      {r.merges?.length > 0 && <Dendrogram display={tree} result={r} keys={data.keys} {...{selected,onSelect,onPreview,onCancel,onCut,dot,highlight,mode}}/>}
      {r.merges?.length>0&&r.options?.linkage&&<LinkageCutSensitivity key={data.name+":"+r.n} result={r} onSelect={onSelect}/>}
      {r.loss?.contributions && <ClusterDissimilarity result={r} keys={data.keys} {...{selected,onSelect,onCut}}/>}
      {r.steps && <TreeSteps key={JSON.stringify([r.x,r.options])} result={r} keys={data.keys} onSelect={onSelect}/>}
      <h3 hidden={!!tree&&tree.page!=='summary'}>{t('Cluster centers · original units')}</h3>
      <section hidden={!!tree&&tree.page!=='summary'} className="md-scroll">
        <table>
          <thead>
            <tr>
              {[t('Cluster'), t('Count'), t('Within SS'), ...r.x.map(labelFor)].map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.centers.map((row: number[], i: number) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{r.sizes[i]}</td>
                <td>{fmt(r.groups[i])}</td>
                {row.map((v: number, j) => (
                  <td key={j}>{fmt(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function ReportSections({result,report,tree}: { result: DialogResult; report: ModelsReport; tree: ModelsTree | false | null }){
  const t=usePlotText();
  const links=cutsOnly(result)?[['#model-cuts','Cuts']]:result.labels
    ? [['#model-chart','Cluster Map'],...(result.merges?.length?[['.md-tree','Dendrogram'],['.md-metrics','Summary']]:[])]
    : [['#model-coefficients','Coefficients'],['#model-diagnostics','Diagnostics'],['#model-chart','Residual Plot']];
  links.push(['#model-rows',(result.labels||cutsOnly(result))?'Membership':'Pred. Val. and Res.']);
  function jump(target: string){
    if(tree)tree.change(target==='#model-chart'?'map':target==='.md-tree'?'tree':'summary');
    requestAnimationFrame(()=>{
    const panel=report.current,section=panel?.querySelector(target);
    if(section)panel!.scrollTop+=section.getBoundingClientRect().top-panel!.getBoundingClientRect().top-10;
    });
  }
  return <div className="md-jump" aria-label="Results">
    {links.map(([target,name])=><button key={target} onClick={()=>jump(target)}>{t(name)}</button>)}
    <button onClick={()=>{if(tree)tree.change('summary');report.current!.scrollTop=0}}>{t('Back to Summary')}</button>
  </div>;
}

function Output({ epoch,labelFor,tree,mapStyle,output, data, reportData, onRefit, selected, onSelect, changed, onPreview, onCancel, onCut, run, onReorder }: {
  epoch: number|string;
  labelFor: (field: string) => string;
  tree: ModelsTree | false | null;
  mapStyle: ModelsMapStyle;
  output: [string, (value: string) => void];
  data: ModelsData;
  reportData: ModelsReportData;
  onRefit?: (point: import('./elbowCurve.ts').ElbowPoint) => void;
  selected: Set<number>;
  onSelect: SelectSlots;
  changed: boolean | null;
  onPreview: SelectSlots;
  onCancel: () => void;
  onCut?: (k: number) => void;
  run: RunModel;
  onReorder?: (from: number, to: number) => void;
}) {
  const t=usePlotText();
  const { result: r, config } = reportData;
  const partition=config.model==='ward'||partitions.includes(config.model),downloadReport=useRef<HTMLButtonElement>(null);
  const text=useMemo(()=>partition&&r.labels?partitionText(data.name,config,r,labelFor,t):null,
    [partition,data.name,config,r,labelFor,t]);
  const [eqIndex,setEqIndex]=useState(0);
  const [period,setPeriod]=useState(0);
  const activePeriod=r.wide?.periods[period]===undefined?0:period;
  const plotted=r.wide?{fitted:r.wide.fitted.map((v: number[])=>v[activePeriod]),residuals:r.wide.residuals.map((v: number[])=>v[activePeriod])}:r.equations?.[eqIndex] ?? r.equations?.[0] ?? r;
  return (
    <article id="model-output" data-model={config.model} data-hierarchy-page={tree&&tree.page}>
      <div className="md-line">
        <strong>{t('Summary of Output')}</strong>
        <div>
          <button type="button" id="model-export" onClick={()=>partition?downloadReport.current?.click():download(config.model+'-report.txt',modelReport(data.name,config,r,labelFor))}>
            {t('Save to File')}
          </button>{' '}
          {r.report?.latex&&<button type="button" id="model-tex" onClick={()=>download(config.model+'.tex',r.report.latex+'\n')}>LaTeX</button>}
          <button type="button" id="model-csv" onClick={() => exportCSV(data.keys, r)}>
            {t('Results CSV')}
          </button>
          {!r.labels && <button type="button" id="model-json" onClick={()=>
            download(config.model+'-results.json', JSON.stringify({version:1,dataset:data.name,keys:data.keys,spec:config,result:r})+'\n')}>
            Results JSON
          </button>}
        </div>
      </div>
      <h2>{heading(config.model,config.options,t)}</h2>
      <p>
        {r.labels
          ? config.x.map(labelFor).join(', ') + ' · '+ (config.options ? describe(config.options as HierarchyOptions).slice(1).map(t).join(' · ') : t('Standardize (Z)'))
          : r.equations
          ? r.equations.map((e: ModelsEquationItem)=>e.y+' ~ 1 + '+e.names.slice(1).join(' + ')).join(' · ')+' · '+choices[config.weights as keyof typeof choices]
          : cutsOnly(r) || r.regimes || r.panel || r.model === 'nslx'
          ? config.y + ' · Predictors ' + config.x.join(', ') + ' · ' +
            (r.model === 'nslx' ? config.options!.transform + ' · ' + config.options!.coords!.join(', ') : choices[config.weights as keyof typeof choices])
          : config.y + ' ~ 1 + ' + r.names.slice(1, r.e_filtered ? -1 : undefined).join(' + ') + ' · ' + choices[config.weights as keyof typeof choices]}{' '}
        · {r.n??r.regionalization?.labels.length} {t('observations')}
      </p>
      {r.instruments && <p>Instruments · {r.instruments.join(', ')}<br/>
        Variance denominator · {r.solver.sig2n_k ? 'n − k' : 'n'}
        {(['gm_lag','gm_sdm','gns','gm_lag_endog_regimes'].includes(r.model) || (r.solver?.estimator??r.model)?.startsWith('gm_combo')) && ' · Predictions use the reduced form. Residuals use the observed spatial lag.'}
      </p>}
      {r.warnings?.map((note: string) => <p key={note} className="md-notice">{note}</p>)}
      {methodNote(r) && <p className="md-notice">{methodNote(r)}</p>}
      {changed && <p className="md-notice">{t('Inputs changed. Run to update these results.')}</p>}
      {r.labels && !changed && <SaveHierarchy key={config.options?.linkage||config.model} {...{data,run,output}} onSaved={tree?()=>tree.change('map'):undefined} result={r}/>}
      {!cutsOnly(r)&&<Numbers result={r} />}
      {partition&&(!tree||tree.page==='summary')&&<details data-partition-report="">
        <summary>{t('Cluster summary')}</summary>
        <ReportTextArea title={t('Cluster summary')} saveRef={downloadReport} name={config.model+'-report'} text={text!} epoch={epoch} height={310}/>
      </details>}
      {['kmeans','kmedians'].includes(config.model) && r.labels && config.options && <PartitionSummary labelFor={labelFor} keys={data.keys} result={r} {...{onSelect,selected,dot,onRefit}}/>}
      {cutsOnly(r)?<section id="model-cuts">
        <h3>Regional cuts</h3>
        {r.regionalization!.cuts.map((cut: ModelsCutItem,i: number)=><p key={i}>Rows {cut.edge.join(' and ')} · {cut.sse==null?'Score':'Residual SS'} {fmt(cut.sse??cut.score)}</p>)}
      </section>:r.labels ? (
        <ClusterView
          {...{ labelFor,onPreview, onCancel, onCut, onReorder, mapStyle, tree }}
          data={data}
          result={r}
          selected={selected}
          onSelect={onSelect}
        />
      ) : (
        <>
          <RegressionTables result={r} />
          {r.equations && <>
            <h3>Cross-equation error correlations</h3>
            <section className="md-scroll"><table id="model-system"><thead><tr><th>Outcome</th><th>Variance</th>{r.lambda&&<th>λ</th>}
              {r.equations.map((eq: ModelsEquationItem)=><th key={eq.y}>{eq.y}</th>)}</tr></thead><tbody>
              {r.equations.map((eq: ModelsEquationItem,i: number)=><tr key={eq.y}><td>{eq.y}</td><td>{fmt(eq.sigma2)}</td>{r.lambda&&<td>{fmt(r.lambda[i])}</td>}
                {r.corr[i].map((v: number,j: number)=><td key={j}>{fmt(v)}</td>)}</tr>)}</tbody></table></section>
            {r.lambda_inference && <section className="md-scroll"><table><thead><tr><th>Outcome</th><th>λ</th><th>Std. error</th><th>z</th><th>p</th></tr></thead>
              <tbody>{r.equations.map((eq: ModelsEquationItem,i: number)=><tr key={eq.y}><td>{eq.y}</td>{['beta','se','stat','p'].map(k=><td key={k}>{fmt(r.lambda_inference[k][i])}</td>)}</tr>)}</tbody></table></section>}
            <label>Plot equation <select value={r.equations[eqIndex]?eqIndex:0} onChange={e=>setEqIndex(Number(e.target.value))}>
              {r.equations.map((eq: ModelsEquationItem,i: number)=><option key={eq.y} value={i}>{eq.y}</option>)}</select></label>
          </>}
          {r.wide && <label>Plot period <select value={activePeriod} onChange={e=>setPeriod(Number(e.target.value))}>
            {r.wide.periods.map((v: number,i: number)=><option key={v} value={i}>{v}</option>)}</select></label>}
          <h3>Residual plot</h3>
          <Marks
            {...{ onPreview, onCancel }}
            keys={data.keys}
            x={plotted.fitted!}
            y={plotted.residuals!}
            xName="Predicted value"
            yName="Residual"
            chartId="model-chart"
            selected={selected}
            onSelect={onSelect}
          />
          <p>Drag to brush observations. Highlighted probabilities are ≤ 0.05.</p>
        </>
      )}
      <ResultsTable keys={data.keys} result={r} selected={selected} onSelect={onSelect} />
    </article>
  );
}

export function Models({ time:periods,epoch, view, regression, record, initialFit, kind, data, selected, onSelect, onClose, run, onPreview, onCancel }: {
  time: LegacyRecord;
  epoch: number|string;
  view?: ModelsView;
  regression?: {fieldOrder:string[];reportLog:string[];activeWeights:string;classic?:ClassicOptions;fields?:string[]};
  record: RecordView;
  initialFit?: LegacyRecord;
  kind: string;
  data: ModelsData;
  selected: number[];
  onSelect: SelectSlots;
  onClose: () => void;
  run: RunModel;
  onPreview: SelectSlots;
  onCancel: () => void;
}) {
  const reg = kind === 'regression';
  const times=periods;
  const classic=regression?.classic;
  const [picker,browse]=useState(false);
  const settingsPane=useRef<HTMLDivElement>(null);
  const [flags,reportFlags]=useState(()=>({
    whiteTest:classic?.whiteTest??false,predictions:classic?.predictions??false,coefficientMatrix:classic?.coefficientMatrix??false
  }));
  const activeWeights=regression?.activeWeights;
  const lastWeights=useRef(activeWeights);
  const labelFor=(v: string)=>periodLabel(times,v);
  const names=expandedColumns(regression?.fieldOrder?.filter(f=>Object.hasOwn(data.columns,f))??Object.keys(data.columns),times);
  const startY = names.includes(data.y) ? data.y : names.at(-1);
  const chapter=kind==='ward' && communityFields.every(c=>names.includes(c));
  const saved=kind==='ward'||partitions.includes(kind)?view:null;
  const fitted=saved&&partitions.includes(saved.kind)?partitionSpec(saved):null;
  const restored=useMemo<ModelsRestored | null>(()=>reg && view?.kind==='regression'?restoreRegression(view) as ModelsRestored:null,[reg,view]);
  const opts: Partial<ModelsRestored['options']>=restored?.options??{};
  const mask=(key: 'slx_vars' | 'cols2regi')=>restored?.x.filter((_: unknown,i: number)=>opts[key]?.[i]===false)??[];
  const restoredPeriods=()=>opts.wide?.y.slice(1).map((outcome: string,t: number)=>({
    outcome,inputs:Object.fromEntries(restored!.x.map((field: string,i: number)=>[field,opts.wide!.x[i][t+1]]))
  }))??[];
  const [hierarchy,setHierarchy]=useState<HierarchyOptions>(()=>{
    if(saved?.kind!=='ward')return hierarchyDefaults(chapter);
    const {k,treeOrientation,hierarchyPage,shape,background,...options}=saved.options;
    return options;
  });
  const median=kind==='kmedians';
  const sdoh=(kind==='kmeans'||median) && sdohFields.every(c=>names.includes(c));
  const t=usePlotText();
  const [mapStyle,updateStyle]=useState<{shape?:string; background?:string}>(()=>({shape:saved?.options.shape,background:saved?.options.background}));
  const [fixed,setFixed]=useState(true);
  const output=useState('CL');
  const [treeOrientation,orient]=useState(saved?.options.treeOrientation??'right');
  const [hierarchyPage,setPage]=useState(saved?.options.hierarchyPage??'tree');
  function changePage(page: string){
    setPage(page);
    if(rhs.current)rhs.current.scrollTop=0;
  }
  const initialPartition=()=>partitionDefaults(false,median);
  const [partition,setPartition]=useState<PartitionSettingsData|null>(()=>fitted?fitted.options??null:initialPartition());
  const startX = chapter ? communityFields : partitions.includes(kind) ? [] : [...new Set([data.x, data.y].filter((v) => names.includes(v) && (!reg || v !== startY)))];
  const [model, setModel] = useState(restored?.model??classic?.estimator??(reg ? 'ols' : kind));
  const [x, setX] = useState(restored?.x??saved?.fields??regression?.fields?.slice(1)??(regression?[]:startX));
  const [y, setY] = useState(restored?.y??regression?.fields?.[0]??(regression?'':startY));
  const [editingX,expandX]=useState(!x.length);
  const [weightScale,setWeightScale]=useState(restored?.weights_transform??'');
  const [observation,setObservation]=useState(opts.observation_weights??'');
  const extraKeys=reportModels.has(model)?[...advancedKeys,'name_ds','name_y','name_x',
    model==='nslx'?'name_coords':'name_w','latex','vm']:advancedKeys;
  const [advancedText,setAdvancedText]=useState(()=>JSON.stringify(Object.fromEntries(
    extraKeys.filter(k=>Object.hasOwn(opts,k)).map(k=>[k,opts[k]]))));
  const [weights, setWeights] = useState(restored?.weights??classic?.weights??(!regression&&data.hasWeights?'active':'none'));
  const [matrixVersion,bumpMatrix]=useState(0);
  useEffect(()=>{
    if(lastWeights.current===activeWeights)return;
    lastWeights.current=activeWeights;
    if(weights==='active'||weights==='none'){
      setWeights(activeWeights?'active':'none');bumpMatrix(n=>n+1);
    }
  },[activeWeights]);
  const [yend, setYend] = useState(opts.yend??[]);
  const [q, setQ] = useState(opts.q??[]);
  const [slxOrder, setSlxOrder] = useState(opts.slx_lags??1);
  // Once the user chooses a subset, new X fields remain unlagged.
  const [lagged,setLagged]=useState<string[]|null>(()=>opts.slx_vars&&restored?
    restored.x.filter((_,i)=>opts.slx_vars?.[i]!==false):null);
  const unlagged=lagged?x.filter(f=>!lagged.includes(f)):[];
  const masks=useRef(new Map<string,{fields:string[]|null;order:number}>());
  const [instrumentOrder, setInstrumentOrder] = useState(opts.w_lags??1);
  const [lagQ, setLagQ] = useState(opts.lag_q??true);
  const [adjustVariance, setAdjustVariance] = useState(opts.sig2n_k??false);
  const spatialDefault=(m: string,o: Partial<RegimeOptions>)=>m==='gm_sdm'||(m==='gm_lag'&&o.regime_mode!=='separate');
  const robustOption=opts.robust?.toLowerCase();
  const [robust, setRobust] = useState(robustOption==='ogmm'&&!opts.regimes&&opts.ogmm_mode!=='optimal'?'spreg_ogmm':robustOption==='classic'?'':robustOption??(opts.regimes && spatialDefault(model,opts)?'white':''));
  const [ak, setAk] = useState(opts.spat_diag??(['gm_lag','gm_sdm'].includes(model)&&robustOption!=='hac'));
  const [strictRho,setStrictRho]=useState(opts.hard_bound===true);
  const [kernel, setKernel] = useState(opts.kernel??{x:'', y:'', bandwidth:''});
  const [updates, setUpdates] = useState<number|string>(opts.max_iter??1);
  const gmm = Object.hasOwn(gmmModels, model);
  const iv = ['tsls','gm_lag','gm_sdm'].includes(model);
  const durbin = ['sdm','sdem','gm_sdm','gns'].includes(model);
  const searching=model.startsWith('stge_')||model.startsWith('gets_');
  const endogenousRegions=model.endsWith('_endog_regimes');
  const skater=model==='skater_reg'||endogenousRegions;
  const [scorer,setScorer]=useState(opts.criterion==='attributes'?'attributes':opts.scorer??'ols');
  const [center,setCenter]=useState(opts.center??'mean');
  const [reduction,setReduction]=useState(opts.reduction??'sum');
  const scoreIV=model==='skater_reg'&&scorer==='tsls';
  const [regionalCov,setRegionalCov]=useState(robustOption??'default');
  const [regionalDf,setRegionalDf]=useState(opts.sig2n_k==null?'default':opts.sig2n_k?'df':'n');
  const [regionalTests,setRegionalTests]=useState(opts.spat_diag==null?'default':opts.spat_diag?'yes':'no');
  const [autoRegions,setAutoRegions]=useState(endogenousRegions && opts.n_clusters==null);
  const [threshold,setThreshold]=useState(String(opts.p_value??0.01));
  const [regions,setRegions]=useState(String(opts.n_clusters??3));
  const [quorum,setQuorum]=useState(String(opts.quorum??(endogenousRegions?'':10)));
  const system = model==='three_sls' || model==='sur' || model.startsWith('sur_');
  const systemIV = ['three_sls','sur_lag_iv'].includes(model);
  const newEquation=(): EquationFields=>({y:'',x:[],yend:[],q:[]});
  const [equations,setEquations]=useState(()=>opts.equations?.map((e: EquationFields)=>({...newEquation(),...e}))??[newEquation()]);
  const [iterate,setIterate]=useState(opts.iter??false);
  const updateEquation=(index: number,patch: LegacyRecord)=>setEquations(list=>list.map((v,i)=>index===i?{...v,...patch}:v));
  const [timeEffects,setTimeEffects]=useState(opts.time_effects??false);
  const [panelWX,setPanelWX]=useState(!!opts.slx_lags);
  const [hausman,setHausman]=useState(opts.hausman??false);
  const defaultImpacts=(m: string)=>['gm_lag','sdm','gm_sdm','gns','panel_lag_fe','panel_lag_re'].includes(m)?'simple':'none';
  const [impacts,setImpacts] = useState(opts.spat_impacts??defaultImpacts(model));
  const canImpact = ['lag','sdm','gm_sdm','gns','gm_lag','panel_lag_fe','panel_lag_re'].includes(model) || model.startsWith('gm_combo');
  const regionalLag=model==='gm_lag_endog_regimes';
  const requiredIV = scoreIV || model === 'tsls' || model==='tsls_endog_regimes' || model.startsWith('gm_endog_error');
  const spatialIV = ['gm_lag','gm_sdm','gns'].includes(model) || model.startsWith('gm_combo');
  const [fullWeights, setFullWeights] = useState(opts.full_weights??false);
  const randomGmm = model === 'panel_gm_error_re';
  const pooledGmm = model === 'panel_gm_error_pool';
  const iterative = pooledGmm || (gmm && /_(hom|het)$/.test(model));
  const advanced = Object.hasOwn(advancedModels, model);
  const panel = model.startsWith('panel_');
  const spatialPanel = pooledGmm || randomGmm || ['panel_lag_fe', 'panel_error_fe', 'panel_error_pool', 'panel_lag_re', 'panel_error_re','panel_error_re_legacy'].includes(model);
  const gmmRegimes=gmm || model==='gmm_error';
  const lagByGroup=['gm_lag','gm_sdm'].includes(model);
  const combo=model.startsWith('gm_combo') || (model==='gmm_error' && opts.add_wy);
  const [mixed,setMixed]=useState(!!opts.regimes && opts.regime_mode!=='separate' &&
    (opts.regime_mode==='joint' || opts.constant_regi==='one' || !!opts.cols2regi?.includes(false) ||
     (lagByGroup||combo ? !opts.regime_lag_sep :
      ['ols','slx'].includes(model) ? Array.isArray(opts.cols2regi) || !!opts.constant_regi || opts.regime_err_sep===false :
      opts.regime_err_sep!==true && opts.regime_lag_sep!==true)));
  const [gmmWX,setGmmWX]=useState(gmmRegimes ? opts.slx_lags??0 : 0);
  const [momentMatrix,setMomentMatrix]=useState(opts.A1??'default');
  const [allowBoundary,setSoftBound]=useState(opts.hard_bound==null?null:!opts.hard_bound);
  const jointDurbin=['sdm','sdem','gm_sdm'].includes(model);
  const wxOrder=gmmRegimes?gmmWX:(jointDurbin||model==='slx'||(model==='tsls'&&panelWX)?slxOrder:0);
  const regimeTerms=[...x,...Array.from({length:wxOrder},(_,i)=>x.filter((v: string)=>gmmRegimes||!unlagged.includes(v))
    .map((v: string)=>(i?'W'+(i+1):'W')+'_'+v)).flat(),...((gmmRegimes||iv)?yend:[])];
  const [systemVM,setSystemVM]=useState(opts.vm??false);
  const [systemTests,setSystemTests]=useState(opts.nonspat_diag??true);
  const [localLag,setLocalLag]=useState(opts.regime_lag_sep??false);
  const [step1c,setStep1c]=useState(opts.step1c??false);
  const [exactIV,setExactIV]=useState(opts.inv_method==='true_inv');
  const [arc,setArc]=useState(opts.distance_metric?.toLowerCase()==='arc');
  const [optim,setOptim]=useState(opts.optim??'newton');
  const [distance,setDistance]=useState(opts.dissimilarity??'euclidean');
  const [islands,setIslands]=useState(opts.islands??'reject');
  const [shared,setShared]=useState(()=>[...(opts.constant_regi==='one'?['CONSTANT']:[]),...regimeTerms.filter((_,i)=>opts.cols2regi?.[i]===false)]);
  const [varianceChoice,setGroupVariance]=useState(opts.regime_err_sep);
  const groupVariance=varianceChoice??(robust!=='hac');
  const [estimator,setEstimator]=useState(opts.estimator??'het');
  const [includeWy,setIncludeWy]=useState(opts.add_wy??false);
  const [regimes, setRegimes] = useState(opts.regimes??'');
  const jointGmm=gmmRegimes && !!regimes && mixed;
  const regimeCombo=model.startsWith('gm_combo') || (model==='gmm_error' && includeWy);
  const jointHom=gmmRegimes && (model==='gmm_error'?estimator==='hom':model.endsWith('_hom'));
  const hom=(model==='gmm_error'?estimator==='hom':gmm&&model.endsWith('_hom'));
  const het=(model==='gmm_error'?estimator==='het':gmm&&model.endsWith('_het'));
  const softBound=allowBoundary??(regimes ? (!mixed||regimeCombo) : regimeCombo && (hom||het));
  const ivHet=het && (model.startsWith('gm_combo')||model.startsWith('gm_endog_error')||model==='gmm_error'&&(includeWy||yend.length>0));
  const regimeUpdates=!!regimes && model==='gmm_error' && estimator!=='kp98';
  const [unit, setUnit] = useState(opts.unit??'');
  const [time, setTime] = useState(opts.time??'');
  const [suffix, setSuffix] = useState(opts.key_time_suffix??false);
  const [coords, setCoords] = useState<string[]>(opts.coords??['', '']);
  const [neighbors, setNeighbors] = useState<number|string>(opts.neighbors??10);
  const [transform, setTransform] = useState(opts.transform??'exponential');
  const [moran,setMoran]=useState(opts.moran===true);
  const [general,setGeneral]=useState(opts.nonspat_diag!==false);
  const [spatialTests,setSpatialTests]=useState(opts.spat_diag??opts.lm_tests??false);
  const [predflag,setPredflag]=useState(!!opts.predflag);
  const [scalem,setScalem]=useState(opts.scalem??'phimean');
  const [inferenceOpen,setInferenceOpen]=useState(!!(opts.robust||opts.spat_diag||opts.vif||opts.spat_impacts||opts.moran));
  const offerDwh=iv && !regimes && (!robust || (model==='tsls' && ['white','hac','spreg_ogmm'].includes(robust)));
  const [dwh,setDwh]=useState(opts.dwh??opts.nonspat_diag??(model==='tsls'));
  const [vif,setVif]=useState(opts.vif??false);
  const [wideRows,setWideRows]=useState(restoredPeriods);
  const [wideMode,setWideMode]=useState(!!opts.wide);
  const wide=panel&&wideMode;
  const [previewPeriod,viewPeriod]=useState(0);
  function switchLayout(next:boolean){
    if(next&&!wideRows.length)setWideRows([{outcome:'',inputs:{}}]);
    setWideMode(next);
  }
  const layout=wide ? {wide:{
    periods:Array.from({length:wideRows.length+1},(_,i)=>i+1),
    y:[y,...wideRows.map((r: ModelsWideRowItem)=>r.outcome)],
    x:x.map((v: string)=>[v,...wideRows.map((r: ModelsWideRowItem)=>r.inputs[v]||'')]),
  }} : {time,...(suffix ? {key_time_suffix:true} : {unit})};
  const [mlMethod,setMLMethod]=useState(opts.method??'');
  const [epsilon,setEpsilon]=useState(opts.epsilon??'');
  const [bsk,setBSK]=useState(opts.BSK_list==='all');
  const [numericVM,setNumericVM]=useState(opts.var_flag===0);
  const offerML= ['lag','error','sdm','sdem','panel_error_pool'].includes(model);
  const offerTolerance=offerML||['panel_lag_fe','panel_error_fe','panel_lag_re','panel_error_re'].includes(model);
  const scaleAllowed=['slx','ols'].includes(model) || (!regimes && ['lag','error','sdm','sdem','tsls','gm_lag','gm_sdm','gm_error'].includes(model));
  const classicExtras = ['ols','lag','slx'].includes(model) && !regimes;
  const linearCov = ['ols','slx'].includes(model) && (!regimes||mixed);
  const needsGraph = (model==='probit' && (spatialTests||panelWX)) || (model==='sur' && spatialTests) || (advanced ? searching || skater || model.startsWith('sur_') || model==="gmm_error"  || spatialPanel || durbin || (panel && (spatialTests || panelWX || bsk)) : model !== 'tsls' || ak || panelWX);
  const baseOptions = panel ? {...layout, ...(randomGmm && {full_weights:fullWeights,...(regimes && !wide && {regimes})}), ...(pooledGmm && {max_iter:Number(updates)})}
    : model === 'nslx' ? {coords,...(arc&&{distance_metric:'Arc'}), neighbors:Number(neighbors), transform, slx_vars:x.map((name: string) => !unlagged.includes(name))}
    : model === 'slx' ? {
    slx_lags: slxOrder, slx_vars: x.map((name: string) => !unlagged.includes(name)),
  } : iv || gmm || model==='gns' ? {
    ...((requiredIV || spatialIV) && {yend, q}),
    ...(offerDwh && (dwh || model==='tsls') && {dwh}),
    ...(iv && spatialIV && strictRho && {hard_bound:true}),
    ...(iv && {sig2n_k: adjustVariance, ...(robust==='spreg_ogmm'?{robust:'ogmm',ogmm_mode:'spreg'}:robust==='ogmm'&&!regimes?{robust,ogmm_mode:'optimal'}:robust ? {robust} : regimes&&(mixed||jointDurbin)&&spatialIV?{robust:'classic'}:{}), ...((ak || spatialIV) && {spat_diag:ak})}),
    ...(iv && robust === 'hac' && {kernel:{...kernel, bandwidth:Number(kernel.bandwidth)}}),
    ...(iterative && {max_iter:Number(updates)}),
    ...(spatialIV ? {w_lags: instrumentOrder, lag_q: lagQ} : {}),
  } : undefined;
  const regimeOptions: LegacyRecord=regimes && (!advanced || gmmRegimes || jointDurbin || system) ? {
    regimes,
    ...(!system&&!mixed&&!gmmRegimes&&!['ols','slx'].includes(model)&&(model==='tsls'?{regime_err_sep:true}:
      lagByGroup?{regime_lag_sep:true,regime_err_sep:true}:{regime_mode:'separate'})),
    ...(mixed&&lagByGroup&&{regime_lag_sep:localLag,regime_err_sep:localLag}),
    ...(system && model==='sur_lag_iv' && localLag && {regime_lag_sep:true}),
    ...(!system && mixed && {constant_regi:shared.includes('CONSTANT')?'one':'many',
      cols2regi:regimeTerms.map(v=>!shared.includes(v)),...(['ols','slx'].includes(model) && {regime_err_sep:groupVariance})}),
    ...(gmmRegimes && {regime_err_sep:!mixed, ...(regimeCombo && {regime_lag_sep:!mixed}),
      ...((allowBoundary!==null || softBound) && {hard_bound:!softBound}),
      ...(gmmWX>0 && {slx_lags:gmmWX}), ...(jointHom && {A1:momentMatrix==='default'?'het':momentMatrix}),
      ...(regimeUpdates && {max_iter:Number(updates)})}),
  } : {};
  const options: LegacyRecord = {
    ...(model==='wls' && {observation_weights:observation}),
    ...(['wls','panel_pool'].includes(model)&&robust==='white'&&{robust}),
    ...(model==='skater_reg' && distance!=='euclidean' && {dissimilarity:distance}),
    ...(model==='skater_reg' && islands!=='reject' && {islands}),
    ...(system && ['sur','sur_error_ml'].includes(model) && {nonspat_diag:systemTests}),
    ...(system && spatialTests && {spat_diag:true}),
    ...(['sur_error_ml','sur_error_gm'].includes(model) && systemVM && {vm:true}),
    ...(het && step1c && {step1c:true,...(ivHet && exactIV && {inv_method:'true_inv'})}),
    ...(hom && !regimes && momentMatrix!=='default' && {A1:momentMatrix}),
    ...(gmmRegimes&&!regimes&&gmmWX>0&&{slx_lags:gmmWX}),
    ...(gmmRegimes && !regimes && allowBoundary!==null && {hard_bound:!softBound}),
    ...(searching && {p_value:Number(threshold),w_lags:instrumentOrder}),
    ...(skater && {
      ...((!endogenousRegions || quorum!=='') && {quorum:Number(quorum)}),
      ...((!endogenousRegions || !autoRegions) && {n_clusters:Number(regions)}),
      ...((model==='tsls_endog_regimes'||scoreIV) && {yend,q}),
      ...(regionalLag&&(yend.length||q.length)&&{yend,q,lag_q:lagQ}),
      ...(model==='skater_reg'&&scorer!=='ols'&&(scorer==='attributes'?{criterion:'attributes',center,reduction}:{scorer})),
      ...(endogenousRegions&&regionalCov!=='default'&&{robust:regionalCov}),
      ...(endogenousRegions&&regionalDf!=='default'&&{sig2n_k:regionalDf==='df'}),
      ...(endogenousRegions&&regionalTests!=='default'&&{spat_diag:regionalTests==='yes'}),
      ...(model==='gm_lag_endog_regimes'&&instrumentOrder!==1&&{w_lags:instrumentOrder}),
    }),
    ...(system && {equations, ...(systemIV && {yend,q}), ...(model==='sur' && {iter:iterate})}),
    ...(model==='gmm_error' && {estimator,add_wy:includeWy,yend,q}),
    ...baseOptions,...regimeOptions,
    ...(offerML && mlMethod && {method:mlMethod}),
    ...((offerTolerance||iterative&&!pooledGmm&&Number(updates)>1)&&epsilon!==''&&{epsilon:Number(epsilon)}),
    ...(panel && bsk && {BSK_list:'all'}),
    ...(pooledGmm && step1c && {step1c:true}),
    ...(model==='nslx' && numericVM && {var_flag:0}),
    ...(linearCov && vif && {vif:true}),
    ...((linearCov||model==='tsls')&&!general&&{nonspat_diag:false}),
    ...(linearCov&&adjustVariance&&{sig2n_k:true}),
    ...(linearCov && robust && {robust,...(robust==='hac' && {kernel:{...kernel,bandwidth:Number(kernel.bandwidth)}})}),
    ...(model==='probit' && {scalem,...(predflag&&{predflag}),...(optim!=='newton'&&{optim})}),
    ...(['ols','probit'].includes(model) && spatialTests && {spat_diag:true}),
    ...(model==='slx' && !regimes && {spat_diag:spatialTests}),
    ...(panel && {time_effects:timeEffects,hausman,...((spatialTests||!bsk)&&{spat_diag:spatialTests})}),
    ...((durbin || ((panel || endogenousRegions || model==='probit' || model==='tsls') && panelWX)) && {slx_lags:slxOrder, slx_vars:x.map((name: string) => !unlagged.includes(name))}),
    ...(canImpact && (!regimes || ((mixed||jointDurbin)&&!gmmRegimes)) && (durbin || impacts !== 'none' || defaultImpacts(model)==='simple') && {spat_impacts:impacts}),
  };
  const available = names.filter((name: string) => name !== y && !x.includes(name));
  const fieldSelect = (id: string, title: string, value: string, set: (name: string) => void, fields: string[], placeholder='Select field') => (
    <select id={'model-' + id} aria-label={title} value={value} onChange={e => set(e.target.value)}>
      <option value="">{placeholder}</option>
      {fields.map((name) => <option key={name} value={name}>{name}</option>)}
    </select>
  );
  const [k, setK] = useState(saved?.options.k??(kind === 'ward' ? 2 : median&&sdoh?8:'')),
    [seed, setSeed] = useState<number|string>(fitted?.seed??1);
  const [latest, setLatest] = useState<ModelsLatest | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const selection = useMemo(() => new Set(selected), [selected]);
  const rhs = useRef<HTMLDivElement>(null);
  // Keep the saved recipe exact, including omitted defaults, until that
  // control changes. A model switch or reset starts with fresh settings.
  const initialOptions=useRef({...options});
  const [replay,setReplay]=useState(!!restored);
  const activeOptions: LegacyRecord=replay?{...opts}:options;
  if(replay){
    for(const key of new Set([...Object.keys(initialOptions.current),...Object.keys(options)])){
      if(!sameRecipe(initialOptions.current[key],options[key])){
        if(['optim','var_flag','slx_vars','transform','neighbors'].includes(key))delete activeOptions.legacy_optimizer;
        if(key==='robust')delete activeOptions.ogmm_mode;
        if(model==='skater_reg' && key==='criterion'){
          delete activeOptions.model_family;
          delete activeOptions.legacy_scoring;
        }
        if(model==='tsls' && key==='dwh')delete activeOptions.nonspat_diag;
        if(['ols','slx'].includes(model) && key==='spat_diag')delete activeOptions.lm_tests;
        if(Object.hasOwn(options,key))activeOptions[key]=options[key];
        else delete activeOptions[key];
      }
    }
  }
  if(replay && (gmmRegimes||lagByGroup) && opts.regimes &&
      ['regimes','regime_err_sep','regime_lag_sep','cols2regi','constant_regi','slx_lags','add_wy'].some(k=>!sameRecipe(initialOptions.current[k],options[k]))){
    // Changing the design exits legacy separate mode and its implicit defaults.
    delete activeOptions.regime_mode;
    for(const k of ['regime_err_sep','regime_lag_sep','cols2regi','constant_regi']){
      if(Object.hasOwn(regimeOptions,k))activeOptions[k]=regimeOptions[k];
      else delete activeOptions[k];
    }
  }
  let optionError='';
  if(reg){
    try{
      const extra=JSON.parse(advancedText);
      const keys=extraKeys;
      if(!extra||Array.isArray(extra)||typeof extra!=='object'||Object.keys(extra).some(k=>!keys.includes(k)))throw Error();
      for(const k of keys)delete activeOptions[k];
      Object.assign(activeOptions,extra);
      if(activeOptions.legacy_optimizer && !sameRecipe(extra.options,opts.options))delete activeOptions.legacy_optimizer;
      if(model==='skater_reg' && scorer==='attributes' && activeOptions.model_family!==undefined){
        optionError='Remove model_family before using attribute distances.';
      }
    }catch{optionError='Check the advanced settings JSON and allowed keys.'}
  }
  function extraSetting(key:string,value:string|number){
    const next=JSON.parse(advancedText);
    if(value==='')delete next[key];else next[key]=value;
    setAdvancedText(JSON.stringify(next));
  }
  const savedKernel=robust==='hac'&&'gwk' in kernel;
  const coordinateKernel=robust==='hac'&&!savedKernel;
  const lagMask=model==='slx'||model==='nslx'||durbin||panelWX;
  const incomplete=reg&&(!y?'Choose the dependent variable (Y).':!x.length?'Add at least one predictor (X).':
    (panel&&panelLayoutIssue(layout))||
    (lagMask&&unlagged.length===x.length?'Select at least one variable to lag.':
    needsGraph&&((weights==='none'&&(model!=='ols'||spatialTests))||(weights==='active'&&!data.hasWeights))?'Select spatial weights for this model.':
    (requiredIV&&!yend.length)||((requiredIV||spatialIV)&&(q.length<yend.length||(!yend.length&&q.length)))?'Choose endogenous variables and at least as many instruments.':
    model==='nslx'&&(!coords[0]||!coords[1]||coords[0]===coords[1])?'Choose two distinct coordinate variables.':
    coordinateKernel&&(!kernel.x||!kernel.y||kernel.x===kernel.y)?'Choose two distinct coordinate variables.':
    coordinateKernel&&!(Number(kernel.bandwidth)>0)?'Enter a positive kernel bandwidth.':optionError));
  // Keep classic row APIs for plain GeoDa fits. Explicit estimator options
  // and restored spreg recipes always use their full specification.
  const plain=regression&&!replay&&!weightScale&&!Object.keys(activeOptions).length&&
    (model==='ols'||model==='lag'||model==='error');
  const classicOptions:ClassicOptions|null=plain?{...defaults,...flags,estimator:model as ClassicOptions['estimator'],
    weights,whiteTest:model==='ols'&&flags.whiteTest}:null;
  if(linearCov&&!plain){
    if(moran&&spatialTests)activeOptions.moran=true;
    if(model==='ols'&&flags.whiteTest&&general&&!robust)activeOptions.white_test=true;
  }
  const graphChoice=needsGraph || (replay && restored!.weights===weights)?weights:'none';
  const config: ModelsConfig = reg ? { model, y, x, weights:graphChoice,
    ...(graphChoice==='csr'&&{csr:restored?.csr}),
    ...(scaleAllowed&&graphChoice!=='none'&&weightScale&&{weights_transform:weightScale}),
    ...(Object.keys(activeOptions).length||replay&&restored!.options?{options:activeOptions}:{}) } : model==='ward' ? {model,x,k:+k,options:hierarchy} : { model, x, k: +k, seed: +seed,...(partition?{options:partition}:{}) };
  const signature=JSON.stringify([config,classicOptions,graphChoice==='active'?matrixVersion:0]);
  useEffect(()=>{
    if(classic){
      if(initialFit||data.keys.length<=5000)execute();
      return;
    }
    if(restored){
      if(!sameRecipe(config,restored))setError('Review the restored model and options before running.');
      else if(restored.weights==='active')setError('Verify the active weights and press Run to refit.');
      else if(autoRestore(view,data))execute();
      else setError('Review the restored fields and press Run to refit.');
      return;
    }
    if(!saved)return;
    if(initialFit)setLatest({result:orderClusters(initialFit as ClusterResult,saved.options.clusterOrder),config});
    else if(autoRestore(saved,data))execute(undefined,saved.options.clusterOrder);
    else setError('Review the restored settings and press Run to rebuild the clusters.');
  },[]);
  function recordClusters(fit: ModelsFit | null){
    if(!fit||reg||!record||!fit.result.labels)return;
    const {config:c,result:r}=fit;
    const settings=c.model==='ward'?{...c.options,k:c.k}:
      {...(c.options??{fast:true}),k:c.k,seed:c.seed,...(r.clusterOrder?{clusterOrder:r.clusterOrder}:{})};
    record(c.x,{...settings,...mapStyle,...(c.model==='ward'?{treeOrientation,hierarchyPage}:{}),resultKind:c.model},
      {...partitionSummary(data.keys,r),...(c.model==='ward'||partitions.includes(c.model)?
        {outputs:{partitionReport:partitionText(data.name,c,r,labelFor,t)}}:{}),...(times?{inputLabels:c.x.map(labelFor),
        ...(c.options?.boundField?{boundLabel:labelFor(c.options.boundField)}:{})}:{})});
  }
  useEffect(()=>{recordClusters(latest)},[latest,mapStyle,treeOrientation,hierarchyPage,times,t]);
  const canCut=model==='ward' && latest?.config.model==='ward' && latest.config.x===x && latest.config.options===hierarchy;
  function setCut(value: string | number){
    setK(value);
    if(canCut)setLatest(prev=>prev?.result.labels?recut({config:prev.config,result:prev.result},Number(value)):prev);
  }
  const changed=latest&&(latest.history?latest.history.signature!==signature:JSON.stringify(latest.config)!==JSON.stringify(config));
  useEffect(()=>{
    if(regression&&changed&&latest?.history?.signature){
      record?.(null,null);
      setLatest({...latest,history:{...latest.history,signature:''}});
    }
  },[changed]);
  const [pickerKey,resetPicker]=useState(0);
  useEffect(()=>{if(reg&&!x.length)expandX(true)},[reg,x.length]);
  function resetInference(next: string) {
    setScorer('ols');setCenter('mean');setReduction('sum');setRegionalCov('default');setRegionalDf('default');setRegionalTests('default');
    setReplay(false);setKernel({x:'',y:'',bandwidth:''});setWeightScale('');setObservation('');setAdvancedText('{}');
    if(weights==='csr')setWeights('queen');
    setMLMethod('');setEpsilon('');setNumericVM(false);setBSK(false);
    setSystemVM(false);setSystemTests(true);setLocalLag(false);
    setStep1c(false);setExactIV(false);setOptim('newton');setArc(false);setDistance('euclidean');setIslands('reject');
    setRobust(''); setAk(['gm_lag','gm_sdm'].includes(next)); setStrictRho(false); setUpdates(1); setFullWeights(false);
    setSpatialTests(false);setMoran(false);setGeneral(true); setPredflag(false); setScalem('phimean'); setTimeEffects(false);
    setPanelWX(false); setHausman(false); setMixed(false); setShared([]);
    setGroupVariance(undefined); setGmmWX(0); setMomentMatrix('default'); setSoftBound(null); setEstimator('het'); setIncludeWy(false);
    setEquations([newEquation()]); setIterate(false); setThreshold('0.01');
    setRegions('3'); setQuorum('10'); setDwh(next==='tsls'); setVif(false);
    setInferenceOpen(false); setSlxOrder(1);
    if(!next.startsWith('panel_')){
      setWideRows([]);setWideMode(false);viewPeriod(0);
    }
    setImpacts(defaultImpacts(next));
  }
  function choose(next: string) {
    if (!reg && next !== model) setK(next === 'ward' ? 2 : '');
    setModel(next);
    if (reg && model !== next) {
      setYend([]);
      setInstrumentOrder(next.startsWith('stge_')||next.startsWith('gets_')?2:1);
      setQ([]);
      setRegimes('');
      masks.current.set(model,{fields:lagged,order:slxOrder});
      const previous=masks.current.get(next);
      setLagged(previous?.fields?.filter(f=>x.includes(f))??null);
      setAdjustVariance(false);
      resetInference(next);
      if(previous)setSlxOrder(previous.order);
      setError('');
      settingsPane.current?.scrollTo(0,0);
      if(x.length)expandX(false);
      setLagQ(true);
    }

  }
  function reset() {
    if(regression&&latest)record?.(null,null);
    setModel(reg ? 'ols' : kind);
    setHierarchy(hierarchyDefaults(chapter));setPage('tree');orient('right');
    setX(regression?[]:startX);
    setQ([]);
    setYend([]);
    setRegimes(''); setUnit(''); setTime(''); setSuffix(false);
    setCoords(['', '']); setNeighbors(10); setTransform('exponential');
    setSlxOrder(1);
    setLagged(null);masks.current.clear();
    setInstrumentOrder(1);
    setLagQ(true);
    setAdjustVariance(false);
    resetInference('ols');
    resetPicker(n=>n+1);expandX(!!regression||!startX.length);
    setY(regression?'':startY);
    setK(kind === 'ward' ? 2 : median&&sdoh?8:'');
    setSeed(1);setFixed(true);output[1]('CL');updateStyle({});
    setPartition(initialPartition());
    setWeights(!regression&&data.hasWeights?'active':'none');
    reportFlags({...flags,whiteTest:false});
    setError('');
    setLatest(null);
  }
  async function applyElbow(point: import('./elbowCurve.ts').ElbowPoint) {
    if (busy || changed || !latest?.result.elbow) return;
    setBusy(true);
    setError('');
    try {
      const result = await run(elbowRefitOptions(config,point)) as ClusterResult;
      const next = verifyElbowRefit(config,latest.result.elbow,result);
      setK(next.config.k);
      setLatest(next);
      rhs.current?.querySelector('#model-chart')?.scrollIntoView({block:'center'});
    } catch (e) {
      setError(errorMessage(e) || String(e));
    } finally {
      setBusy(false);
    }
  }
  async function execute(e?: React.SubmitEvent<HTMLFormElement>,order?: number[]) {
    e?.preventDefault();
    if(busy||!x.length||incomplete)return;
    // Only a deliberate submit can publish. Refits on project restore are read-only.
    const publish=isPartition&&e?.nativeEvent?.submitter?.id==='model-publish';
    setBusy(true);
    setError('');
    try {
      if(optionError)throw new Error(optionError);
      let snapshot=reg&&!classicOptions?saveRegression(config):null;
      const current=e&&partitions.includes(model)&&!fixed?{...config,seed:1+randomSeed()%2147480000}:config;
      if(current!==config && 'seed' in current&&current.seed!==undefined)setSeed(current.seed);
      const fields=[y!,...x];
      const legacy=classicOptions?(!e&&initialFit?initialFit as ClassicResult:
        await runModel(run,classicSpec({fields,options:classicOptions}))):null;
      const result:DialogResult=legacy?legacy as unknown as RegressionResult:partitionRequest(current)
        ? orderClusters(await runModel(run,current) as ClusterResult,order)
        : await run(current) as RegressionResult;
      const fit:ModelsLatest={result,config:current};
      if(regression){
        if(graphChoice==='active'&&lastWeights.current!==activeWeights)throw Error(t('Weights changed. Run again.'));
        const label=graphChoice==='active'?activeWeights||t('Active weights'):t(graphChoice==='none'?'None':graphChoice);
        const output=legacy&&classicOptions?classicOutput(legacy,fields,classicOptions,data,labelFor,label,t,!!times):null;
        const reports=reportHistory(output?.text??modelReport(data.name,current,result,labelFor,label),regression.reportLog);
        fit.history={reports,items:output?.items??spregColumns(result as RegressionResult,data.keys.length),signature};
        if(output&&classicOptions)record?.(fields,classicOptions,output.summary(reports));
      }
      setLatest(fit);
      if(publish&&result.labels){
        recordClusters(fit);
        await run(saveMembership(data.keys,result,output[0],true));
      }
      if(reg && record && snapshot){
        // Preserve graph orientation across hosts, never the fitted parameters.
        if(model==='panel_error_re_legacy' && result.legacy_spectrum){
          snapshot=saveRegression({...config,options:{...config.options,legacy_spectrum:result.legacy_spectrum}});
        }
        record(snapshot.fields,snapshot.options,{spreg:true,model:config.model,n:result.n??result.regionalization?.labels.length,
          names:result.names,beta:result.beta,r2:result.r2});
      }
      if (rhs.current) rhs.current.scrollTop = 0;
    } catch (e) {
      setError(errorMessage(e) || String(e));
    } finally {
      setBusy(false);
    }
  }
  function outcome(field:string){
    setY(field);
    setYend(yend.filter(v=>v!==field));
    setQ(q.filter(v=>v!==field));
    setX(x.filter(v=>v!==field));
  }
  const periodReady=(row:ModelsWideRowItem)=>!!row.outcome&&x.every(v=>row.inputs[v]);
  const previewRow=wide&&previewPeriod>0?wideRows[previewPeriod-1]:undefined;
  const period=previewRow&&periodReady(previewRow)?previewRow:null;
  const previewX=period?x.map(v=>period.inputs[v]):x;
  const previewY=period?period.outcome:y;
  const a=previewX[0],b=reg?previewY:x[1];
  const preview=a&&b;
  const terms=previewX.map(labelFor);
  if(reg){
    if(iv||gmm||model==='gmm_error')terms.push(...yend.map(labelFor));
    if(['lag','gm_lag','gm_sdm','sdm','gns','panel_lag_fe','panel_lag_re'].includes(model)||combo)
      terms.push('W('+labelFor(previewY||'Y')+')');
    const spatialOrder=gmmRegimes?gmmWX:lagMask?(model==='nslx'?1:slxOrder):0;
    for(let order=1;order<=spatialOrder;order++){
      previewX.forEach((v,i)=>{
        if(!unlagged.includes(x[i]))terms.push((model==='nslx'?'W(α)':order===1?'W':'W'+order)+'('+labelFor(v)+')');
      });
    }
  }
  const isPartition=partitions.includes(model);
  const tree=latest?.config.model==='ward'?{page:hierarchyPage,change:changePage,orientation:treeOrientation,orient}:null;
  const check=(key:keyof typeof flags,label:string)=><label className="md-flag">
    <input data-reg-flag={key} type="checkbox" checked={flags[key]} disabled={key==='whiteTest'&&(!!robust||!general)}
      onChange={e=>reportFlags({...flags,[key]:e.target.checked})}/>{t(label)}</label>;
  const canStyle=(isPartition||tree&&tree.page==='map')&&latest?.result.labels&&data.geometry?.length&&data.keys.length<=3000;
  const pages=canStyle?clusterPages({t,report:rhs,style:mapStyle,update:updateStyle,epoch,fail:setError,
    title:heading(latest.config.model),fit:latest.result.labels?latest.result:undefined,colors:dot}):{};

  return (
    <div className="gdn-models">
      <style>{styles}{reg&&regressionEditorStyles}</style>
      {reg&&picker&&<RegressionPicker current={model} close={()=>browse(false)} choose={id=>{browse(false);choose(id)}}/>}
      <header>
        <div>
          <strong>
            {reg
              ? 'Regression'
              : model === 'ward'
              ? t('Hierarchical Clustering Settings')
              : t(median ? 'K-Medians Clustering Settings' : 'K-Means Clustering Settings')}
          </strong>
          <span>
            {data.name} · {data.keys.length} {t('observations')}
          </span>
        </div>
        <output aria-live="polite">{selection.size} {t('selected')}</output>
        <button type="button" onClick={onClose} id="model-close">
          {t('Close')}
        </button>
      </header>
      <AnalysisFrame keepSettings={reg||model==='ward'} className={reg?'md-body md-regression':'md-body'} result={latest} rows={data.keys.length}
        pageLabel={t} heading={reg?'Regression':heading(model,hierarchy,t)} {...{busy,error,selected,onSelect,onClose}}
        actions={<>
          {latest?.result.labels&&!changed&&<button onClick={()=>rhs.current?.querySelector<HTMLElement>('#hierarchy-field')?.focus()}>{t('Save Categories')}…</button>}
          {tree&&tree.page==='summary'&&<>
            <button data-tree-save="" onClick={()=>rhs.current!.querySelector<HTMLElement>('#model-export')?.click()}>{t('Save')}</button>
            <button data-tree-copy="" onClick={async()=>{
              const selection=window.getSelection();
              const text=selection&&rhs.current!.contains(selection.anchorNode)&&selection.toString()||
                partitionText(data.name,latest!.config,latest!.result as ClusterResult,labelFor,t);
              try{await navigator.clipboard.writeText(text)}catch(e){setError(errorMessage(e))}
            }}>{t('Copy')}</button>
            <button data-tree-all="" onClick={()=>window.getSelection()?.selectAllChildren(rhs.current!.querySelector('#model-output')!)}>{t('Select All')}</button>
          </>}
        </>}
        shortcuts={tree?Object.entries({tree:'Dendrogram',summary:'Summary',map:'Cluster Map'}).map(([page,label])=>
          <button key={page} data-hierarchy-tab={page} aria-pressed={hierarchyPage===page} onClick={()=>changePage(page)}>{t(label)}</button>):
          isPartition&&latest?.result.labels&&<button data-show-clusters="" onClick={()=>
          rhs.current?.querySelector('#model-chart')?.scrollIntoView({block:'center'})}>{t('Cluster Map')}</button>}
        pages={{...pages,View:latest&&<ReportSections tree={tree} result={latest.result} report={rhs}/>}}>
        <form onSubmit={execute}>
          {reg&&<div className="md-config-heading"><strong>{t('Model settings')}</strong>
            <button type="button" id="reg-model" disabled={busy} aria-haspopup="dialog" onClick={()=>browse(true)}>
              <RegIcon name="grid"/>{t('All models')}</button></div>}
          <fieldset disabled={busy}>
            <div className="md-options" ref={settingsPane}>
              {!reg && data.geometry?.some(Boolean) && <button type="button" data-spatial21="" onClick={async()=>{
                const {transform,starts,iterations,linkage,distance}=config.options??{};
                try{
                  await run({model:'open_centroids',method:model,fields:x,k:k===''?undefined:+k,transform,
                    ...(model==='ward'?{linkage,distance}:{starts,iterations,seed:+seed})});
                }catch(e){setError(t(errorMessage(e)))}
              }}>
                {t('Use geometric centroids')}…
              </button>}
              <label>
                {reg ? t('Model') : t('Method')}
                <select id="model-method" value={model} onChange={(e) => choose(e.target.value)}>
                  {reg?modelGroups.map(group=><optgroup key={group.title} label={t(group.title)}>
                    {group.models.map(id=><option key={id} value={id}>{t(modelNames[id])}</option>)}
                  </optgroup>):(median ? ['kmedians'] : ['kmeans', 'ward']).map((v) => (
                    <option key={v} value={v}>
                      {v === 'ward' ? t('Hierarchical')+' · '+(hierarchy.linkage==='ward'?'Ward':t(describe(hierarchy)[0])) : models[v as keyof typeof models]}
                    </option>
                  ))}
                </select>
              </label>
              {reg&&<>
                <div className="md-layout md-quick" role="group" aria-label={t('Models')}>
                  {(['ols','slx','lag','error'] as const).map(id=>
                    <button key={id} type="button" data-quick-model={id} aria-pressed={model===id}
                      title={t(modelNote(id))} onClick={()=>choose(id)}>
                      {id==='ols'||id==='slx'?id.toUpperCase():t(id==='lag'?'Spatial Lag':'Spatial Error')}</button>)}
                </div>
                {modelNote(model as RegressionModel)&&<p>{t(modelNote(model as RegressionModel))}</p>}
                <h3>{t('Variables')}</h3>
              </>}
              {reg && (
                <label>
                  {t('Dependent Variable')} · Y
                  <select
                    id="model-y"
                    value={y}
                    onChange={e=>outcome(e.target.value)}
                  >
                    <option value="" disabled>{t('Select field')}</option>
                    {names.map((v:string)=><option key={v} value={v}>{labelFor(v)}</option>)}
                  </select>
                </label>
              )}
              {sdoh&&isPartition&&<button data-partition-example="" type="button" onClick={()=>{
                setX(sdohFields);resetPicker(n=>n+1);setPartition(partitionDefaults(true,median));setK(8);setSeed(1);setFixed(true);
              }}>{t('Use textbook variables')} · 4 PC · k = 8</button>}
              {reg&&<details className="md-predictors" key={pickerKey} open={editingX} onToggle={e=>expandX(e.currentTarget.open)}>
                <summary>{y?<>{t('Predictors')} · X <span>{x.length} / 16</span></>:t('Filter variables')}</summary>
                <VariablePicker id="model-x" hint={t('Choose Y first, then click variables to add or remove X.')} labelFor={labelFor} title={y?t('Add covariate'):t('Choose the dependent variable (Y).')}
                  columns={names.filter(v=>v!==y&&!q.includes(v)&&!yend.includes(v))} fields={x}
                  onDependent={outcome} onChange={next=>!y&&next.length?outcome(next[0]):setX(next)} max={16}/>
              </details>}
              {!reg&&<VariablePicker key={pickerKey} id="model-x" labelFor={labelFor} title={t('Select Cluster Variables')}
                columns={names} fields={x} onChange={setX} max={32}/>}
              <div className="md-tags">
                {x.map((v: string, i: number) => (
                  <span key={v} data-term={reg?v:undefined}>
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label={t('Move {field} earlier').replace('{field}',labelFor(v))}
                        onClick={() => {
                          const next = [...x];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          setX(next);
                        }}
                      >
                        ‹
                      </button>
                    )}
                    <button
                      type="button"
                      data-remove={reg?v:undefined} title={t('Remove')+' '+labelFor(v)}
                      onClick={() => setX(x.filter((c: string) => c !== v))}
                    >
                      <span>{labelFor(v)}</span> ×
                    </button>
                  </span>
                ))}
              </div>
              {reg ? (
                <>
                  {needsGraph&&<div className="md-weight-row">
                    <label className="md-graph">
                    {t('Spatial weights')}
                    <select id="model-weights" value={weights} onChange={(e) => setWeights(e.target.value)}>
                      {restored?.csr&&<option value="csr">Saved matrix (CSR)</option>}
                      {Object.entries(choices)
                        .filter(
                          ([w]) => w!=='active'||data.hasWeights
                        )
                        .map(([w, label]) => (
                          <option key={w} value={w}>
                            {w==='active'&&activeWeights?activeWeights:label}
                          </option>
                        ))}
                    </select>
                  </label>
                  {regression&&<button type="button" id="reg-manager"
                    onClick={()=>run({model:'open_weights'}).catch(e=>setError(errorMessage(e)))}>{t('Weights Manager')}</button>}
                  </div>}
                  {!panel&&<h3>{t('Model options')}</h3>}
                  {(!advanced || model==='gmm_error' || system || jointDurbin) && <details open={!!regimes || undefined}>
                    <summary>Regimes{regimes && ' · ' + regimes}</summary>
                    {fieldSelect('regimes', 'Regime field', regimes, (value)=>{
                      setRegimes(value);
                      if(!system){
                        setMixed(!!value&&!['ols','slx'].includes(model));
                        if(iv){setAdjustVariance(!!value&&!spatialIV);setRobust(value&&spatialIV?'white':'');}
                      }
                    }, data.fields ?? names, 'Single equation')}
                    {regimes && model==='sur_lag_iv' && <label className="md-flag"><input type="checkbox" checked={localLag} onChange={e=>setLocalLag(e.target.checked)}/>Separate ρ by regime</label>}
                    {regimes && (gmmRegimes || iv || jointDurbin || ['ols','lag','error','slx'].includes(model)) && <>
                      <label className="md-flag"><input id="model-mixed" type="checkbox" checked={mixed} onChange={e=>setMixed(e.target.checked)}/>Joint fit with shared parameters</label>
                      {gmmRegimes && <>
                        {activeOptions.regime_mode==='separate'?<p>Restored with historical within-regime lags. Reset to use current defaults.</p>:mixed?<p>Use the full graph with one error coefficient λ{regimeCombo?' and one lag coefficient ρ':''} across regimes.</p>
                          :<p>Estimate each regime separately. Spatially lagged covariates use the full graph before splitting.</p>}
                        <label>Covariate lag order<select id="model-gmm-wx" value={gmmWX} onChange={e=>setGmmWX(Number(e.target.value))}>
                          {Array.from({length:9},(_,i)=><option key={i} value={i}>{i || 'None'}</option>)}
                        </select></label>
                        {jointHom && <label>Moment matrix A1<select id="model-gmm-a1" value={momentMatrix==='default'?'het':momentMatrix} onChange={e=>setMomentMatrix(e.target.value)}>
                          <option value="het">Zero diagonal (het)</option><option value="hom">Centered (hom)</option>
                          <option value="hom_sc">Scaled (hom_sc)</option>
                        </select></label>}
                        <label className="md-flag"><input type="checkbox" checked={softBound} onChange={e=>setSoftBound(e.target.checked)}/>Allow λ at ±0.99 with a warning</label>
                      </>}
                      {mixed && <><strong>Shared coefficients</strong>
                        {['CONSTANT',...regimeTerms].map(v=><label className="md-flag" key={v}><input type="checkbox" checked={shared.includes(v)}
                          onChange={e=>setShared(e.target.checked?[...shared,v]:shared.filter(u=>u!==v))}/>{v}</label>)}
                        {['ols','slx'].includes(model)?<label className="md-flag"><input type="checkbox" checked={groupVariance} onChange={e=>setGroupVariance(e.target.checked)}/>Group-specific variances</label>
                        :lagByGroup?<label className="md-flag"><input type="checkbox" checked={localLag} onChange={e=>setLocalLag(e.target.checked)}/>Separate ρ by regime</label>
                        :!jointGmm && !['tsls','slx'].includes(model) && <p>One spatial coefficient across all groups.</p>}
                      </>}
                    </>}
                    <p>Choose a group identifier outside the model variables.</p>
                  </details>}
                  {panel && <>
                    <h3>{t('Panel layout')}</h3>
                    <div className="md-layout" role="group" aria-label={t('Panel layout')}>
                      <button type="button" id="model-long" aria-pressed={!wide} onClick={()=>switchLayout(false)}>{t('Long')}</button>
                      <button type="button" id="model-wide" aria-pressed={wide} onClick={()=>switchLayout(true)}>{t('Wide')}</button>
                    </div>
                    {wide ? <>
                      <p>{t('One row per unit. Use Y and X above for the first period, then match their columns in time order.')}</p>
                      {wideRows.map((row: ModelsWideRowItem,i: number)=>{
                        const update=(patch: LegacyRecord)=>setWideRows(rows=>rows.map((r,j)=>j===i?{...r,...patch}:r));
                        return <fieldset className="md-period" key={i}><legend>{t('Period')} {i+2}</legend>
                          <label>{t('Dependent Variable')} · Y{fieldSelect('wide-y-'+i,'Outcome '+(i+2),row.outcome,(outcome)=>update({outcome}),names)}</label>
                          {x.map((v: string,j: number)=><label key={v}>{v}{fieldSelect('wide-x-'+i+'-'+j,v+' '+(i+2),row.inputs[v]||'',
                            c=>update({inputs:{...row.inputs,[v]:c}}),names)}</label>)}
                          {wideRows.length>1&&<button type="button" onClick={()=>setWideRows(wideRows.filter((_: unknown,j: number)=>i!==j))}>{t('Remove period')}</button>}
                        </fieldset>;
                      })}
                      <button type="button" onClick={()=>setWideRows([...wideRows,{outcome:'',inputs:{}}])}>{t('Add period')}</button>
                    </> : <>
                      <p>{t('One row per unit and period. Each unit must appear once in every period.')}</p>
                      <div className="md-identifiers">
                        {!suffix&&<label>{t('Unit identifier')}{fieldSelect('unit',t('Unit identifier'),unit,setUnit,data.fields??names,t('Select field'))}</label>}
                        <label>{t('Time field')}{fieldSelect('time',t('Time field'),time,setTime,names,t('Select field'))}</label>
                      </div>
                      <label className="md-flag">
                        <input id="model-suffix" type="checkbox" checked={suffix} onChange={e=>setSuffix(e.target.checked)}/>
                        {t('Read unit IDs from row keys')}
                      </label>
                      {suffix&&<p>{t('For example, Oaxaca-2020 gives unit Oaxaca for period 2020.')}</p>}
                    </>}
                    <h3>{t('Model options')}</h3>
                    <label className="md-flag"><input id="model-period" type="checkbox" checked={timeEffects} onChange={e=>setTimeEffects(e.target.checked)}/>{t('Time fixed effects')}</label>
                    <label className="md-flag"><input id="model-panel-wx" type="checkbox" checked={panelWX} onChange={e=>setPanelWX(e.target.checked)}/>{t('Lag predictors within each period')}</label>
                  </>}
                  {model === 'nslx' && <>
                    <label className="md-flag"><input type="checkbox" checked={arc} onChange={e=>setArc(e.target.checked)}/>Great-circle distances</label>
                    {(arc?['Longitude','Latitude']:['Easting', 'Northing']).map((label,i) => <label key={label}>{label}
                      {fieldSelect('coord-' + i, label, coords[i], (value) => setCoords(coords.map((v,j) => i === j ? value : v)), names)}
                    </label>)}
                    <label>Neighbors
                      <input id="model-neighbors" type="number" min={transform==="power"?2:1} max={data.keys.length-1} required value={neighbors} onChange={e => setNeighbors(e.target.value)}/>
                    </label>
                    <label>Distance decay
                      <select id="model-decay" value={transform} onChange={e => setTransform(e.target.value)}>
                        <option value="exponential">Exponential</option><option value="power">Power</option>
                      </select>
                    </label>
                  </>}
                  {(model === 'slx' || model === 'nslx' || durbin || ((panel || endogenousRegions || model==='probit' || model==='tsls') && panelWX)) && x.length > 0 && <>
                    <strong>Spatially lagged covariates</strong>
                    {x.map((name: string) => <label key={name} className="md-flag">
                      <input type="checkbox" data-lag={name} checked={!unlagged.includes(name)}
                        onChange={e=>setLagged(x.filter(f=>f===name?e.target.checked:!unlagged.includes(f)))}/>
                      {labelFor(name)}
                    </label>)}
                  </>}
                  {!regimes&&(model==='gmm_error'||model.startsWith('gm_endog_error')||model.startsWith('gm_combo'))&&
                    <label>{t('SLX lags of X')}<select id="model-gmm-wx" value={gmmWX} onChange={e=>setGmmWX(Number(e.target.value))}>
                      {[0,1,2,3].map(i=><option key={i} value={i}>{i||t('None')}</option>)}
                    </select></label>}
                  {model==='gmm_error' && <>
                    <label>GMM estimator<select id="model-gmm-estimator" value={estimator} onChange={e=>setEstimator(e.target.value)}>
                      <option value="het">Heteroskedastic</option><option value="hom">Homoskedastic</option><option value="kp98">Classic</option>
                    </select></label>
                    <label className="md-flag"><input type="checkbox" checked={includeWy} onChange={e=>setIncludeWy(e.target.checked)}/>Include spatial lag of Y</label>
                  </>}
                  {(requiredIV || spatialIV || regionalLag || model==='gmm_error' || systemIV) && <>
                    <VariablePicker id="model-yend" title={requiredIV ? 'Endogenous variables' : 'Additional endogenous variables'}
                      columns={available.filter((v: string) => !q.includes(v))} fields={yend} onChange={setYend}
                      min={requiredIV ? 1 : 0} max={16}/>
                    <VariablePicker id="model-q" title="Excluded instruments"
                      columns={available.filter((v: string) => !yend.includes(v))} fields={q} onChange={setQ}
                      min={requiredIV ? 1 : 0} max={16}/>
                  </>}
                  {regression&&(plain||model==='ols')&&<details className="md-diagnostics md-report-options">
                    <summary>{t('Diagnostics and report')}</summary>
                    {model==='ols'&&check('whiteTest','White Test')}
                    {plain&&<>{check('predictions','Pred. Val. and Res.')}{check('coefficientMatrix','Coeff. Var. Mat.')}</>}
                  </details>}
                  {classicExtras && <button type="button" id="model-inference" aria-expanded={inferenceOpen}
                    onClick={()=>setInferenceOpen(!inferenceOpen)}>
                    {inferenceOpen?'Hide':'Show'} {model==='lag'?'spatial impacts':'inference options'}
                  </button>}
                  {linearCov && !regimes && (!classicExtras || inferenceOpen) && <label className="md-flag">
                    <input type="checkbox" checked={vif} onChange={e=>setVif(e.target.checked)}/>Variance inflation factors
                  </label>}
                  {(linearCov||model==='tsls')&&(!classicExtras||inferenceOpen)&&<>
                    {linearCov&&<label className="md-flag"><input type="checkbox" id="model-adjust" checked={adjustVariance}
                      onChange={e=>setAdjustVariance(e.target.checked)}/>{t("σ² = u′u / (n − k)")}</label>}
                    <label className="md-flag"><input type="checkbox" checked={general} onChange={e=>{
                      setGeneral(e.target.checked);if(!e.target.checked)reportFlags({...flags,whiteTest:false});
                    }}/>{t('Non-spatial diagnostics')}</label>
                    {linearCov&&!regimes&&<label className="md-flag"><input type="checkbox" id="model-moran" checked={moran}
                      disabled={robust==='hac'} onChange={e=>{setMoran(e.target.checked);if(e.target.checked)setSpatialTests(true)}}/>{t("Moran's I")}</label>}
                  </>}
                  {offerDwh && <label className="md-flag">
                    <input type="checkbox" checked={dwh} onChange={e=>setDwh(e.target.checked)}/>Durbin–Wu–Hausman test{robust?' (classical F, assumes homoskedastic errors)':''}
                  </label>}
                  {['ols','slx','probit'].includes(model) && !regimes && (!classicExtras||inferenceOpen) && <label className="md-flag">
                    <input type="checkbox" id="model-spatial-tests" disabled={robust==='hac'} checked={spatialTests} onChange={e=>{
                      setSpatialTests(e.target.checked);if(!e.target.checked)setMoran(false);
                      if (e.target.checked && weights==='none') setWeights(data.hasWeights?'active':'queen');
                    }}/>{model==='ols'?'WX and Durbin diagnostics':model==='slx'?'Spatial LM diagnostics':'Spatial Probit diagnostics'}
                  </label>}
                  {model==='probit' && <>
                    <label className="md-flag"><input type="checkbox" checked={panelWX} onChange={e=>{setPanelWX(e.target.checked);if(e.target.checked&&weights==='none')setWeights('queen')}}/>Lag covariates</label>
                    <label className="md-flag"><input type="checkbox" checked={predflag} onChange={e=>setPredflag(e.target.checked)}/>Confusion matrix</label>
                    <label>Optimizer<select value={optim} onChange={e=>setOptim(e.target.value)}>
                      <option value="newton">Newton</option><option value="bfgs">BFGS</option><option value="ncg">Newton-CG</option>
                    </select></label>
                  </>}
                  {system && <>
                    {['sur','sur_error_ml'].includes(model) && <label className="md-flag"><input type="checkbox" checked={systemTests} onChange={e=>setSystemTests(e.target.checked)}/>Cross-equation diagnostics</label>}
                    {['sur','sur_error_ml','sur_lag_iv'].includes(model) && <label className="md-flag"><input type="checkbox" checked={spatialTests} onChange={e=>{setSpatialTests(e.target.checked);if(e.target.checked&&weights==='none')setWeights('queen')}}/>Spatial diagnostics</label>}
                    {model==='sur_error_gm' && <p>GM reports λ estimates. The spreg vm and spat_diag flags add no inference for λ.</p>}
                    {model==='sur_error_ml' && <label className="md-flag"><input type="checkbox" checked={systemVM} onChange={e=>setSystemVM(e.target.checked)}/>Spatial error inference</label>}
                  </>}
                  {het && <label className="md-flag"><input type="checkbox" checked={step1c} onChange={e=>setStep1c(e.target.checked)}/>Reweight initial GMM estimate (step 1c)</label>}
                  {ivHet && step1c && <label className="md-flag"><input type="checkbox" checked={exactIV} onChange={e=>setExactIV(e.target.checked)}/>Use exact IV inverse</label>}
                  {hom && !regimes && <label>Moment matrix A1<select value={momentMatrix} onChange={e=>setMomentMatrix(e.target.value)}>
                    <option value="default">Default (scaled)</option><option value="het">Zero diagonal</option><option value="hom">Centered</option><option value="hom_sc">Scaled</option>
                  </select></label>}
                  {gmmRegimes && !regimes && <label className="md-flag"><input type="checkbox" checked={softBound} onChange={e=>setSoftBound(e.target.checked)}/>Allow λ at ±0.99 with a warning</label>}
                  {model==='skater_reg' && <>
                    <label>Distance<select value={distance} onChange={e=>setDistance(e.target.value)}>{['euclidean','manhattan','chebyshev','sqeuclidean'].map(k=><option key={k}>{k}</option>)}</select></label>
                    <label>Disconnected components<select value={islands} onChange={e=>setIslands(e.target.value)}><option value="reject">Reject</option><option value="ignore">Count toward target</option><option value="increase">Add to target</option></select></label>
                  </>}
                  {model==='nslx'&&<label>{t('Leaf size')}
                    <input type="number" min={1} placeholder="30" disabled={!!optionError} value={String(activeOptions.leafsize??'')}
                      onChange={e=>extraSetting('leafsize',e.target.value===''?'':Number(e.target.value))}/></label>}
                  {model==='probit'&&<label>{t('Optimizer iterations')}
                    <input type="number" min={1} max={10000} placeholder="100" disabled={!!optionError} value={String(activeOptions.maxiter??'')}
                      onChange={e=>extraSetting('maxiter',e.target.value===''?'':Number(e.target.value))}/></label>}
                  {model==='skater_reg'&&scorer!=='attributes'&&<label>{t('Scoring regression')}
                    <select disabled={!!optionError} value={String(activeOptions.model_family??'')} onChange={e=>extraSetting('model_family',e.target.value)}>
                      <option value="">{t('Default')}</option><option>spreg</option><option>statsmodels</option>
                    </select></label>}
                  {model==='probit' && <label>Marginal effects
                    <select id="model-scalem" value={scalem} onChange={e=>setScalem(e.target.value)}>
                      <option value="phimean">Average across observations</option><option value="xmean">At mean covariates</option>
                    </select>
                  </label>}
                  {(iv || linearCov) && (!classicExtras || inferenceOpen) && <>
                    <label>Standard errors
                      <select id="model-robust" value={robust} onChange={e => {
                        setRobust(e.target.value);
                        if(e.target.value)reportFlags({...flags,whiteTest:false});
                        if(e.target.value==='hac'){setAk(false);setMoran(false);setSpatialTests(false)}
                      }}>
                        <option value="">Classical</option>
                        <option value="white">White</option>
                        <option value="hac">Spatial HAC</option>
                        {iv && <option value="ogmm">Optimal GMM · Two-step</option>}
                        {iv && !regimes && <option value="spreg_ogmm">spreg OGMM · White covariance</option>}
                      </select>
                    </label>
                    {savedKernel?<p>HAC · {t('Saved matrix (CSR)')}</p>:coordinateKernel ? <>
                      <label>Kernel<select value={kernel.function??'triangular'} onChange={e=>setKernel({...kernel,function:e.target.value})}>
                        {['triangular','quadratic','quartic','gaussian','uniform'].map(k=><option key={k}>{k}</option>)}
                      </select></label>
                      {(['x','y'] as const).map(axis => <label key={axis}>Planar {axis.toUpperCase()} coordinate
                        <select id={'model-kernel-'+axis} required value={kernel[axis]}
                          onChange={e => setKernel({...kernel,[axis]:e.target.value})}>
                          <option value="">Choose field</option>
                          {names.map((name: string) => <option key={name}>{name}</option>)}
                        </select>
                      </label>)}
                      <label>Bandwidth in coordinate units
                        <input id="model-bandwidth" type="number" step="any" required value={kernel.bandwidth}
                          onChange={e => setKernel({...kernel,bandwidth:e.target.value})}/>
                      </label>
                    </> : iv && <label className="md-flag">
                      <input id="model-ak" type="checkbox" checked={ak} onChange={e => {
                        setAk(e.target.checked);
                        if (e.target.checked && weights === 'none') setWeights(data.hasWeights ? 'active' : 'queen');
                      }}/>Anselin–Kelejian test
                    </label>}
                    {iv && <label className="md-flag"><input id="model-adjust" type="checkbox" checked={adjustVariance}
                      onChange={e => setAdjustVariance(e.target.checked)}/>Use n − k for residual variance</label>}
                  </>}
                  {system && <>
                    {equations.map((eq: EquationFields,i: number)=><fieldset key={i}>
                      <legend>Equation {i+2}</legend>
                      <label>Dependent variable{fieldSelect('eq-'+i,'Dependent variable '+(i+2),eq.y,(v)=>updateEquation(i,{y:v}),names)}</label>
                      {['x',...(systemIV?['yend','q']:[])].map(k=><VariablePicker key={k} id={'model-eq-'+i+'-'+k}
                        title={{x:'Covariates',yend:'Endogenous variables',q:'Excluded instruments'}[k]}
                        columns={names.filter((v: string)=>v!==eq.y)} fields={eq[k as "x"|"yend"|"q"]} onChange={cols=>updateEquation(i,{[k]:cols})}
                        min={k==='x'||model==='three_sls'?1:0} max={16}/>)}
                      {equations.length>1&&<button type="button" onClick={()=>setEquations(equations.filter((_: unknown,j: number)=>j!==i))}>Remove equation</button>}
                    </fieldset>)}
                    {equations.length<7&&<button type="button" onClick={()=>setEquations([...equations,newEquation()])}>Add equation</button>}
                    {model==='sur' && <label className="md-flag"><input type="checkbox" checked={iterate} onChange={e=>setIterate(e.target.checked)}/>Iterate feasible GLS</label>}
                  </>}
                  {randomGmm && !wide && <label>KKP regime field
                    {fieldSelect('kkp-regimes','KKP regime field',regimes,setRegimes,data.fields??names,'Common coefficients')}
                  </label>}
                  {randomGmm && <label className="md-flag">
                    <input type="checkbox" id="model-full-weights" checked={fullWeights}
                      onChange={e => setFullWeights(e.target.checked)}/>
                    Use full KKP moment weights
                  </label>}
                  {(iterative || regimeUpdates) && <label>Maximum GMM updates
                    <input type="number" min="1" max="100" step="1" required value={updates}
                      onChange={e => setUpdates(e.target.value)}/>
                  </label>}
                  {iterative&&!pooledGmm&&Number(updates)>1&&<label>{t('Convergence tolerance')}
                    <input type="number" min="0" max="1" step="any" value={epsilon} onChange={e=>setEpsilon(e.target.value)}/></label>}
                  {(iterative || regimeUpdates) && Number(updates)>1 && <p>At the iteration limit, GMM reports the last update with a warning. Set return_last to false in JSON options to require convergence.</p>}
                  {(durbin || ((panel || endogenousRegions || model==='probit' || model==='tsls') && panelWX)) && <label>Covariate lag order
                    <select id="model-wx-order" value={slxOrder} onChange={e=>setSlxOrder(Number(e.target.value))}>
                      {[1,2,3,4,5,6,7,8].map(i => <option key={i}>{i}</option>)}
                    </select>
                  </label>}
                  {canImpact && (!regimes||((mixed||jointDurbin)&&!gmmRegimes)) && (!classicExtras || inferenceOpen) && <label>Spatial impacts
                    <select id="model-impacts" value={String(impacts)} onChange={e=>setImpacts(e.target.value)}>
                      {Array.isArray(impacts)&&<option value={String(impacts)}>{impacts.join(', ')}</option>}
                      {['none','simple','full','power','all'].map(m=><option key={m}>{m}</option>)}
                    </select>
                  </label>}
                  {searching && <label>Significance level
                    <input id="model-threshold" type="number" required step="any" min="0" max="1"
                      value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>}
                  {(model==='tsls'||endogenousRegions)&&<label className="md-flag">
                    <input type="checkbox" id="model-regional-wx" checked={panelWX} onChange={e=>{
                      setPanelWX(e.target.checked);
                      if(e.target.checked&&weights==='none')setWeights(data.hasWeights?'active':'queen');
                    }}/>Include spatially lagged predictors</label>}
                  {!!activeOptions.legacy_optimizer&&<p>Restored with the original optimizer. Reset to use the updated solver.</p>}
                  {!!activeOptions.legacy_tsls&&<p>Restored with the original within-region weights. Reset to use the full graph.</p>}
                  {skater && <>
                    {!endogenousRegions&&<label>Cut scoring model
                      <select id="model-scorer" value={scorer} onChange={e=>setScorer(e.target.value)}>
                        <option value="ols">OLS</option><option value="tsls">TSLS</option><option value="gm_lag">GM Lag</option>
                        <option value="attributes">Attribute distances</option>
                      </select></label>}
                    {!endogenousRegions && scorer==='attributes' && <>
                      <label>Center<select value={center} onChange={e=>setCenter(e.target.value)}>
                        {['mean','median','midrange'].map(k=><option key={k}>{k}</option>)}</select></label>
                      <label>Reduction<select value={reduction} onChange={e=>setReduction(e.target.value)}>
                        {['sum','mean','median','max'].map(k=><option key={k}>{k}</option>)}</select></label>
                    </>}
                    {endogenousRegions&&<>
                      <label>Final covariance<select value={regionalCov} onChange={e=>setRegionalCov(e.target.value)}>
                        <option value="default">Model default</option>
                        {model==='gm_lag_endog_regimes'&&<option value="classic">Classical</option>}
                        <option value="white">White</option>
                      </select></label>
                      <label>Final variance denominator<select value={regionalDf} onChange={e=>setRegionalDf(e.target.value)}>
                        <option value="default">Model default</option><option value="df">n − k</option><option value="n">n</option>
                      </select></label>
                      <label>Spatial diagnostics<select value={regionalTests} onChange={e=>setRegionalTests(e.target.value)}>
                        <option value="default">Model default</option><option value="yes">On</option><option value="no">Off</option>
                      </select></label>
                    </>}
                    {endogenousRegions && <label className="md-flag"><input type="checkbox" id="model-auto-regions" checked={autoRegions}
                      onChange={e=>setAutoRegions(e.target.checked)}/>Select region count automatically</label>}
                    {(!endogenousRegions || !autoRegions) && <label>Regions<input id="model-regions" type="number" min="2" max="32" required value={regions} onChange={e=>setRegions(e.target.value)}/></label>}
                    <label>Minimum rows per region<input id="model-quorum" type="number"
                      min={x.length+2+((model==='gm_lag_endog_regimes'||scorer==='gm_lag')?x.length:(scoreIV||model==='tsls_endog_regimes')?q.length:0)}
                      required={!endogenousRegions} placeholder={String(Math.max(30,10*(x.length+1)))} value={quorum} onChange={e=>setQuorum(e.target.value)}/></label>
                    {endogenousRegions ? <p>Tree distances use standardized covariates{model==='tsls_endog_regimes'?' and endogenous variables':''}.
                      {model==='gm_lag_endog_regimes' && ' Choose at least two covariates. The joint fit uses binary weights and one spatial lag coefficient.'}</p>
                      : <p>Tree distances use the covariates in their original units. Cuts minimize the residual sum of squares for the selected model.</p>}
                  </>}
                  {(model === 'slx' || spatialIV || searching || model==='gm_lag_endog_regimes') && <label>
                    {model === 'slx' ? 'Covariate lag order' : 'Instrument lag order'}
                    <select id="model-lags" value={model === 'slx' ? slxOrder : instrumentOrder}
                      onChange={e => (model === 'slx' ? setSlxOrder : setInstrumentOrder)(Number(e.target.value))}>
                      {[1,2,3,4,5,6,7,8].map(i => <option key={i}>{i}</option>)}
                    </select>
                  </label>}
                  {iv && spatialIV && <label className="md-flag"><input type="checkbox" checked={strictRho}
                    onChange={e=>setStrictRho(e.target.checked)}/>Reject estimates with |ρ| ≥ 1</label>}
                  {(spatialIV||regionalLag) && q.length > 0 && <label className="md-flag">
                    <input type="checkbox" checked={lagQ} onChange={e => setLagQ(e.target.checked)}/>
                    Also lag excluded instruments
                  </label>}
                  {offerTolerance && <details open={!!(mlMethod||epsilon)}><summary>ML solver</summary>
                    {offerML && <label>Method<select id="model-ml-method" value={mlMethod} onChange={e=>setMLMethod(e.target.value)}>
                      <option value="">Automatic</option><option value="LU">Exact sparse LU</option>
                      {data.keys.length<=512 && <><option>FULL</option><option>ORD</option></>}
                    </select></label>}
                    {model==='panel_error_pool' && ['ORD','FULL'].includes(mlMethod) && <p>Pooled spatial error uses sparse LU to match spreg.</p>}
                    <label>Absolute tolerance<input id="model-epsilon" type="number" step="any" min="0" max="1" placeholder="Automatic" value={epsilon} onChange={e=>setEpsilon(e.target.value)}/></label>
                  </details>}
                  {model==='nslx' && <label className="md-flag"><input type="checkbox" checked={numericVM} onChange={e=>setNumericVM(e.target.checked)}/>BFGS inverse Hessian</label>}
                  {panel&&<details className="md-diagnostics">
                    <summary>{t('Diagnostics')} <span>{[spatialTests,bsk,hausman].filter(Boolean).length||null}</span></summary>
                    <label className="md-flag"><input id="model-panel-lm" type="checkbox" checked={spatialTests} onChange={e=>setSpatialTests(e.target.checked)}/>
                      <span>{t('Panel LM tests')}<small>{t('Check for spatial lag and spatial error dependence.')}</small></span></label>
                    {['panel_re','panel_lag_re','panel_error_re'].includes(model)&&<label className="md-flag"><input id="model-hausman" type="checkbox" checked={hausman} onChange={e=>setHausman(e.target.checked)}/>
                      <span>{t('Hausman test')}<small>{t('Compare fixed and random effects estimates.')}</small></span></label>}
                    <label className="md-flag"><input type="checkbox" checked={bsk} onChange={e=>setBSK(e.target.checked)}/>
                      <span>{t('All five BSK tests')}<small>{t('Test for random effects and spatial dependence.')}</small></span></label>
                  </details>}
                  {pooledGmm && <label className="md-flag"><input type="checkbox" checked={step1c} onChange={e=>setStep1c(e.target.checked)}/>GMM step 1c</label>}
                  {model==='wls' && (Array.isArray(observation)?<p>Saved observation weights ({observation.length})</p>:
                    <label>Observation weights{fieldSelect('observation-weights','Observation weights',observation,setObservation,names)}</label>)}
                  {['panel_pool','wls'].includes(model)&&<label className="md-flag"><input type="checkbox" checked={robust==='white'} onChange={e=>setRobust(e.target.checked?'white':'')}/>White standard errors</label>}
                  {scaleAllowed&&needsGraph&&weights!=='none'&&<label>Weight scale
                    <select value={weightScale} onChange={e=>setWeightScale(e.target.value)}>
                      <option value="">Row-standardized</option>
                      <option value="row">Row-standardized (explicit)</option>
                      <option value="original">Original values</option>
                      <option value="binary">Binary</option>
                    </select></label>}
                  <details className="md-advanced">
                    <summary>{t('Advanced settings')}</summary>
                    <label>JSON
                      <textarea aria-label="Advanced settings JSON" rows={4} spellCheck={false} value={advancedText} onChange={e=>setAdvancedText(e.target.value)}/>
                    </label>
                    <details><summary>{t('Available JSON keys')}</summary><code>{extraKeys.join(', ')}</code></details>
                  </details>
                  {model==='panel_error_re_legacy'&&<p>{activeOptions.legacy_state?'Using the archived optimizer and eigenbasis.':activeOptions.legacy_spectrum?'Refitting with the saved graph spectrum.':'Legacy spectral fit. Optimizer and eigenbasis may differ from older software.'}</p>}
                  <RegressionTools config={config} run={run} hasWeights={data.hasWeights}/>
                  {spatialPanel&&<p>{t('Each period must have the same neighbors for each unit.')}</p>}
                  {!panel&&<p>
                    {model === 'probit' ? 'Use an outcome coded as 0 and 1. Predictions give the probability of 1.'
                      : model === 'nslx' ? 'Use distinct coordinates. Checked covariates get a positive distance decay parameter.'
                      : model === 'ols' ? 'Includes a constant. Select weights for spatial diagnostics.'
                      : model === 'slx' ? 'All covariates enter the model. Checked covariates also enter as row-standardized spatial lags.'
                      : requiredIV ? 'Choose at least one endogenous variable and at least as many excluded instruments.'
                      : spatialIV ? 'The spatial lag of the outcome and instruments from lagged covariates are added automatically. Additional variables are optional.'
                      : gmm ? 'Estimate spatially correlated errors with GMM. Row-standardized weights are required.'
                      : offerML?'Maximum likelihood · Use FULL for directed weights with no isolates.':''}
                  </p>}
                </>
              ) : (
                <>
                  <div className="md-pair">
                    <label>
                      {t('Number of Clusters')}
                      <input
                        id="model-k"
                        type="number"
                        min="2"
                        max={Math.min(20, data.keys.length)}
                        value={k}
                        required
                        onChange={(e) => setCut(e.target.value)}
                      />
                    </label>
                    {(model === 'kmeans'||median) && (
                      <label>
                        {t('Seed')}
                        <input
                          disabled={!fixed}
                          id="model-seed"
                          type="number"
                          min={partition?1:0}
                          max={partition?2147480000:2147483647}
                          value={seed}
                          required
                          onChange={(e) => setSeed(e.target.value)}
                        />
                      </label>
                    )}
                  </div>
                  {model==='ward' ? <>
                    <HierarchySettings options={hierarchy} rows={data.keys.length} change={setHierarchy}/>
                    {(!tree||changed)&&<>
                      <label>{t('Save Cluster in Field')}<input data-cluster-output="" maxLength={64} value={output[0]}
                        onChange={e=>output[1](e.target.value)}/></label>
                      <button type="button" data-hierarchy-publish="" disabled>{t('Save / Show Map')}</button>
                    </>}
                  </> :
                    <>
                    <label><input type="checkbox" style={{width:16}} data-fixed-seed="" checked={fixed}
                      onChange={e=>setFixed(e.target.checked)}/> {t('Use Specified Seed')}</label>
                    <PartitionSettings labelFor={labelFor} k={+k} median={median} settings={partition} change={setPartition} fields={x} {...{data,names}}/>
                    <label>{t('Save Cluster in Field')}<input data-cluster-output="" maxLength={64} value={output[0]}
                      onChange={e=>output[1](e.target.value)}/></label>
                    </>}
                </>
              )}
            </div>
            <div className="md-submit">
              {reg&&<div role="status" className="md-required">{incomplete?t(incomplete):
                <span className="reg-preview">{labelFor(previewY!)} ~ 1{terms.map(v=>' + '+v).join('')}</span>}</div>}
              <button type="button" id="model-reset" onClick={reset}>
                {t('Reset')}
              </button>
              <button type="submit" id="model-run" disabled={!x.length||!!incomplete}>
                {t(busy ? 'Calculating…' : 'Run')}
              </button>
              {isPartition&&!!data.geometry?.length&&<button type="submit" id="model-publish" disabled={!x.length||!output[0].trim()}>
                {t('Run & Show Map')}
              </button>}
            </div>
          </fieldset>
        </form>
        {reg&&<RegressionSplitter key={String(!!latest)}/>}
        <div className="md-report" ref={rhs}>
          {error && <p role="alert">{t(error)}</p>}
          {latest?.history&&<RegressionOutputs reports={latest.history.reports} items={latest.history.items}
            changed={!!changed} run={run} data={data} epoch={epoch}/>}
          {latest ? (
            <Output
              {...{ epoch,labelFor,onPreview, onCancel }}
              data={data}
              reportData={latest} tree={tree} mapStyle={mapStyle} output={output}
              onRefit={!busy&&!changed?applyElbow:undefined}
              run={run} onCut={canCut?setCut:undefined}
              onReorder={(model==='kmeans'||median) && partition && !changed ?
                (from,to)=>setLatest(prev=>prev?.result.labels?{...prev,result:moveCluster(prev.result,from,to)}:prev) : undefined}
              selected={selection}
              onSelect={onSelect}
              changed={changed}
            />
          ) : (
            <>
              <div className="md-line">
                <strong>{t('Input preview')}</strong>
                {wide&&<select id="model-preview-period" aria-label={t('Period')} value={period?previewPeriod:0}
                  onChange={e=>viewPeriod(+e.target.value)}>
                  <option value={0}>{t('Period')} 1 · {y}</option>
                  {wideRows.map((row,i)=><option value={i+1} key={i} disabled={!periodReady(row)}>
                    {t('Period')} {i+2} · {row.outcome||'…'}
                  </option>)}
                </select>}
              </div>
              <h2>{heading(model,hierarchy,t)}</h2>
              {reg&&!preview?<div className="md-input-guide">
                <p><b>Y</b>{previewY?labelFor(previewY):t('Choose the dependent variable (Y).')}</p>
                <p><b>X</b>{t('Add at least one predictor (X).')}</p>
                {needsGraph&&<p><b>W</b>{weights!=='none'?t(choices[weights as keyof typeof choices]??weights):
                  t(model==='ols'?'Choose weights to include spatial diagnostics.':'Select spatial weights for this model.')}</p>}
              </div>:<p>{reg?labelFor(previewY!)+' ~ 1'+terms.map(v=>' + '+v).join(''):x.join(' · ')}</p>}
              {preview && (
                <Marks
                  {...{ onPreview, onCancel }}
                  keys={data.keys}
                  x={data.columns[a]}
                  y={data.columns[b]}
                  xName={a}
                  yName={b}
                  selected={selection}
                  onSelect={onSelect}
                  chartId="model-preview"
                />
              )}
              {(!reg||previewY)&&<>
              <h3>{t('Variables')}</h3>
              <section className="md-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th>Minimum</th>
                      <th>Maximum</th>
                      <th>Missing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reg && previewY ? [previewY,...previewX] : x).map(v => {
                      const col = data.columns[v],
                        bounds = box(col),
                        n = col.filter(Number.isFinite).length;
                      return (
                        <tr key={v}>
                          <td>{labelFor(v)}</td>
                          <td>{n ? fmt(bounds[0]) : '—'}</td>
                          <td>{n ? fmt(bounds[1]) : '—'}</td>
                          <td>{col.length - n}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
              <p>
                {x.length
                  ? 'Run uses all observations. Brush the plot to locate rows in linked views.'
                  : reg?'':'Choose at least one variable to run.'}
              </p>
              </>}
            </>
          )}
        </div>
      </AnalysisFrame>
    </div>
  );
}

const styles = `
.gdn-models,.gdn-models *{box-sizing:border-box}
.gdn-models{display:flex;flex-direction:column;min-height:0;min-width:0;width:100%;height:100%;background:white;text-align:left;font:13px/1.45 system-ui,-apple-system,sans-serif;color:#183b51;font-variant-numeric:tabular-nums;letter-spacing:normal}
.gdn-models header,.gdn-models .md-line,.gdn-models .md-submit{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.gdn-models header{position:static;color:#16364a;background:white;padding:10px 16px;height:auto;min-height:0;border-bottom:1px solid #ccdbe6}
.gdn-models header strong{font-size:16px;margin-right:14px}
.gdn-models header span,.gdn-models p,.gdn-models small{color:#597386;font-size:12px}
.gdn-models header output{color:#ac4500;margin-left:auto;font-weight:650}
.gdn-models [data-hierarchy-page=tree] .md-tree{max-height:clamp(220px,calc(100vh - 250px),850px)}
.gdn-models [data-hierarchy-page] [hidden],
.gdn-models [data-hierarchy-page]:not([data-hierarchy-page=summary])>.md-metrics,
.gdn-models [data-hierarchy-page]:not([data-hierarchy-page=summary])>.md-line,
.gdn-models [data-hierarchy-page]:not([data-hierarchy-page=summary])>h2{display:none}
.gdn-models [data-hierarchy-tab][aria-pressed=true]{background:#006d71;color:white}
.gdn-models [data-hierarchy-page=summary]{user-select:text}
.gdn-models .md-body{display:grid;grid-template-columns:clamp(257px,30%,316px) minmax(0,1fr);min-height:0;flex:1}
.gdn-models form,.gdn-models fieldset{padding:0;margin:0;border:0;min-width:0;min-height:0;display:flex;flex-direction:column}
.gdn-models form{background:#f5f8fa;border-right:1px solid #dbe4eb}
.gdn-models fieldset{height:100%}
.gdn-models .md-options,.gdn-models .md-report{overflow:auto;padding:15px 18px;min-width:0;min-height:0}
.gdn-models .md-options{flex:1}
.gdn-models button,.gdn-models select,.gdn-models input{background:white;border:1px solid #bbcfdd;color:#153954;border-radius:6px;font:500 12px/1.4 system-ui;min-height:0;height:auto;margin:0;padding:6px 10px;cursor:pointer;max-width:100%}
.gdn-models input,.gdn-models select{display:block;margin:5px 0 11px;width:100%;font-size:13px}
.gdn-models option{padding:3px 7px}
.gdn-models button:hover,.gdn-models tr[data-slot]:hover{background:#edf6fa}
.gdn-models :focus-visible{outline:2px solid #067e85;outline-offset:1px}
.gdn-models button:disabled{opacity:.5;cursor:default}
.gdn-models label{font-size:12px;color:#24435b;font-weight:600;display:block}
.gdn-models .md-options small{font-size:11px}
.gdn-models .md-options .md-flag{display:flex;gap:7px;align-items:center;margin:12px 0}
.gdn-models .md-flag input{width:14px;height:14px;margin:0;accent-color:#007672}
.gdn-models .md-tags,.gdn-models #cluster-legend{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 12px}
.gdn-models .md-tags span{display:flex;background:#dcf0ed;border-radius:6px;max-width:100%}
.gdn-models .md-tags button{padding:2px 6px;font-size:12px;color:#076464;background:transparent;border:0;overflow-wrap:anywhere}
.gdn-models .md-tags button:hover{background:#c7e7e3}
.gdn-models .md-submit{border-top:1px solid #dbe4eb;padding:10px 18px}
.gdn-models #model-run{background:#006d71;color:white;font-weight:650;flex:1;border-color:#006065}
.gdn-models #model-run:hover{background:#00595f}
.gdn-models .md-line{justify-content:space-between}
.gdn-models .md-line strong{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#087476}
.gdn-models .partition-extra{margin-top:12px;border-top:1px solid #dce7ef;padding:10px 0}
.gdn-models .partition-extra summary{color:#175578;cursor:pointer;font-weight:600}
.gdn-models .md-pair{display:grid;grid-template-columns:3fr 2fr;gap:10px;align-items:end}
.gdn-models h2{margin:10px 0 4px;font-size:17px;font-weight:650}
.gdn-models h3{margin:18px 0 7px;font-size:13px;font-weight:650}
.gdn-models p{margin:5px 0 12px;overflow-wrap:anywhere}
.gdn-models p[role=alert],.gdn-models .md-notice{background:#fff4df;border-left:3px solid #c66919;padding:7px 10px;color:#844510}
.gdn-models .md-metrics{display:flex;flex-wrap:wrap;gap:1px;background:#dce8ee;border:1px solid #dce8ee;border-radius:6px;overflow:hidden;margin:14px 0}
.gdn-models .md-metrics div{flex:1 0 120px;min-width:max-content;padding:7px 10px;background:#f6fafc}
.gdn-models dt{font-size:11px;color:#48697d}
.gdn-models dd{font-weight:600;font-size:14px;margin:1px 0 0;color:#0a5260}
.gdn-models .md-scroll{overflow:auto;border:1px solid #dce5eb;border-radius:7px}
.gdn-models table{border-spacing:0;border-collapse:separate;table-layout:auto;width:100%;font-size:12px}
.gdn-models th,.gdn-models td{border:0;border-bottom:1px solid #e3eaf0;text-align:right;padding:6px 8px;white-space:nowrap;color:inherit;font-size:12px;background:transparent}
.gdn-models th{position:sticky;top:0;background:#edf4f8;font-size:11px}
.gdn-models th:first-child,.gdn-models td:first-child{text-align:left}
.gdn-models td.md-sig{color:#076758;background:#e5f5ef}
.gdn-models .md-rows{max-height:270px}
.gdn-models tr[data-slot]{cursor:pointer}
.gdn-models tr[data-slot][aria-selected=true]{background:#ffe6cf;color:#733311}
.gdn-models .md-inline{display:flex;gap:6px;align-items:center}
.gdn-models .md-inline input{margin:0;width:auto}
.gdn-models .md-plot,.gdn-models .md-map,.gdn-models .md-tree{width:100%;display:block;max-height:350px}
.gdn-models .md-plot{touch-action:none;cursor:crosshair;user-select:none}
.gdn-models canvas.md-map{position:static;pointer-events:auto;cursor:crosshair;height:auto;max-height:none}
.gdn-models canvas.md-cloud{position:static;width:500px;height:235px;pointer-events:none}
.gdn-models .md-map{background:#f3f7fa;border-radius:8px}
.gdn-models svg [data-slot],.gdn-models .md-tree path{cursor:pointer}
.gdn-models svg [data-slot]:hover,.gdn-models .md-tree path:hover{stroke:#183b51;stroke-width:2}
.gdn-models .cluster-map-panel{display:grid;grid-template-columns:minmax(110px,22%) minmax(0,1fr);gap:8px;align-items:center}
.gdn-models .cluster-map-panel h3{grid-column:1/-1}
.gdn-models .cluster-map-panel #model-chart{grid-column:2;grid-row:2;max-height:none}
.gdn-models .cluster-map-panel #cluster-legend{grid-column:1;grid-row:2;display:grid;grid-template-columns:1fr;max-height:335px;overflow:auto;align-self:start}
.gdn-models #cluster-legend button{text-align:left}
.gdn-models #cluster-legend span{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
`;
