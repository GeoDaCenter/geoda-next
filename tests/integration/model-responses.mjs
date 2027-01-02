// Compare actual serialized responses with the UI contracts. Extra result
// fields are fine, but each field the UI relies on must have the right shape.
import assert from 'node:assert/strict';
import {spregDefaults,spregModels,spregRequest} from '../../apps/shared/spreg.ts';
import {saveRegression,restoreRegression} from '../../apps/shared/regression-view.ts';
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

  // Use the dialog defaults and supply only the extra inputs needed by this
  // 72-row fixture. Exercise the actual project codec before native dispatch.
  const grid={};
  for(const {id,model} of spregModels){
    const settings=spregDefaults(id);
    let y='y';
    if(settings.choice.grouped)settings.regime='g';
    if(model==='tsls'||model.startsWith('gm_endog_error')){
      settings.yend=['end'];
      settings.q=['q','z'];
    }
    if(model==='probit')y='binary';
    if(model==='nslx'){
      y='ne';
      Object.assign(settings,{east:'east',north:'north',neighbors:'5',lagged:['a']});
    }
    if(model==='skater_reg')Object.assign(settings,{regions:'3',quorum:'10'});
    const {spec,error}=spregRequest(settings,[y,'a','b'],'rook',72);
    assert.ok(spec,id+' '+error);
    assert.equal(spec.model,model);
    grid[id]=restoreRegression(saveRegression(spec));
    assert.deepEqual(grid[id],spec);
  }
  assert.equal(Object.keys(grid).length,29);
  writeFileSync(recipe,JSON.stringify(grid));
  const fits=JSON.parse(execFileSync(study,['tests/reference/phase5-grid.geojson',recipe],{encoding:'utf8'}));
  const response=JSON.parse(readFileSync('tests/reference/phase5-grid.geojson','utf8')).features;
  for(const [id,spec] of Object.entries(grid)){
    const fit=fits[id];
    assert.equal(fit.model,spec.model,id);
    assert.ok(fit.beta.length>0&&fit.beta.every(Number.isFinite),id);
    if(spec.options.regimes)assert.equal(fit.regimes,'g',id);
    if(id==='skater_reg')assert.equal(new Set(fit.regionalization.labels).size,3);
    const predicted=fit.predy??fit.fitted;
    assert.equal(predicted.length,response.length,id);
    response.forEach(({properties},i)=>assert.ok(Math.abs(predicted[i]+fit.residuals[i]-properties[spec.y])<1e-8,id));
  }
  console.log('PASS',Object.keys(grid).length,'Spreg dialog recipes and output rows');
} finally {
  rmSync(dir, {recursive:true, force:true});
}
