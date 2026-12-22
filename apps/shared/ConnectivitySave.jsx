import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';

// Keep the displayed matrix fixed even if another manager changes the default.
export function ConnectivitySave({selection,name,selected,revision,run,close}){
  const t=usePlotText(),dialog=useRef(null);
  const [field,setField]=useState(selection?'SELECTED':'NUM_NBRS');
  const [include,setInclude]=useState(false);
  const [yes,setYes]=useState('1'),[no,setNo]=useState('0');
  const [writeYes,checkYes]=useState(true),[writeNo,checkNo]=useState(true);
  const [preview,show]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const title=t(selection?'Save Selection':'Save Connectivity to Table');
  const base=String(revision);
  useEffect(()=>{
    dialog.current.showModal();
    dialog.current.querySelector('input').select();
  },[]);
  useEffect(()=>{
    show(null);fail('');
    if(!include)return;
    let current=true;
    run({model:'weights22',options:{action:'selectionCount',name:{matrix:name},base}})
      .then(value=>{if(current)show({base,...value})})
      .catch(e=>{if(current)fail(e.message)});
    return ()=>{current=false};
  },[include,name,base,run]);
  async function save(e){
    e.preventDefault();
    if(busy)return;
    wait(true);fail('');
    try{
      const options=selection?{source:'selection',field,revision:base,include,
        ...(writeYes&&{selected:yes}),...(writeNo&&{unselected:no})}:{source:'counts',field};
      await run({model:'save_connectivity',name,options});
      close();
    }catch(e){fail(e.message);wait(false)}
  }
  const ready=field.trim()&&(!selection||((writeYes||writeNo)&&(!include||preview?.base===base)));
  return <dialog data-connectivity-save={selection?'selection':'counts'} ref={dialog} aria-label={title}
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <form onSubmit={save}>
      <strong>{title} · {name}</strong>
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
        <label><input type="checkbox" data-include-neighbors="" disabled={busy} checked={include}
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
