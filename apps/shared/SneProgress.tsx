import type {LegacyRecord, StudyData, RunModel} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {EmbeddingPlot} from './EmbeddingPlot.tsx';
import {usePlotText} from './locale.tsx';

// Request a bounded slice at a time. Only the final reply is a savable fit.
// Closing the view discards its job while Stop evaluates the last complete step.
export function useSneRun(run: RunModel,id: string){
  const pending=useRef<LegacyRecord>(null);
  const [progress,update]=useState<LegacyRecord | null>(null);
  useEffect(()=>()=>{if(pending.current)pending.current.closed=true},[id]);
  function stop(){
    if(!pending.current)return;
    pending.current.stop=true;
    update(prev=>prev&&{...prev,stopping:true});
  }
  async function fit(spec: LegacyRecord){
    const job={id,token:crypto.randomUUID()};
    const session: {closed?:boolean; stop?:boolean}=pending.current={};
    const request=(action: string)=>run({model:spec.model,method:spec.method,job:{...job,action}});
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

export function SneProgress({task,data,fields,selected,style,pointColors}: {
  task: LegacyRecord;
  data: StudyData;
  fields: string[];
  selected: Set<number>;
  style: LegacyRecord;
  pointColors: string[] | undefined;
}){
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
