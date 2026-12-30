import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {VariablePicker} from './VariablePicker.tsx';
import {usePlotText} from './locale.tsx';
import {schemes,coLegend} from './colocation.ts';

type CoFieldsData = LegacyRecord & {
  matches: number[];
  labels: string[];
  counts: number[];
  mismatch: string;
};

type CoFieldsColoc = LegacyRecord & {
  legend: CoFieldsLegendItem[];
  order: number[];
};

type CoFieldsLegendItem = LegacyRecord & {
  color: string;
  label: string;
};

export type CoSettings = {
  coScheme: string;
  coOrder: string[];
  coColors: string[];
  excludeCodes: number[];
};

export function CoFields({columns,x,choose,co,configureCo,data,coloc,editCo}: {
  columns: string[];
  x: string[];
  choose: (names: string[]) => void;
  co: CoSettings;
  configureCo: (value: CoSettings) => void;
  data: CoFieldsData | null;
  coloc: CoFieldsColoc | null;
  editCo: (order: number[], colors: string[]) => void;
}){
  const t=usePlotText();
  return <>
    <style>{`
.co-header,.co-row,.co-row label{display:flex;align-items:center;gap:7px}
.co-header{justify-content:space-between}
.co-header button{font-size:11px;padding:3px 7px}
.co-list{max-height:148px;overflow:auto;background:white;border:1px solid #ccd9e3;border-radius:6px}
.co-row{padding:5px 8px;min-height:22px}
.co-row+.co-row{border-top:1px solid #eef2f6}
.co-row label{flex:1;cursor:pointer;overflow-wrap:anywhere}
.co-row input[type=color]{height:22px;width:26px;padding:0;border:0;margin:0;cursor:pointer;background:none}
.co-row input:disabled{opacity:.8}
    `}</style>
    <VariablePicker title="Select Variables" columns={columns} fields={x} min={2} max={16}
      onChange={next=>{
        configureCo({...co,coOrder:[] as string[],coColors:[] as string[],excludeCodes:[] as number[]});
        choose(next);
      }}/>
    <label>{t('Color scheme')}<select id="co-scheme" value={co.coScheme}
      onChange={e=>configureCo({...co,coScheme:e.target.value,coOrder:[],coColors:[]})}>
      {Object.entries<{title:string}>(schemes).map(([id,s])=><option key={id} value={id}>{id.startsWith('quantile')?t('Quantile/Natural Breaks Map')+' ('+id.slice(8)+')':t(s.title)}</option>)}
    </select></label>
    {coloc&&data&&<>
      <div className="co-header"><b>{t('Set up co-locations')}</b>
        <button type="button" disabled={!co.excludeCodes.length&&!co.coOrder.length}
          onClick={()=>configureCo({...co,coOrder:[] as string[],coColors:[] as string[],excludeCodes:[] as number[]})}>{t('Reset')}</button>
      </div>
      <div className="co-list">
        {data.matches.map((count: number,i: number)=>{
          const item=coloc.legend[i],code=Number(item.key),checked=!item.hidden;
          return <div className="co-row" key={code}>
            <label><input type="checkbox" data-co-code={code} checked={checked}
              disabled={checked&&data.matches.length-co.excludeCodes.length===1}
              onChange={()=>configureCo({...co,excludeCodes:checked?[...co.excludeCodes,code]:
                co.excludeCodes.filter((c: number)=>c!==code)})}/>
              <span>{item.key===item.label?item.key:item.key+' · '+t(item.label)}</span>
            </label>
            <small>{count}</small>
            <input type="color" aria-label={t('Color for code')+' '+code} value={item.color}
              onChange={e=>editCo(coloc.order,coloc.legend.map((v: CoFieldsLegendItem,j: number)=>i===j?e.target.value:v.color))}/>
          </div>;
        })}
      </div>
      <small>{t('Unchecked matches and mismatches go to Others ({code}). Missing values stay empty.').replace('{code}',data.mismatch)}</small>
      {co.coScheme!=='unique'&&<small>{t('This scheme labels existing codes. It does not run a new analysis.')}</small>}
    </>}
  </>;
}

// One draft per dialog. A changed field set invalidates the previous preview
// immediately, even while the host is answering a previous request.
export function CoDialog({run,close,open,integer}: {
  run: RunModel;
  close: (enabled: boolean) => void;
  open: (fields: string[], options: LegacyRecord) => void;
  integer?: string[];
}){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null),query=useRef(run),queue=useRef(Promise.resolve());
  query.current=run;
  const [columns,setColumns]=useState(integer??[]),[x,choose]=useState<string[]>([]);
  const [co,configureCo]=useState({coScheme:'unique',coOrder:[] as string[],coColors:[] as string[],excludeCodes:[] as number[]});
  const [data,display]=useState<CoFieldsData | null>(null),[error,fail]=useState(''),[busy,lock]=useState(false);
  useEffect(()=>{
    let live=true;
    const el=ref.current!;
    el.showModal();
    if(!integer)queue.current=query.current({model:'statmap',method:'metadata'}).then(meta=>{
      if(live)setColumns(meta.integer as string[]);
    }).catch((e: Error)=>{if(live)fail(e.message)});
    return ()=>{live=false;el.close()};
  },[]);
  useEffect(()=>{
    let live=true;
    if(x.length<2)return;
    queue.current=queue.current.then(async()=>{
      if(!live)return;
      try{
        const result=await query.current({model:'statmap',method:'colocation',x,options:{}}) as CoFieldsData;
        if(!live)return;
        if(!result.matches.length)throw Error('No common categories. Choose other variables.');
        display(result);
      }catch(e){if(live)fail(errorMessage(e))}
    });
    return ()=>{live=false};
  },[x]);
  const coloc=data&&coLegend(data,co);
  function editCo(order: number[],colors: string[]){
    configureCo({...co,coOrder:order.map((i: number)=>coloc!.legend[i].key),coColors:order.map((i: number)=>colors[i])});
  }
  async function submit(){
    if(!coloc||busy)return;
    lock(true);
    try{await open(x,co);close(true)}
    catch(e){fail(errorMessage(e));lock(false)}
  }
  return <dialog ref={ref} data-co-dialog="" aria-labelledby="co-title"
    onCancel={e=>{e.preventDefault();if(!busy)close(false)}}>
    <style>{`
      [data-co-dialog]{width:min(410px,88vw);max-height:88vh;overflow:hidden;box-sizing:border-box;border:1px solid #b5cbd9;border-radius:10px;padding:16px;color:inherit;background:white}
      [data-co-dialog]::backdrop{background:#142f4938}
      [data-co-dialog] h3{margin:0 0 10px;font:650 16px system-ui}
      [data-co-dialog] fieldset{border:0;margin:0;padding:0;display:grid;gap:9px;min-width:0}
      [data-co-dialog] .variable-picker{margin:0}
      [data-co-dialog] .vp-list{max-height:clamp(96px,22vh,185px)}
      [data-co-dialog] .co-row input[type=checkbox]{width:auto}
      [data-co-dialog] fieldset:has([role=alert]) .co-body{max-height:calc(88vh - 186px)}
      [data-co-dialog] .co-body{display:grid;gap:9px;overflow:auto;max-height:calc(88vh - 120px);padding:0 3px;min-width:0}
      [data-co-dialog] footer{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}
    `}</style>
    <h3 id="co-title">{t('Co-location Settings')}</h3>
    <fieldset disabled={busy}>
      <div className="co-body">
      <CoFields {...{columns,x,co,configureCo,data,coloc,editCo}}
        choose={next=>{display(null);fail('');choose(next)}}/>
      </div>
      {error&&<small role="alert">{t(error)}</small>}
      <footer>
        <button type="button" data-co-close="" onClick={()=>close(false)}>{t('Close')}</button>
        <button type="button" data-co-ok="" className="primary" disabled={!coloc} onClick={submit}>{t('OK')}</button>
      </footer>
    </fieldset>
  </dialog>;
}
