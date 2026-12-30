import type {LegacyRecord} from './types.ts';
import React,{useEffect,useState} from 'react';

import {usePlotText} from './locale.tsx';
import {SpatialLagFormula} from './SpatialLagDetails.tsx';

type SpatialLagSettings = {
  name: string;
  x: string;
  standard: boolean;
  diagonal: boolean;
  median: boolean;
  binary: boolean;
};

type SpatialLagClient = {
  queryWeights: import('./tableTypes.ts').TableWeights;
  openWeights: (epoch: string | number) => void;
};

type SpatialLagProject = {
  weightNames: string[];
  activeWeights: string;
};

export type SpatialLagCatalog = {
  entries: SpatialLagEntryItem[];
};

type SpatialLagEntryItem = {
  name: string;
  params: {method: string; format: string; family: string};
  summary: {weighted: boolean};
  kind: string;
};


export function RateWeightsPicker({names=[],value,onChange,required=true,active,open}: {
  names?: string[];
  value: string;
  onChange: (name: string) => void;
  required?: boolean;
  active?: string;
  open?: () => void;
}){
  const t=usePlotText();
  const version=JSON.stringify([active,names]);
  useEffect(()=>{
    if(open&&!names.includes(value)&&(value||active))onChange(active||'');
  },[version]);
  return <>
    {required&&<label>{t('Weights')}
      <select id={open?'calc-weights':undefined} data-rate-weights="" value={value} onChange={e=>onChange(e.target.value)}>
        <option value="">{open?t('Choose weights…'):t('Queen · first order')}</option>
        {names.map((name: string)=><option key={name}>{name}</option>)}
      </select>
    </label>}
    {open&&<button id="calc-open-weights" type="button" onClick={open} title={t('Open weights file')}>{t('Weights Manager')}</button>}
  </>;
}

export function SpatialLag({field,settings,change,numeric,client,epoch,project}: {
  field: string;
  settings: SpatialLagSettings;
  change: (value: LegacyRecord) => void;
  numeric: {name:string}[];
  client: SpatialLagClient;
  epoch: number|string;
  project: SpatialLagProject;
}){
  const t=usePlotText();
  const [catalog,show]=useState<SpatialLagCatalog | null>(null);
  const [error,fail]=useState('');
  const [refresh,reload]=useState(0);
  const version=JSON.stringify([project?.activeWeights,project?.weightNames]);
  useEffect(()=>{
    let live=true;
    fail('');
    client.queryWeights({epoch,options:{action:'catalog'}})
      .then((c)=>{if(live)show(c);})
      .catch((e: Error)=>{if(live)fail(e.message);});
    return ()=>{live=false;};
  },[epoch,version,refresh,client]);
  const {name,x,standard,diagonal,median=false,binary=false}=settings;
  const entry=catalog?.entries.find((e: SpatialLagEntryItem)=>e.name===name);
  const kernel=entry?.params.family==='kernel'||entry?.params.format==='kwt';
  const weighted=entry?.summary.weighted && (entry.kind!=='distance'||entry.params.method==='average');
  const locked=kernel||median;
  const reset={median:false,binary:false,standard:undefined,diagonal:undefined};
  // Reconcile with matrices created/removed in a separate Weights Manager.
  useEffect(()=>{
    if(name&&!project?.weightNames?.includes(name)||!name&&project?.activeWeights){
      change({...reset,name:project?.activeWeights||''});
    }
  },[version]);
  function check(label: string,id: string,checked: boolean,disabled: boolean,onChange: (enabled: boolean) => void){
    return <label className="tool-wide" style={{display:'flex',alignItems:'center',gap:8}}>
      <input id={'calc-'+id} type="checkbox" style={{width:'auto',margin:0}} checked={checked}
        disabled={disabled} onChange={e=>onChange(e.target.checked)}/>{t(label)}
    </label>;
  }
  return <>
    <label>{t('Weights')}
      <select id="calc-weights" value={entry?name:''} onChange={e=>change({...reset,name:e.target.value})}>
        <option value="">{t('Choose weights…')}</option>
        {catalog?.entries.map((e: SpatialLagEntryItem)=><option key={e.name}>{e.name}</option>)}
      </select>
    </label>
    <label>{t('Variable')}
      <select id="calc-x" value={x} onChange={e=>change({x:e.target.value})}>
        <option value="">{t('Choose a variable')}</option>
        {numeric.map(c=><option key={c.name}>{c.name}</option>)}
      </select>
    </label>
    <div className="tool-wide" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <button type="button" id="calc-open-weights" title={t('Open weights file')}
        onClick={()=>client.openWeights(epoch)}>{t('Weights Manager')}</button>
      {!entry&&<>
      <small>{error||t('Create or load weights in Tools → Weights Manager.')}</small>
      {' '}<button type="button" onClick={()=>reload(refresh+1)}>{t('Refresh')}</button>
      </>}
    </div>
      {check('Use row-standardized weights','standard',median?false:standard??!(weighted&&!binary),locked,(standard: boolean)=>change({standard}))}
      {check('Include diagonal of weights matrix','diagonal',median?false:diagonal??kernel,locked,(diagonal: boolean)=>change({diagonal}))}
      {check('Median spatial lag','median',median,kernel,(median: boolean)=>change({...reset,median}))}
      {weighted && !kernel && check('Use binary weights','binary',binary,median,(binary: boolean)=>change({...reset,binary}))}
      {entry&&x&&<SpatialLagFormula {...{field,settings,entry}}/>}
      {entry&&<small className="tool-wide">{t(kernel?'Kernel values include the diagonal.':
        median?'Median excludes the focal value.':weighted&&!binary?'Stored weights apply. The focal value, if included, is added after standardization.':
        'Each neighbor counts once.')} {t('Isolates are blank. Missing neighboring values are omitted.')}</small>}
  </>;
}
