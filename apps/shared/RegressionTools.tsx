import type {RegressionWeights} from './regression-view.ts';
import {usePlotText} from './locale.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React, {useState} from 'react';

type RegressionToolsConfig = {
  x: string[];
  y?: string;
  weights?: string;
  options?: LegacyRecord;
  csr?: RegressionWeights;
};
type RegressionToolsLast = {key: string; download?: string; error?: string; output?: unknown};

type RegressionToolsValue = {
  diagnostics: LegacyRecord[];
};


const tools = {
  dgp: 'Simulate a sample', monte_carlo: 'Monte Carlo experiment',
  diagnostics: 'Model diagnostics', wald: 'Wald restrictions on this fit',
  likelihood_ratio: 'Likelihood ratio', spmultiplier: 'Spatial multipliers',
  i_multipliers: 'Individual multipliers'
};

function defaults(tool: string, x: string[]) {
  switch (tool) {
    case 'wald': return {r:[[0, 1, ...x.slice(1).map(()=>0)]], q:[0]};
    case 'diagnostics': return {spat_diag:true, moran:true, white_test:true};
    case 'likelihood_ratio': return {null:{model:'ols',x}, alternative:{model:'lag',x}};
    case 'i_multipliers': return {model:'lag',coef:0.3};
    case 'spmultiplier': return {method:'full',rho:0.3};
    default: return {family:'lag', beta:[1,...x.map(()=>0.5)], rho:0.24, rng:'numpy', seed:122, varu:0.04,
      ...(tool==='monte_carlo' && {replications:6})};
  }
}

export function RegressionTools({config,run,hasWeights}: { config: RegressionToolsConfig; run: RunModel; hasWeights: boolean }) {
  const {x,y}=config;
  const t=usePlotText();
  const [tool,choose]=useState('dgp');
  const [input,setInput]=useState<string | null>(null);
  const [graph,setGraph]=useState(config.weights==='none'?'rook':config.weights);
  const [busy,setBusy]=useState(false);
  const [last,setLast]=useState<RegressionToolsLast | null>(null);
  const body=input??JSON.stringify(defaults(tool,x),null,2);
  const key=JSON.stringify([tool,body,graph,config]);
  const result=last?.key===key?last:null;
  async function calculate(){
    setBusy(true);
    try {
      const options=JSON.parse(body);
      const spec=tool==='wald'?{...config,options:{...config.options,wald:options}}:
        {model:tool,weights:graph,...(graph==='csr'&&{csr:config.csr}),options,...(['dgp','monte_carlo'].includes(tool)?{x}:
          tool==='diagnostics'?{x,y}:tool==='likelihood_ratio'?{y}:{})};
      const value=await run(spec) as RegressionToolsValue;
      const output=tool==='wald'?value.diagnostics.at(-1):value;
      setLast({key,output,download:JSON.stringify({spec,output},null,2)});
    }catch(e){setLast({key,error:errorMessage(e)||String(e)});}
    finally{setBusy(false);}
  }
  function download(){
    const url=URL.createObjectURL(new Blob([result!.download!],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url; link.download=tool+'.json'; link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <details id="model-tools">
    <summary>{t('Simulation and diagnostics')}</summary>
    <label>Analysis<select id="model-tool" disabled={busy} value={tool} onChange={e=>{choose(e.target.value);setInput(null);}}>
      {Object.entries(tools).map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
    {tool!=='wald' && <label>Weights<select value={graph} onChange={e=>setGraph(e.target.value)}>
      {['none','rook','queen',...(config.csr?['csr']:[]),...(hasWeights?['active']:[])].map(v=><option key={v}>{v}</option>)}
    </select></label>}
    <p>{['dgp','monte_carlo'].includes(tool)?'Coefficient order · Intercept, '+x.join(', '):
      tool==='wald'?'Enter R and q in coefficient order for Rβ = q.':
      tool==='i_multipliers'?'Choose lag, slx, kernel, power or exponential.':'Edit the parameters below.'}</p>
    <label>Options (JSON)<textarea id="model-tool-options" rows={7} style={{width:'100%',font:'12px monospace',boxSizing:'border-box'}}
      value={body} onChange={e=>setInput(e.target.value)}/></label>
    <button type="button" onClick={()=>setInput(null)}>Defaults</button>
    <button id="model-tool-run" type="button" disabled={busy} onClick={calculate}>{busy?'Calculating…':'Calculate'}</button>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.download && <><button type="button" onClick={download}>Save JSON</button>
      <pre id="model-tool-result" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:240,overflow:'auto'}}>
        {JSON.stringify(result.output,(_,v)=>Array.isArray(v)&&v.length>20?[...v.slice(0,20),'… '+(v.length-20)+' more in download']:v,2)}
      </pre></>}
  </details>;
}
