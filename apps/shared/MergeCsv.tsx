import React,{useLayoutEffect,useRef,useState} from 'react';

const key='geoda-next.merge-csv-preview.v1';
export function showMergeCsv() {
  try { return localStorage.getItem(key)!=='0'; }
  catch { return true; }
}
export function saveMergeCsv(show: boolean) {
  try {
    if(show)localStorage.removeItem(key);
    else localStorage.setItem(key,'0');
  } catch { throw Error('Could not save this preference.'); }
}

const labels={VARCHAR:'String',INTEGER:'Integer',BIGINT:'Integer64',DOUBLE:'Real',DATE:'Date',TIME:'Time',TIMESTAMP:'DateTime'};
type ColumnType=keyof typeof labels;
type Source={header:boolean;delimiter:string};
type Preview={fields:[string,ColumnType][];rows:(string|null)[][]};
type Settings=Source & {types:ColumnType[];x:string;y:string};
type Props={
  file: File;
  t: (key:string)=>string;
  inspect: (options:Source)=>Promise<Preview>;
  accept: (options:Settings)=>Promise<void>;
  cancel: ()=>void;
};

// Read a bounded sample without replacing the last imported table.
// Full-file parsing and validation are handled by the same DuckDB worker.
export function MergeCsv({file,t,inspect,accept,cancel}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [source,setSource]=useState<Source>({header:true,delimiter:/\.tsv$/i.test(file.name)?'\t':','});
  const [preview,setPreview]=useState<Preview>();
  const [types,setTypes]=useState<ColumnType[]>([]);
  const [x,setX]=useState(''),[y,setY]=useState('');
  const [limit,setLimit]=useState('10');
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState('');
  const message=(e:unknown)=>fail(t(e instanceof Error?e.message:String(e)));
  async function read(next:Source){
    setBusy(true);fail('');setPreview(undefined);setSource(next);setX('');setY('');
    try{
      const data=await inspect(next);
      setTypes(data.fields.map(([,kind])=>kind));
      setPreview(data);
    }catch(e){message(e)}
    finally{setBusy(false)}
  }
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    void read(source);
    return ()=>el.close();
  },[]);
  const valid=!!preview&&Number.isInteger(+limit)&&+limit>=1&&+limit<=100&&
    ((!x&&!y)||(!!x&&!!y&&x!==y));
  async function apply(){
    if(!valid||busy)return;
    setBusy(true);fail('');
    try{await accept({...source,types,x,y})}
    catch(e){message(e);setBusy(false)}
  }
  const axis=(name:string,value:string,change:(next:string)=>void)=>
    <label>{t(name)}
      <select value={value} onChange={e=>change(e.target.value)}>
        <option value="">—</option>
        {preview?.fields.map(([field])=><option key={field}>{field}</option>)}
      </select>
    </label>;
  return <dialog id="merge-csv" ref={dialog} aria-labelledby="merge-csv-title"
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();if(!busy)cancel()}}>
    <h2 id="merge-csv-title">{t('GeoDa CSV File Configuration')} · {file.name}</h2>
    <fieldset disabled={busy}>
      <div className="csv-config">
        <label><input id="merge-header" type="checkbox" checked={source.header}
          onChange={e=>read({...source,header:e.target.checked})}/>{t('First record has field names')}</label>
        <label>{t('Delimiter')}
          <select id="merge-delimiter" value={source.delimiter} onChange={e=>read({...source,delimiter:e.target.value})}>
            {Object.entries({',':'Comma','\t':'Tab',';':'Semicolon','|':'Pipe'}).map(([sep,label])=>
              <option key={sep} value={sep}>{t(label)}</option>)}
          </select>
        </label>
        <label>{t('Preview rows')}<input id="merge-preview-rows" type="number" min="1" max="100"
          value={limit} onChange={e=>setLimit(e.target.value)}/></label>
      </div>
      <div className="csv-config">{axis('Longitude/X',x,setX)}{axis('Latitude/Y',y,setY)}
        <small>{t('Optional · WGS 84')}</small>
      </div>
      {busy&&<span role="status">{t('Reading…')}</span>}
      {preview&&<div className="csv-preview">
        <table><thead><tr>{preview.fields.map(([field],i)=><th key={field} title={field}>{field}
          <select aria-label={field} data-merge-type={i} value={types[i]}
            onChange={e=>{const next=types.slice();next[i]=e.target.value as ColumnType;setTypes(next);fail('')}}>
            {Object.entries(labels).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
          </select>
        </th>)}</tr></thead>
        <tbody>{preview.rows.slice(0,Math.max(0,+limit)).map((row,i)=>
          <tr key={i}>{row.map((value,j)=><td key={j} title={value??''}>{value??'—'}</td>)}</tr>)}</tbody></table>
      </div>}
      {error&&<div role="alert">{error}</div>}
      <footer>
        <button type="button" id="merge-csv-cancel" onClick={cancel}>{t('Cancel')}</button>
        <button type="button" id="merge-csv-ok" disabled={!valid} onClick={apply}>{t('OK')}</button>
      </footer>
    </fieldset>
  </dialog>;
}
