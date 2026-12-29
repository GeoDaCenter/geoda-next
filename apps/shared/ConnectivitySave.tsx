import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';

export type ConnectivitySaveState = {
  selectedSlots: number[];
  activeWeights: string;
  rev: number | string;
};

type ConnectivitySavePreview = {
  base: string;
  included?: number;
};


export function StudySelection({state,run,close}: { state: ConnectivitySaveState; run: RunModel; close: () => void }){
  const name=state.activeWeights;
  return <><style>{`
    dialog[data-study-selection]{color:CanvasText;background:Canvas;max-width:min(400px,90vw);max-height:85vh;
      overflow:auto;border:1px solid #8296a8;border-radius:10px;padding:16px;margin:auto}
    dialog[data-study-selection]::backdrop{background:#13243840}
    dialog[data-study-selection] form,dialog[data-study-selection] fieldset{display:grid;gap:10px;min-width:0}
    dialog[data-study-selection] strong{overflow-wrap:anywhere}
    dialog[data-study-selection] label,dialog[data-study-selection] .wm-row{display:flex;align-items:center;gap:8px}
    dialog[data-study-selection] input:not([type=checkbox]){min-width:0;flex:1;width:115px}
    dialog[data-study-selection] .wm-row{justify-content:flex-end}
    dialog[data-study-selection] .wm-primary{background:#06786e;color:white;padding:5px 14px}`}</style>
    <ConnectivitySave key={name} selection study name={name} selected={state.selectedSlots?.length??0}
      revision={state.rev} run={run} close={close}/>
  </>;
}

// Keep the displayed matrix fixed even if another manager changes the default.
export function ConnectivitySave({selection,study,name,selected,revision,run,close}: {
  selection: boolean;
  study?: boolean;
  name: string;
  selected: number;
  revision: number|string;
  run: RunModel;
  close: () => void;
}){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const [field,setField]=useState(selection?'SELECTED':'NUM_NBRS');
  const [include,setInclude]=useState(false);
  const [yes,setYes]=useState('1'),[no,setNo]=useState('0');
  const [writeYes,checkYes]=useState(true),[writeNo,checkNo]=useState(true);
  const [preview,show]=useState<ConnectivitySavePreview | null>(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const title=t(selection?'Save Selection':'Save Connectivity to Table');
  const base=String(revision);
  useEffect(()=>{
    dialog.current?.showModal();
    dialog.current!.querySelector('input')?.select();
  },[]);
  useEffect(()=>{
    show(null);fail('');
    if(!include)return;
    let current=true;
    run({model:'weights22',options:{action:'selectionCount',name:{matrix:name},base}})
      .then((value: LegacyRecord)=>{if(current)show({base,...value})})
      .catch((e: Error)=>{if(current)fail(e.message)});
    return ()=>{current=false};
  },[include,name,base,run]);
  async function save(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    wait(true);fail('');
    try{
      const options=selection?{source:'selection',field,revision:base,include,
        ...(writeYes&&{selected:yes}),...(writeNo&&{unselected:no})}:{source:'counts',field};
      await run({model:study?'save_study_selection':'save_connectivity',name,options});
      close();
    }catch(e){fail(errorMessage(e));wait(false)}
  }
  const ready=field.trim()&&(!selection||((writeYes||writeNo)&&(!include||preview?.base===base)));
  return <dialog data-study-selection={study?'':undefined} data-connectivity-save={selection?'selection':'counts'} ref={dialog} aria-label={title}
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <form onSubmit={save}>
      <strong>{title}{name?' · '+name:''}</strong>
      <label>{t('Variable Name')}
        <input id="weights22-count-field" value={field} required disabled={busy} onChange={e=>setField(e.target.value)}/>
      </label>
      {selection&&<>
        <fieldset disabled={busy}>
          <legend>{t('Assign Values to Currently Selected / Unselected')}</legend>
          <label><input type="checkbox" checked={writeYes} onChange={e=>checkYes(e.target.checked)}/>{t('Selected')} =
            <input data-count-yes="" type="number" step="any" disabled={!writeYes} value={yes} onChange={e=>setYes(e.target.value)}/></label>
          <label><input type="checkbox" checked={writeNo} onChange={e=>checkNo(e.target.checked)}/>{t('Unselected')} =
            <input data-count-no="" type="number" step="any" disabled={!writeNo} value={no} onChange={e=>setNo(e.target.value)}/></label>
        </fieldset>
        <label><input type="checkbox" data-include-neighbors="" disabled={busy||!name||!!study&&!selected&&!include} checked={include}
          onChange={e=>setInclude(e.target.checked)}/>{t('Include neighbors?')}
          <output data-included={(include?preview?.included:selected)??''}>{include?preview?.included??'…':selected}</output>
        </label>
      </>}
      {error&&<div role="alert">{t(error)}</div>}
      <div className="wm-row">
        <button type="button" disabled={busy} onClick={close}>{t(selection?'Cancel':'Close')}</button>
        <button className="wm-primary" type="submit" id="weights22-save-count" disabled={busy||!ready}>{t(selection?'Apply':'OK')}</button>
      </div>
    </form>
  </dialog>;
}
