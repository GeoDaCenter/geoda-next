import {errorMessage} from './errorMessage.ts';
import type {RunModel} from './types.ts';
import React,{useState} from 'react';
import {CategoryStyle} from './CategoryStyle.tsx';
import {serializeLegacyProject,type Classification as LegacyProjectExportProfileItem,type ProjectTime,type ClassificationExport} from './legacy-project.ts';
import {saveClassic} from './LegacyClassificationExchange.tsx';

type LegacyProjectExportState = {
  theme: {
    profiles: LegacyProjectExportProfileItem[];
    columns: string[];
    method: string;
    field: string;
    time?: ProjectTime | null;
  };
  name: string;
  epoch: number | string;
};

type LegacyProjectExportFilterItem = {
  title: string;
};

type LegacyProjectExportResult = {
  theme: {legend: ClassificationExport['legend']};
  range: number[];
};


export function LegacyProjectExport({state,query,onClose}: { state: LegacyProjectExportState; query: RunModel; onClose: () => void }){
  const {theme,epoch}=state;
  const profiles=theme.profiles||[];
  const [fields,select]=useState(()=>new Map<string,string>(profiles
    .filter((p: LegacyProjectExportProfileItem)=>p.boundary==='mixed'&&theme.method==='custom:'+p.title)
    .map((p: LegacyProjectExportFilterItem)=>[p.title,theme.field])));
  const [layer,rename]=useState(()=>state.name.replace(/\.geojson$/i,''));
  const [message,info]=useState(''),[error,report]=useState(''),[busy,work]=useState(false);
  const entries=profiles.filter((p: LegacyProjectExportProfileItem)=>p.boundary==='mixed'&&fields.get(p.title));
  function reset(){info('');report('');}
  async function save(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||(!entries.length&&!theme.time))return;
    work(true);reset();
    try{
      const base=layer.trim().replace(/\.geojson$/i,'');
      const items: ClassificationExport[]=[];
      for(const definition of entries){
        const field=fields.get(definition.title);
        if(!field)throw Error('Select a variable for '+definition.title);
        const options={method:'custom:'+definition.title,k:definition.colors.length,field,definition};
        const result=await query({model:'category_preview',options}) as LegacyProjectExportResult;
        items.push({options,legend:result.theme.legend,range:result.range});
      }
      const xml=serializeLegacyProject(base,items,theme.time,theme.columns);
      info(await saveClassic(base,xml,epoch));
    }catch(problem){report(errorMessage(problem))}
    finally{work(false)}
  }
  return <div className="category-editor" data-study="categories" data-project118="">
    <CategoryStyle/>
    <form onSubmit={save} style={{margin:'auto',maxWidth:710}}>
      <h2>Export Legacy GeoDa XML</h2>
      <p>Save custom classifications and time groups for one GeoJSON layer. Keep the named data file beside the .gda file.
        Use Save Project (.gda database) for layers, weights, the current period and selections.</p>
      <label>GeoJSON layer name
        <input value={layer} disabled={busy} required id="project118-name" onChange={e=>{rename(e.target.value);reset();}}/>
      </label>
      <h3 style={{marginTop:18}}>Custom Breaks · {entries.length} included</h3>
      <p>Choose a numeric variable for each classification to include. Only GeoDa mixed boundaries are supported.</p>
      {!profiles.length&&<p>To create a classification, go to Map → Custom Breaks → Create New Custom.</p>}
      {profiles.map(({title,colors,boundary}: { title: string; colors: string[]; boundary: string },i: number)=>
        <div key={title} className="cat-actions" style={{borderBottom:'1px solid #e0e9ef',padding:'10px 0'}}>
          <div style={{flex:1,overflowWrap:'anywhere'}}><b>{title}</b>
            <div style={{display:'flex',gap:1,marginTop:4}}>
              {colors.map((color,j)=><i key={j} style={{width:18,height:8,background:color}}/>)}
            </div>
          </div>
          {boundary==='mixed'?<select data-field118={i} aria-label={'Variable for '+title} value={fields.get(title)||''}
            disabled={busy} onChange={e=>{select(new Map(fields).set(title,e.target.value));reset();}}>
            <option value="">Do not include</option>
            {theme.columns.map((k: string)=><option key={k} value={k}>{k}</option>)}
          </select>:<span>Incompatible boundaries · skipped</span>}
        </div>)}
      <div className="cat-actions">
        <button type="button" disabled={busy} onClick={onClose}>Close</button>
        <button className="main-action" type="submit" data-save118 disabled={busy||!layer.trim()||(!entries.length&&!theme.time)}>
          {busy?'Preparing…':'Save .gda…'}</button>
      </div>
      {error&&<p role="alert">{error}</p>}
      {message&&<p role="status">{message}</p>}
    </form>
  </div>;
}
