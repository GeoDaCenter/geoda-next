// Compare actual serialized responses with the UI contracts. Extra result
// fields are fine, but each field the UI relies on must have the right shape.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const requests = JSON.parse(readFileSync('tests/reference/teaching.json', 'utf8'));
for (const model of ['ols', 'lag', 'error']) {
  requests[model].options = {classic_report:true, white:false, covariance:true};
}
const x = ['unemprt', 'lt_high', 'noveh'];
requests.kmedians = {
  ...requests.kmeans, model:'kmedians',
  options:{...requests.kmeans.options, init:'random', distance:'manhattan'},
};
requests.pca = {model:'cluster_tool', method:'pca', x, options:{transform:'z', solver:'SVD'}};
requests.pcaEigen = {...requests.pca, options:{transform:'z', solver:'Eigen'}};
requests.scatter = {model:'scatter', x:x.slice(0,2), options:{standard:false, selected:[0,5]}};
requests.matrix = {model:'matrix', x, options:{operation:'fit', standard:true, selected:[0,5]}};
requests.smooth = {model:'matrix', x, options:{operation:'smooth', span:0.3, iterations:3, delta:0.02}};

const dir = mkdtempSync(join(tmpdir(), 'geoda-models-'));
try {
  const recipe = join(dir, 'requests.json');
  writeFileSync(recipe, JSON.stringify(requests));
  const study = resolve('target/release/examples', process.platform==='win32' ? 'study.exe' : 'study');
  const responses = JSON.parse(execFileSync(study, ['assets/demo/Chicago.geojson', recipe], {encoding:'utf8'}));
  assert.deepEqual(Object.keys(responses).sort(), Object.keys(requests).sort());

  const types = JSON.stringify(resolve('apps/shared/modelResults.ts').replaceAll('\\', '/'));
  const checks = ['import type {ModelRequest, ModelResult} from ' + types + ';',
    'declare function check<R extends ModelRequest>(): <T extends ModelResult<R>>(result: T) => void;'];
  for (const [name, request] of Object.entries(requests)) {
    checks.push(`// ${name}`, `check<${JSON.stringify(request)}>()(${JSON.stringify(responses[name], null, 2)});`);
  }
  const source = join(dir, 'responses.ts');
  writeFileSync(source, checks.join('\n'));
  const compiler = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));
  execFileSync(process.execPath, [compiler, '--noEmit', '--strict', '--skipLibCheck',
    '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'bundler',
    '--allowImportingTsExtensions', source], {stdio:'inherit'});
  console.log('PASS', Object.keys(responses).length, 'native responses match the TypeScript contracts');
} finally {
  rmSync(dir, {recursive:true, force:true});
}
