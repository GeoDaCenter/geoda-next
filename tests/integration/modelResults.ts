// Checked by tsc without emitting or invoking an IPC call.
import type {RunModel} from '../../apps/shared/types.ts';
import {runModel, type LineFit, type ModelRequest} from '../../apps/shared/modelResults.ts';

type Assert<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;

export async function checkResponseInference(run: RunModel) {
  const x = ['income', 'area'];
  const selection = {standard:false, selected:[2]};
  const smoothing = {span:0.4, iterations:3, delta:0};
  const scatter = await runModel(run, {model:'scatter', x, options:selection});
  const curve = await runModel(run, {model:'lowess', x, ...smoothing});
  const fit = await runModel(run, {model:'matrix', x, options:{operation:'fit', ...selection}});
  const smooth = await runModel(run, {model:'matrix', x, options:{operation:'smooth', ...smoothing}});
  const pca = await runModel(run, {model:'cluster_tool', method:'pca', x,
    options:{solver:'SVD', transform:'z'}});
  const regression = await runModel(run, {model:'ols', y:'rate', x, weights:'none',
    options:{classic_report:true, covariance:false, white:false}});
  const clusters = await runModel(run, {model:'ward', x, k:3});

  type FitCell = typeof fit.cells[number];
  type CurveCell = typeof smooth.cells[number];
  type Checks = [
    Assert<Equal<typeof scatter.full, LineFit | null>>,
    Assert<Equal<typeof curve, (number | null)[]>>,
    Assert<Equal<FitCell['fit'], typeof scatter | undefined>>,
    Assert<Equal<CurveCell['points'], [number, number][] | undefined>>,
    Assert<Equal<'fit' extends keyof CurveCell ? true : false, false>>,
    Assert<Equal<typeof pca.pca.loadings, number[][]>>,
    Assert<Equal<typeof regression.model, 'ols'>>,
    Assert<Equal<typeof regression.beta, number[]>>,
    Assert<Equal<typeof clusters.model, 'ward'>>,
    Assert<Equal<typeof clusters.labels, number[]>>,
    Assert<Equal<'beta' extends keyof typeof clusters ? true : false, false>>,
    Assert<Equal<string extends keyof typeof pca ? true : false, false>>,
    Assert<Equal<{model:'lowess'; x:string[]} extends ModelRequest ? true : false, false>>,
  ];
  const verified: Checks[number] = true;
  return verified;
}
