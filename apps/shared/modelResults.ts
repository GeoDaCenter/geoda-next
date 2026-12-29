// Response shapes shared by the native and Wasm Study::run dispatchers.
// A method or operation can change the response even for the same model.

type Coefficient = {value: number; se: number | null; t: number | null; p: number | null};
export type LineFit = {
  n: number;
  sse: number;
  r2: number | null;
  intercept: Coefficient;
  slope: Coefficient;
};

export type ScatterResult = {
  n: number;
  marked: number;
  missing: number;
  scale: [number, number, number, number];
  full: LineFit | null;
  selected: LineFit | null;
  other: LineFit | null;
  chow: {df: number; f: number; p: number} | null;
};

type Point = [number, number];
type Cell<T> = {row: number; col: number} & (
  | (T & {error?: never})
  | ({error: string} & {[K in keyof T]?: never})
);
type Smoothing = {span: number; iterations: number; delta: number};
type Selection = {standard: boolean; selected: number[]};

export type MatrixFit = {
  names: string[];
  standard: boolean;
  scales: (Point | null)[];
  cells: Cell<{fit: ScatterResult}>[];
};

export type MatrixSmooth = Smoothing & {
  names: string[];
  cells: Cell<{points: Point[]}>[];
};

export type PcaResult = {
  values: number[];
  groups: {label: string; slots: number[]}[];
  // The first two components are paired by row. Later components are columns.
  coordinates: Point[];
  pca: {
    solver: 'SVD' | 'Eigen';
    eigenvalues: number[];
    loadings: number[][];
    squared: number[][];
    offsets: number[];
    scales: number[];
    divisor: number;
    proportion: number[];
    cumulative: number[];
    recommended: number;
    reaches95: number;
    kaiser: number;
    remaining: number[][];
  };
};

export type Estimator = 'ols' | 'lag' | 'error';
export type ClassicOptions = {
  estimator: Estimator;
  weights: string;
  whiteTest: boolean;
  coefficientMatrix: boolean;
  predictions: boolean;
};

export type ClassicResult<M extends Estimator = Estimator> = {
  model: M;
  n: number;
  df: number;
  links: number;
  y: string;
  x: string[];
  names: string[];
  beta: number[];
  se: number[];
  stat: number[];
  p: number[];
  fitted: number[];
  pred_error: number[];
  residuals: number[];
  solver: unknown;
  mean: number;
  sd: number;
  sse: number;
  sigma2: number;
  ml_sigma2: number;
  r2: number;
  adjusted_r2: number;
  loglik: number;
  aic: number;
  bic: number;
  condition: number | null;
  diagnostics: {
    id: string; name: string; value?: number;
    // F uses numerator and denominator degrees of freedom. Moran uses neither.
    df: number | `${number}, ${number}` | null;
    stat: number | null; p: number | null;
  }[];
  isolates?: number;
  f?: number | null;
  fProb?: number | null;
  vm?: number[][];
};

export type PartitionMethod = 'kmeans' | 'kmedians' | 'ward';
export type PartitionResult<M extends PartitionMethod = PartitionMethod> = {
  model: M;
  x: string[];
  n: number;
  k: number;
  labels: number[];
  sizes: number[];
  centers: number[][];
  groups: number[];
  within: number;
  total: number;
  between: number;
  ratio: number;
  boundSums?: number[];
  distances?: {groups: number[]; total: number; within: number; ratio: number} | null;
};

export type PartitionRequest = {
  model: PartitionMethod;
  x: string[];
  k: number;
  seed?: number;
  options?: Record<string, unknown>;
};

export type ModelRequest = {x: string[]} & (
  | {model: 'scatter'; options: Selection}
  | ({model: 'lowess'} & Smoothing)
  | {model: 'matrix'; options: ({operation: 'fit'} & Selection) | ({operation: 'smooth'} & Smoothing)}
  | {model: 'cluster_tool'; method: 'pca'; options: {transform: string; solver: string}}
  | {model: Estimator; y: string; weights: string;
     options: {classic_report: true; white: boolean; covariance: boolean}}
  | PartitionRequest
);

export type ModelResult<R extends ModelRequest> =
  R extends {model: 'scatter'} ? ScatterResult :
  R extends {model: 'lowess'} ? (number | null)[] :
  R extends {model: 'matrix'; options: {operation: 'fit'}} ? MatrixFit :
  R extends {model: 'matrix'; options: {operation: 'smooth'}} ? MatrixSmooth :
  R extends {model: 'matrix'} ? MatrixFit | MatrixSmooth :
  R extends {model: 'cluster_tool'; method: 'pca'} ? PcaResult :
  R extends {model: infer M extends Estimator} ? ClassicResult<M> :
  R extends {model: infer M extends PartitionMethod} ? PartitionResult<M> :
  never;

// Keep the assertion at the untyped IPC boundary. Callers must supply a
// supported request and cannot choose an unrelated response type.
export function runModel<const R extends ModelRequest>(run: (request: R) => Promise<unknown>, request: R): Promise<ModelResult<R>> {
  return run(request) as Promise<ModelResult<R>>;
}
