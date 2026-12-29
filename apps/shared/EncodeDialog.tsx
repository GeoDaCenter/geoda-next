import {errorMessage} from './errorMessage.ts';
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {labels} from './encoding113.cjs';
import {multibyte} from './multibyte.cjs';
import {sources,encodings,reviewText,textEdit} from './recode.cjs';
import {usePlotText} from './locale.tsx';

type EncodeDialogStats = {
  epoch: number | string;
};

type EncodeDialogPage = {
  columns: string[];
  variables: {format: {kind: string}}[];
  sourceColumns: number;
};

type EncodeDialogClient = {
  textColumn: (request: {
    epoch: string | number;
    field: string;
  }) => Promise<Parameters<typeof reviewText>[0]>;
  apply: import('./tableTypes.ts').ApplyTableEdit;
};

type EncodeDialogData = {
  epoch: number | string;
  field: string;
  column: Parameters<typeof reviewText>[0];
};


export function EncodeDialog({index,stats,page,client,close}: {
  index: number;
  stats: EncodeDialogStats;
  page: EncodeDialogPage;
  client: EncodeDialogClient;
  close: () => void;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const fields=page.columns.slice(0,page.sourceColumns).filter((_: unknown,i: number)=>page.variables[i].format.kind==='text');
  const [field,choose]=useState(fields.includes(page.columns[index])?page.columns[index]:fields[0]);
  const [from,source]=useState('windows-1252'),[encoding,target]=useState('utf-8');
  const [data,load]=useState<EncodeDialogData | null>(null),[error,fail]=useState(''),[busy,save]=useState(false);
  const epoch=stats.epoch;
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    if(!field)return;
    let live=true;
    load(null);fail('');
    client.textColumn({epoch,field}).then((column)=>{if(live)load({epoch,field,column})})
      .catch((e: Error)=>{if(live)fail(e.message)});
    return ()=>{live=false};
  },[field,epoch,client]);
  const preview=useMemo(()=>data&&data.epoch===epoch&&data.field===field&&from!==encoding
    ? reviewText(data.column,from,encoding):null,[data,field,epoch,from,encoding]);
  const result=preview?.summary;
  const ready=result&&!result.invalid&&result.changed>0;
  async function apply(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||!ready)return;
    save(true);
    try{
      await client.apply({epoch,variable:textEdit(preview,field,field)});
      close();
    }catch(e){fail(errorMessage(e));save(false)}
  }
  function codec(id: string,label: string,items: string[],value: string,update: (name: string) => void){
    return <label>{t(label)}
      <select id={'encode-'+id} value={value} onChange={e=>{fail('');update(e.target.value)}}>
        {items.map((k)=><option value={k} key={k}>{t(labels[k as keyof typeof labels])}</option>)}
      </select>
    </label>;
  }
  return <dialog data-encode="" className="grid-columns" id="variable-dialog" ref={dialog} aria-labelledby="encode-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="grid-column-title"><h1 id="encode-title">{t('Encode')}</h1><span>{t('Table')}</span></div>
    <form onSubmit={apply}>
      <fieldset disabled={busy}>
        {!fields.length?<p>{t('Choose a text column.')}</p>:<>
          <label className="full">{t('Variable')}
            <select id="encode-field" value={field} onChange={e=>choose(e.target.value)}>
              {fields.map((f: string)=><option key={f}>{f}</option>)}
            </select>
          </label>
          {codec('from','Currently decoded as',sources,from,source)}
          {codec('to','Read bytes as',encodings,encoding,target)}
          <p>{t('Only this column changes. Use Undo to restore it. The source file stays unchanged.')}</p>
          {multibyte.includes(from)&&<small className="full">{t('Only text with a unique original byte sequence can be repaired. For ambiguous characters, import the source again.')}</small>}
          {from===encoding&&<p role="alert">{t('Choose two different encodings.')}</p>}
          {result&&<div className="full variable-preview" data-text-changes={result.changed} data-invalid={result.invalid}>
            <strong>{t('Preview')} · {result.changed} / {result.rows} {t('changed')} · {result.missing} {t('missing')}</strong>
            {!!result.examples.length&&<div className="conversion-list">
              <span>{t('Key')}</span><span>{t('Current value')}</span><span>{t('New value')}</span>
              {result.examples.map(([key,before,after])=><React.Fragment key={key}>
                <span title={key}>{key}</span><span title={before}>{before}</span>
                <span data-failed={after===null} title={after??''}>{after??t('Invalid')}</span>
              </React.Fragment>)}
            </div>}
            {!!result.invalid&&<p role="alert">{result.invalid} · {t('Cannot recover the original bytes. Choose another encoding or import the source again.')}</p>}
          </div>}
        </>}
        {!!error&&<p role="alert">{t(error)}</p>}
      </fieldset>
      <div className="grid-column-actions">
        <button type="button" disabled={busy} onClick={close}>{t('Cancel')}</button>
        <button id="variable-apply" type="submit" disabled={!ready||busy}>{t('Apply')}</button>
      </div>
    </form>
  </dialog>;
}
