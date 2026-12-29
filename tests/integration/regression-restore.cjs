// Mount the real dialog with project views in Chrome. Compare the refitted
// Wasm results with the production native CLI on the same ordered grid.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {execFileSync}=require('node:child_process');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {saveRegression}=require('../../apps/shared/regression-view.cjs');
const {attachViews,detachViews}=require('../../apps/shared/project-db.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'geoda-restore-'));
const grid='tests/reference/phase5-grid.geojson';
const specs={
  ord:{model:'lag',weights:'rook',options:{method:'ORD',epsilon:1e-7,spat_impacts:'all'}},
  optimal:{model:'tsls',weights:'none',options:{yend:['end'],q:['q','z'],sig2n_k:false,robust:'ogmm'}},
  bfgs:{model:'nslx',weights:'none',options:{coords:['east','north'],neighbors:5,slx_vars:[true,false],transform:'exponential',var_flag:0}},
  ols:{model:'ols',weights:'rook',options:{robust:'white',vif:true,spat_diag:true}},
  mixed:{model:'lag',weights:'rook',options:{regimes:'g',cols2regi:[true,false],constant_regi:'one'}},
  sdm:{model:'sdm',weights:'rook',options:{slx_lags:1,slx_vars:[true,true],spat_impacts:'full'}},
  wide:{model:'panel_fe',weights:'none',options:{time_effects:false,hausman:false,spat_diag:false,
    wide:{periods:[1,2],y:['y','ne'],x:[['a','end'],['b','z']]}}},
  sur:{model:'sur',weights:'none',options:{iter:false,equations:[{y:'ne',x:['a','z'],yend:[],q:[]}]}},
  olsRegions:{model:'ols_endog_regimes',weights:'rook',options:{quorum:5}},
  tslsRegions:{model:'tsls_endog_regimes',weights:'rook',options:{quorum:10,n_clusters:3,yend:['end'],q:['z']}},
  lagRegions:{model:'gm_lag_endog_regimes',weights:'rook',options:{quorum:13}},
  errorRegions:{model:'gmm_error',weights:'rook',options:{regimes:'g',estimator:'hom',add_wy:false,yend:['end'],q:['q','z']}},
  jointError:{model:'gm_error',weights:'rook',options:{regimes:'g',regime_err_sep:false,constant_regi:'one',cols2regi:[true,false]}},
  jointIV:{model:'gm_endog_error_hom',weights:'rook',options:{regimes:'g',regime_err_sep:false,constant_regi:'many',
    cols2regi:[true,false,true],max_iter:1,A1:'het',yend:['end'],q:['q','z']}},
  jointCombo:{model:'gmm_error',weights:'rook',options:{regimes:'g',regime_err_sep:false,constant_regi:'many',
    cols2regi:[true,true,true,true],max_iter:1,estimator:'het',add_wy:true,yend:[],q:[],slx_lags:1,hard_bound:false}},
  sharedTSLS:{model:'tsls',weights:'none',options:{regimes:'g',constant_regi:'many',cols2regi:[true,false,false],sig2n_k:true,yend:['end'],q:['q','z']}},
  sharedGM:{model:'gm_lag',weights:'rook',options:{regimes:'g',constant_regi:'many',cols2regi:[true,true],sig2n_k:false,robust:'white',yend:[],q:[],lag_q:true,w_lags:1}},
  sharedSDM:{model:'sdm',weights:'rook',options:{regimes:'g',constant_regi:'many',cols2regi:[true,false,true,false],slx_lags:1,slx_vars:[true,true]}},
  sharedSUR:{model:'sur',weights:'rook',options:{regimes:'g',iter:false,nonspat_diag:true,spat_diag:true,equations:[{y:'ne',x:['a','z'],yend:[],q:[]}]}},
  errorSUR:{model:'sur_error_ml',weights:'rook',options:{vm:true,spat_diag:true,nonspat_diag:true,equations:[{y:'ne',x:['a','z'],yend:[],q:[]}]}},
  step:{model:'gm_error_het',weights:'rook',options:{step1c:true,max_iter:1}},
  search:{model:'stge_kb',weights:'rook',options:{p_value:0.05,w_lags:2}}
};
for(const spec of Object.values(specs))Object.assign(spec,{y:'y',x:['a','b']});
specs.bfgs.y='ne';
const expansion=require('../reference/spreg-expansion.json').cases;
for(const key of ['default_lag','default_gm_lag','default_tsls','default_error','joint_white','joint_hac',
    'joint_tests','directed_lag','slx_original','wls','sdm_no_cfh','bfgs_eps'])specs[key]=expansion[key].spec;
specs.powerList={...specs.default_lag,options:{regimes:'g',spat_impacts:['simple','power'],mtol:1e-6}};
specs.savedSeparate={...specs.default_lag,options:{regimes:'g',regime_mode:'separate'}};
for(const key of ['slopeNone','sdm','directed_lag_ORD','numeric_error_ORD','binary_error','island_lag_FULL','duplicate']){
  specs['defaults_'+key]=require('../reference/spreg-defaults.json').cases[key].spec;
}
specs.probitLimit=require('../reference/spreg-controls.json').cases.probit.spec;
specs.affinity=require('../reference/spreg-completion.json').cases.affinity.spec;
const compatibility=require('../reference/spreg-compatibility.json').cases;
for (const key of ['sdm_mode','sdem_mode','gm_sdm_mode','gm_lag_split','slx_intercept_None',
    'gm_combo_bound_None','het_2','sur_diag_False','sur_error_ml_diag_True']) {
  specs['compat_'+key]=compatibility[key].spec;
}
const regional=require('../reference/spreg-regional.json').cases;
for(const key of ['grid_iv_wx_ak','grid_iv_white','ols_white','tsls_wx','gm_lag_higher',
    'skater_tsls','skater_gm_lag','probit_newton','gm_combo_lambda_bound','bfgs_norm']){
  specs['regional_'+key]=regional[key].spec;
}
const split=require('../reference/spreg-split.json').cases;
for(const key of ['split_gmm_hom_error_1','split_gmm_het_combo_iv_2','split_gmm_soft_het_1',
  'gm_lag_err','gm_combo_hom_lag','gm_lag_fixed','gm_lag_shared','gm_sdm_shared_1','tsls_fixedwx',
  'endog_iv_False','endog_iv_True','sur_error_gm_True_vm','sur_error_gm_False_spat_diag']){
  specs['split_'+key]=split[key].spec;
}
const inference=require('../reference/spreg-inference.json').cases;
for(const key of ['hac_tsls_1_1_edges','hac_gm_lag_0_1_coords','hac_gm_lag_1_0_edges',
  'split_gmm_hom_combo_1_mask','split_gmm_het_combo_iv_1_inverse','split_gmm_het_combo_1_higher',
  'iter_gmm_hom_combo_1_iter','iter_gmm_het_endog_0_iterwx','ml_base_1','iv_fixed_q_1']){
  specs['inference_'+key]=inference[key].spec;
}
const reporting=require('../reference/spreg-reporting.json').cases;
for(const key of ['slx_white_1_on','slx_hac_2_on','ols_classic_0_off','tsls_hac_1_on',
  'tsls_white_2_skip','gm_lag_hac_1_on','iter_gmm_gm_error_het_2_0','iter_gmm_gm_combo_hom_2_0']){
  specs['reporting_'+key]=reporting[key].spec;
}
const optimization=require('../reference/spreg-optimization.json').cases;
for(const key of ['tsls_spreg_1_True','tsls_spreg_0_False','gm_lag_spreg_0_None',
  'gm_lag_optimal_1_None','bfgs_1_1_1','ncg_2_1_1','skater_sqeuclidean_midrange',
  'jac_exponential_10_2_0','jac_power_4_1_1','vector_eps']){
  specs['optimization_'+key]=optimization[key].spec;
}
const contracts=require('../reference/spreg-contracts.json').cases;
for(const key of ['labels_0','labels_1','public_masked','public_one','public_case','public_relative',
  'public_all','ogmm_tsls_True_0','cuts_cityblock_4','jac_power_8_2_0']){
  specs['contracts_'+key]=contracts[key].spec;
}
const boundaries=require('../reference/spreg-boundaries.json').cases;
for(const key of ['ols_wx2','ols_latex','tsls_latex','error_vm','tsls_white','probit_name',
                  'regimes_ols_all','nslx_eps','nslx_coords','stop_5_2']){
  specs['boundaries_'+key]=boundaries[key].spec;
}
specs.standaloneLM=require('../reference/spreg-extended.json').cases['grid/olshac'].spec;
const keys=Object.keys(specs);
const views=[];
for(let i=0;i<keys.length;i+=16){
  const group=Object.values(specs).slice(i,i+16).map(s=>({kind:'regression',...saveRegression(s)}));
  views.push(...detachViews(attachViews('{}',group)).views);
}
const file=path.join(dir,'study.json');
fs.writeFileSync(file,JSON.stringify(specs));
const native=JSON.parse(execFileSync('target/release/examples/study',[grid,file],{maxBuffer:4*1024*1024}));
const fixture={views,keys,specs,
  reports:Object.fromEntries(keys.filter(k=>k.startsWith('reporting_')||k==='standaloneLM').map(k=>[k,{
    ids:native[k].diagnostics.map(d=>d.id),warnings:native[k].warnings,converged:native[k].solver.converged
  }])),
  hac: Object.fromEntries(keys.filter(k=>k.startsWith('inference_hac_')).map(k=>[k,{
    names:native[k].names, vm:native[k].vm, chow:native[k].diagnostics.find(t=>t.id==='chow_joint').stat
  }])),
  betas:keys.map(k=>native[k].beta??native[k].regionalization.labels),data:fs.readFileSync(grid,'base64'),
  wasm:fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm','base64')};
fs.writeFileSync(path.join(dir,'fixture.js'),'window.fixture='+JSON.stringify(fixture));
const contents=`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Models} from './apps/shared/Models.tsx';
import {sameRecipe} from './apps/shared/regression-view.cjs';
async function verify(){
const {views,keys,specs,betas,data,wasm}=window.fixture;
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const core=(await WebAssembly.instantiate(bytes(wasm))).instance.exports;
function dispatch(cmd,payload=new Uint8Array(0)){
  const h=new TextEncoder().encode(JSON.stringify(cmd));
  const start=core.prepare_command(h.length+payload.length);
  const v=new Uint8Array(core.memory.buffer);
  v.set(h,start); v.set(payload,start+h.length);
  const p=core.dispatch(h.length);
  const r=JSON.parse(new TextDecoder().decode(new Uint8Array(core.memory.buffer,p,core.reply_len())));
  if(r.error)throw Error(r.error);
  return r;
}
const raw=bytes(data);
const {epoch}=dispatch({op:'open',name:'grid',format:'geojson',sizes:[raw.length,0,0,0]},raw);
const sample=dispatch({op:'study',epoch,spec:{model:'data'}}).result;
const checked=new Set();
function run(i,spec){
  if (spec.model==='dgp')return dispatch({op:'study',epoch,spec}).result;
  const key=keys[i];
  if(!sameRecipe(specs[key],spec))throw Error('Recipe drift '+key);
  const result=dispatch({op:'study',epoch,spec}).result;
  const values=result.beta??result.regionalization.labels;
  if(values.length!==betas[i].length||!values.every((b,j)=>Math.abs(b-betas[i][j])<1e-9))
    throw Error('Coefficient drift '+key);
  const report=window.fixture.reports[key];
  if(report && !sameRecipe(report,JSON.parse(JSON.stringify({
    ids:result.diagnostics.map(d=>d.id),warnings:result.warnings,converged:result.solver.converged
  }))))throw Error('Diagnostic or warning drift '+key);
  const hac=window.fixture.hac[key];
  if(hac){
    const chow=result.diagnostics.find(t=>t.id==='chow_joint');
    if(!sameRecipe(result.vm_names,hac.names)||!chow||Math.abs(chow.stat-hac.chow)>1e-9||
        !hac.vm.every((row,r)=>row.every((v,c)=>Math.abs(result.vm[r][c]-v)<1e-9)))
      throw Error('Restored HAC inference drift '+key);
  }
  checked.add(i);
  return result;
}
createRoot(document.querySelector('main')).render(<>{views.map((v,i)=>
  <Models key={i} kind="regression" data={sample} view={v} run={s=>run(i,s)} selected={[]}/>)}</>);
const timer=setInterval(()=>{
  if(checked.size===keys.length&&document.querySelectorAll('#model-output').length===keys.length){
    clearInterval(timer);
    if(document.querySelectorAll('#model-impacts-full,#model-impacts-power').length!==3)throw Error('Missing impacts');
    if(document.querySelectorAll('[data-probit-table]').length!==2)throw Error('Missing Probit table');
    const effects=[...document.querySelectorAll('[data-probit-table]')].map(t=>
      t.closest('#model-output').querySelector('[data-marginal-effects]').rows.length).sort();
    if(effects.join(',')!=='3,4')throw Error('Missing lagged marginal effects');
    if(document.querySelectorAll('#model-tex').length!==4)throw Error('Missing LaTeX export');
    if(!document.body.textContent.includes('spreg OGMM'))throw Error('Missing OGMM covariance note');
    const tools=document.querySelector('#model-tools');
    tools.open=true;
    tools.querySelector('#model-tool-run').click();
    const simulation=setInterval(()=>{
      if(tools.querySelector('[role=alert]'))throw Error(tools.textContent);
      if(tools.querySelector('#model-tool-result')?.textContent.includes('"y"')){
        clearInterval(simulation);window.finish('PASS '+checked.size);
      }
    },50);
  }
},50);
setTimeout(()=>window.finish('Missing dialog or result '+JSON.stringify([...checked])+' '+
  [...document.querySelectorAll('[role=alert]')].map(e=>e.textContent).join(', ')),30000);
}
verify().catch(e=>window.finish(e.stack||e.message));
`;
require('esbuild').buildSync({stdin:{contents,loader:'jsx',resolveDir:process.cwd()},bundle:true,
  banner:{js:'try {'}, footer:{js:'} catch(e){window.finish(e.stack||e.message);}'},
  loader:{'.wgsl':'text','.png':'dataurl'},outfile:path.join(dir,'test.js')});
const html=path.join(dir,'test.html');
fs.writeFileSync(html,'<!doctype html><main></main><script>window.finish=s=>fetch("/done",{method:"POST",body:s});window.onerror=(m,u,l,c,e)=>window.finish(e?.stack||m)</script><script src="fixture.js"></script><script src="test.js"></script>');
const chrome=process.env.CHROME|| (process.platform==='darwin'?
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome');
// Wait for the mounted components. A virtual-time deadline can expire
// before Chrome finishes compiling the production WebAssembly module.
let browser, timer, finished=false;
function finish(result) {
  if(finished)return;
  finished=true;
  clearTimeout(timer);
  if(result==='PASS '+keys.length)console.log('PASS project refit',keys.join(', '));
  else {console.error(result);process.exitCode=1;}
  browser?.kill();
  server.close();
  server.closeAllConnections();
}
const server=http.createServer((req,res)=>{
  if(req.method==='POST' && req.url==='/done'){
    let text='';
    req.on('data',body=>{if(text.length<4096)text+=body;});
    req.on('end',()=>{res.end();finish(text);});
    return;
  }
  const file=req.url==='/'?'test.html':req.url==='/test.js'?'test.js':req.url==='/fixture.js'?'fixture.js':null;
  if(!file){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',file==='test.html'?'text/html;charset=utf-8':'text/javascript;charset=utf-8');
  fs.createReadStream(path.join(dir,file)).pipe(res);
});
server.listen(0,'127.0.0.1',()=>{
  timer=setTimeout(()=>finish('Chrome did not report a result'),60000);
  browser=spawn(chrome,['--headless=new','--no-first-run','--disable-background-networking',
    '--user-data-dir='+path.join(dir,'profile'),'http://127.0.0.1:'+server.address().port+'/'],
    {stdio:'ignore'});
  browser.on('error',err=>finish(err.message));
  browser.on('close',code=>{
    if(!finished)finish('Unexpected Chrome exit '+code);
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  });
});
