import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useRef,useState} from 'react';
import {useMapText} from './locale.tsx';
import {existing} from './category-draft.ts';
import {parseLegacyClassifications,serializeLegacyClassification,maxXmlBytes,type Classification} from './legacy-project.ts';

type LegacyClassificationExchangeState = {
  name: string;
  theme: {profiles: LegacyClassificationExchangeProfileItem[]; columns: string[]};
  epoch: number | string;
};

type LegacyClassificationExchangeDraft = {
  field: string;
  boundary: string;
};

type LegacyClassificationExchangePreview = {
  theme: {legend: {color: string; label: string}[]};
  options: {field: string; definition?: Classification};
  range: number[];
};

type LegacyClassificationExchangeItems = ReturnType<typeof parseLegacyClassifications>[number];

type LegacyClassificationExchangeProfileItem = {
  title: string;
};


export async function saveClassic(layer: string,xml: string,epoch: number|string){
  const bytes=new TextEncoder().encode(xml);
  if(window.study?.saveClassification){
    return window.study.saveClassification({name:layer,extension:'gda',bytes,epoch});
  }else{
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/xml'}));
    const a=document.createElement('a');
    a.href=url;a.download=layer+'.gda';
    try{a.click();return 'Download requested for '+a.download;}
    finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
  }
}

export function LegacyClassificationExchange({state,draft,ready,preview,edit}: {
  state: LegacyClassificationExchangeState;
  draft: LegacyClassificationExchangeDraft;
  ready: boolean;
  preview: LegacyClassificationExchangePreview | null;
  edit: (value: LegacyRecord) => void;
}){
  const t=useMapText();
  const [items,list]=useState<LegacyClassificationExchangeItems[]>([]),[pos,pick]=useState(0);
  const [name,rename]=useState(()=>state.name.replace(/\.geojson$/i,''));
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[message,info]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const chosen=items[pos];
  async function task(job: () => void){
    setBusy(true);fail('');info('');
    try{await job()}catch(e){fail(errorMessage(e))}finally{setBusy(false)}
  }
  function open(file: File){
    if(!file)return;
    list([]);pick(0);
    task(async()=>{
      if(file.size>maxXmlBytes)throw Error('Choose project XML up to 2 MiB.');
      const definitions=parseLegacyClassifications(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      list(definitions);
    });
  }
  function load(){
    const {profiles=[],columns}=state.theme;
    const names=new Set(profiles.map((d: LegacyClassificationExchangeProfileItem)=>d.title.toLowerCase()));
    let title=chosen.title;
    for(let i=2;names.has(title.toLowerCase());i++)title=chosen.title.slice(0,50)+' '+i;
    const matched=columns.includes(chosen.field);
    const field=matched?chosen.field:draft.field;
    edit({...existing({...chosen,title},field),prior:null});
    info((matched?'':'Select the associated variable. ')+'Check the histogram and choose Apply to Map.');
  }
  function save(){
    task(async()=>{
      const layer=name.trim().replace(/\.geojson$/i,'');
      if(!preview?.options.definition)throw Error('Preview a custom classification first.');
      const {field,definition}=preview.options;
      const xml=serializeLegacyClassification(layer,{field,definition},preview.theme.legend,preview.range);
      info(await saveClassic(layer,xml,state.epoch));
    });
  }
  return <details data-classic="" style={{marginTop:12,background:'color-mix(in srgb, currentColor 6%, transparent)',borderRadius:6,padding:'9px 11px'}}>
    <summary style={{cursor:'pointer',color:'inherit',fontWeight:600}}>{t('GeoDa project · import or export breaks (.gda)')}</summary>
    <p>{t('Import user-defined breaks only. The data source in the file is never opened.')}</p>
    <div className="cat-actions">
      <input ref={input} type="file" hidden id="category-xml" accept=".gda" onChange={e=>{if(e.target.files?.[0])open(e.target.files[0]);e.target.value=''}}/>
      <button type="button" disabled={busy} onClick={()=>input.current?.click()}>{t('Open .gda…')}</button>
      {chosen&&<><select aria-label="Project categories" disabled={busy} value={pos} onChange={e=>pick(+e.target.value)}>
        {items.map((entry,i)=><option key={i} value={i}>{entry.name} · {entry.title} · {entry.field||'No field'}</option>)}
      </select>
      <button type="button" id="category-import" disabled={busy} onClick={load}>{t('Preview')}</button></>}
    </div>
    <p>{t('Save one classification for the original GeoDa. Keep the matching GeoJSON beside the project. Use File → Save Project to keep the entire GeoDa Next workspace.')}</p>
    <div className="cat-actions">
      <label style={{flex:1}}>{t('GeoJSON layer name')}<input id="category-layer" value={name} onChange={e=>rename(e.target.value)}/></label>
      <button type="button" disabled={busy||!ready||draft.boundary!=='mixed'} id="category-export" onClick={save}>{t('Save .gda…')}</button>
    </div>
    {draft.boundary!=='mixed'&&<small>{t('Only user-defined breaks with GeoDa boundaries can be exported.')}</small>}
    {message&&<p id="category-xml-result" aria-live="polite">{message}</p>}
    {error&&<p id="category-xml-error" role="alert">{error}</p>}
  </details>;
}
