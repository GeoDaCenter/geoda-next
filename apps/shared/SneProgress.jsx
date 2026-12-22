import React,{useEffect,useRef,useState} from 'react';
import {EmbeddingPlot} from './EmbeddingPlot.jsx';
import {usePlotText} from './locale.jsx';

// Request a bounded slice at a time. Only the final reply is a savable fit.
// Closing the view discards its job while Stop evaluates the last complete step.
export function useSneRun(run,id){
  const pending=useRef(null);
  const [progress,update]=useState(null);
  useEffect(()=>()=>{if(pending.current)pending.current.closed=true},[id]);
  function stop(){
    if(!pending.current)return;
    pending.current.stop=true;
    update(prev=>prev&&{...prev,stopping:true});
  }
  async function fit(spec){
    const job={id,token:crypto.randomUUID()};
    const session=pending.current={};
    const request=action=>run({model:spec.model,method:spec.method,job:{...job,action}});
    update({iteration:0,maxIterations:spec.options.iterations});
    let finished=false;
    try{
      let answer=await run({...spec,job:{...job,action:'start'}});
      let paint=0;
      while(answer?.iteration){
        if(session.closed)throw Error('Expired t-SNE window');
        if(!session.stop&&performance.now()>=paint){
          update(answer);
          paint=performance.now()+70;
        }
        answer=await request(session.stop?'finish':'advance');
      }
      finished=true;
      return answer;
    }finally{
      if(!finished)await request('discard').catch(()=>{});
      if(pending.current===session){
        pending.current=null;
        if(!session.closed)update(null);
      }
    }
  }
  return {progress,stop,fit};
}

export function SneProgress({task,data,fields,selected,style,pointColors}){
  const t=usePlotText();
  const {iteration,maxIterations,lastError,preview,stopping}=task.progress;
  return <>
    <div className="abar" data-sne-progress={iteration}>
      <span>{t('Iteration')} {iteration} / {maxIterations}</span>
      <progress value={iteration} max={maxIterations} aria-label={t('Iteration')} style={{flex:1,minWidth:60}}/>
      <button type="button" data-sne-stop="" disabled={!!stopping} onClick={task.stop}>
        {t(stopping?'Stopping…':'Stop')}
      </button>
    </div>
    {lastError&&<small>{t('Error')} ({lastError.iteration}) · {lastError.error.toPrecision(7)}</small>}
    {preview&&<div style={{pointerEvents:'none'}} aria-hidden="true">
      <EmbeddingPlot coords={preview} keys={data.keys} axes={[0,1]} metrics={{kl:0}}
        style={{...style,status:false,showStats:false}} {...{fields,selected,pointColors}}/>
    </div>}
  </>;
}
