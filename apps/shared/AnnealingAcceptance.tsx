import {usePlotText} from './locale.tsx';
import React from 'react';

type AnnealingAcceptanceAudit = {
  tests: number;
  accepted: number;
  direct: number;
};


// The serial solver tries to improve the incumbent first. Only proposals
// that did not beat it consume a random draw.
export function AnnealingAcceptance({steps,index,pick}: { steps: {temperature:number; audit:AnnealingAcceptanceAudit}[]; index: number; pick: (index: number) => void }){
  const tr=usePlotText();
  const {audit,temperature}=steps[index];
  const {direct,accepted,tests}=audit;
  return <section data-serial-sa="" data-tests={tests} data-accepted={accepted} data-direct={direct}>
    <strong>{tr('GeoDa serial search · Acceptance by temperature')}</strong>
    <p>{tr('Teal shows the fraction of random tests accepted. Click a bar to inspect that temperature.')}</p>
    <div style={{display:'flex',alignItems:'end',height:80,gap:2,borderBottom:'1px solid #7896af',overflowX:'auto'}}>
      {steps.map(({temperature:t,audit:a}: { temperature: number; audit: AnnealingAcceptanceAudit },j)=>{
        const rate=a.tests?a.accepted/a.tests:0;
        return <button key={j} aria-label={'Step '+(j+1)+' · '+(100*rate).toFixed(1)+'% accepted'} aria-pressed={j===index}
          type="button" data-temperature-step={j+1} data-draws={a.tests} data-accepted={a.accepted} data-direct={a.direct}
          title={'T = '+t.toPrecision(5)+' · '+a.accepted+' of '+a.tests+' accepted'}
          onClick={()=>pick(j)} style={{padding:0,flex:1,minWidth:4,height:'100%',border:0,borderRadius:0,
            background:j===index?'#fee4bd':'#e5eff3',display:'flex',alignItems:'end'}}>
          <span style={{height:Math.max(1.5,rate*100)+'%',width:'100%',background:j===index?'#c05021':'#187c82'}}/>
        </button>;
      })}
    </div>
    <p>T = {temperature.toPrecision(5)} · {accepted} / {tests} {tr('random tests accepted')}{tests?' ('+(accepted*100/tests).toFixed(1)+'%)':''}.
      {' '}{direct} {tr('moves matched or improved the best SS without a draw.')}</p>
    <p>{tr('After each local search, the best partition is restored. Even when the initial SS matches, a different order of moves can change the final map.')}</p>
  </section>;
}
