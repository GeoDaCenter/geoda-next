import React,{useContext,useEffect,useRef,useState} from 'react';
import {expandedColumns,periodLabel} from './time20.mjs';
import {Models} from './Models.jsx';
import {MapHost} from './MapWindow.jsx';
import {usePlotText} from './locale.jsx';
import {classicOptions,classicSpec,defaults,estimators,outputs,saveColumns} from './classicRegression.cjs';
import {saveReport} from './TextReport.jsx';
import {regressionText} from './RegressionReport.jsx';

function SaveResults({fit,columns,submit,cancel,t}){
  const ref=useRef();
  const items=outputs(fit.model);
  const [names,set]=useState(()=>Object.fromEntries(items.map(([k,,name])=>[k,name])));
  const [enabled,enable]=useState(()=>items.map(()=>true));
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
  let fields,message;
  try{fields=saveColumns(fit,Object.fromEntries(items.flatMap(([k],i)=>enabled[i]?[[k,names[k]]]:[])),columns)}
  catch(e){message=t(e.message)}
  return <dialog ref={ref} data-reg-save="" onCancel={cancel}>
    <strong>{t('Save Regression Results')}</strong>
    {items.map(([key,label],i)=><div key={key}>
      <label><input type="checkbox" checked={enabled[i]} onChange={()=>enable(enabled.map((v,j)=>i===j?!v:v))}/>{t(label)}</label>
      <input data-output={key} aria-label={t(label)} disabled={!enabled[i]} value={names[key]} maxLength={128} onChange={e=>set({...names,[key]:e.target.value})}/>
    </div>)}
    {message&&<p role="alert">{message}</p>}
    <footer><button onClick={cancel}>{t('Close')}</button>
      <button data-commit="" disabled={!fields} onClick={()=>submit(fields)}>{t('OK')}</button></footer>
  </dialog>;
}

export function RegressionDialog(props){
  const {view,initialFit,data,run,record,onClose,activeWeights}=props;
  const [advanced,expand]=useState(!!view&&!view.options?.classic);
  const t=usePlotText(),host=useContext(MapHost);
  const [fields,select]=useState(()=>view?.options?.classic?view.fields:[]);
  const [o,set]=useState(()=>view?.options?.classic?view.options:defaults);
  const [y,...x]=fields;
  const fieldLabel=f=>periodLabel(props.time,f);
  const numeric=(props.fieldOrder??Object.keys(data.columns)).filter(f=>Object.hasOwn(data.columns,f));
  const candidates=expandedColumns(numeric,props.time).filter(f=>!fields.includes(f));
  const [left,pick]=useState(''),[right,choose]=useState('');
  const candidate=candidates.includes(left)?left:candidates[0];
  const covariate=x.includes(right)?right:x[0];
  const [latest,store]=useState(null),[save,ask]=useState(false);
  const [busy,working]=useState(false),[error,warn]=useState('');
  const [notice,message]=useState('');
  const valid=classicOptions(fields,o);
  const current=latest&&latest.fields===fields&&latest.options===o;
  const pending=useRef(false);
  const lastWeights=useRef(activeWeights);
  // The manager changes the workspace matrix without replacing this dialog.
  useEffect(()=>{
    if(activeWeights===lastWeights.current)return;
    lastWeights.current=activeWeights;
    if(o.weights===''||o.weights==='active')settings({weights:activeWeights?'active':''});
  },[activeWeights]);
  const graph=o.weights!=='none';
  const available=o.weights!=='active'||data.hasWeights;
  const weights={none:t('None'),queen:t('Queen'),rook:t('Rook'),active:activeWeights||t('Active weights')};
  function clear(){
    warn('');message('');
    if(current)record?.(null,null,null);
  }
  function settings(patch){clear();set({...o,...patch})}
  function move(next){
    clear();select(next);pick('');choose('');
    if(next.length<2)set({...o,weights:'none',estimator:'ols'});
  }
  function reset(){
    move([]);store(null);
    set({...defaults,predictions:o.predictions,coefficientMatrix:o.coefficientMatrix});
  }
  function show(text){
    host?.publish('regressionReport',{renderer:'regressionReport',title:t('Regression Report'),text,keys:data.keys},true);
  }
  async function execute(fit,open=true){
    if(!valid||pending.current)return;
    pending.current=true;working(true);warn('');
    try{
      const result=fit??await run(classicSpec({fields,options:o}));
      if(o.weights==='active'&&lastWeights.current!==activeWeights)throw Error(t('Weights changed. Run again.'));
      // Labels belong to the run. The model, row API and saved recipe keep
      // physical columns even when two inputs come from the same series.
      const inputLabels=fields.map(fieldLabel);
      const coefficientLabels=result.names.map((v,i)=>{
        if(i>0&&i<inputLabels.length)return inputLabels[i];
        if(i===inputLabels.length&&result.model==='lag')return 'W_'+inputLabels[0];
        return v;
      });
      const report='>>'+new Date().toISOString()+'\n'+regressionText(data.name,
        {fields:inputLabels,options:o},{...result,names:coefficientLabels},t);
      const reports=[report,...props.reportLog].slice(0,10);
      props.reportLog.splice(0,props.reportLog.length,...reports);
      const text=reports.join('\n');
      message('');
      store({fields,options:o,result,reports,text});
      const {fitted,residuals,pred_error,solver,...stats}=result;
      record?.(fields,o,{...stats,...(props.time?{inputLabels,coefficientLabels}:{}),outputs:{reports,keys:data.keys,model:result.model,fitted,residuals,pred_error}});
      if(open)show(text);
    }catch(e){warn(e.message)}
    finally{pending.current=false;working(false)}
  }
  useEffect(()=>{
    if(view?.options?.classic&&(initialFit||data.keys.length<=5000))execute(initialFit,false);
  },[]);
  async function saveFile(){
    working(true);message('');warn('');
    try{message(await saveReport(latest.text,props.epoch,'Regression',t))}
    catch(e){warn(t(e.message))}
    finally{working(false)}
  }
  async function saveTable(columns){
    if(!current||busy)return;
    ask(false);working(true);
    try{await run({model:'save_regression',fields:columns,keys:data.keys})}
    catch(e){warn(e.message)}
    finally{working(false)}
  }
  if(advanced)return <Models {...props} view={view?.options?.classic?undefined:view} initialFit={view?.options?.classic?undefined:initialFit}/>;
  const list=(items,value,choose,accept,label,id)=><select id={id} aria-label={t(label)} size="10" value={value??''}
    onChange={e=>choose(e.target.value)} onDoubleClick={e=>{if(e.target.tagName==='OPTION')accept(e.target.value)}}
    onKeyDown={e=>{if(e.key==='Enter'&&value){e.preventDefault();accept(value)}}}>
    {items.map(f=><option key={f} value={f}>{fieldLabel(f)}</option>)}
  </select>;
  const drop=f=>move(fields.filter(v=>v!==f));
  const check=(k,label,disabled=false)=><label><input data-reg-flag={k} type="checkbox" disabled={disabled} checked={o[k]}
    onChange={e=>settings({[k]:e.target.checked})}/>{t(label)}</label>;
  return <main className="reg-classic" aria-busy={busy}>
    <style>{css}</style>
    <header><strong>{t('Regression')}</strong>
      <button data-reg-advanced="" disabled={busy} onClick={()=>{clear();expand(true)}}>{t('Advanced Models…')}</button></header>
    <fieldset disabled={busy}>
      <div className="reg-vars">
        <section><label htmlFor="reg-vars">{t('Variables')}</label>
          {list(candidates,candidate,pick,f=>move([...fields,f]),'Variables','reg-vars')}</section>
        <div className="reg-arrows">
          <button id="reg-y" title={t('Dependent Variable')} disabled={!candidate} onClick={()=>move([candidate,...x])}>›</button>
          <button id="reg-add" title={t('Add covariate')} disabled={!y||!candidate} onClick={()=>move([...fields,candidate])}>›</button>
          <button id="reg-drop" title={t('Remove covariate')} disabled={!covariate} onClick={()=>drop(covariate)}>‹</button>
          <button id="reg-all" title={t('Add all')} disabled={!y||!candidate} onClick={()=>move([...fields,...candidates])}>»</button>
          <button id="reg-none" title={t('Remove all')} disabled={!x.length} onClick={()=>move([y])}>«</button>
        </div>
        <section><label htmlFor="reg-dependent">{t('Dependent Variable')}</label>
          <input id="reg-dependent" readOnly value={y?fieldLabel(y):''}/>
          <label htmlFor="reg-x">{t('Covariates')} ({x.length})</label>
          {list(x,covariate,choose,drop,'Covariates','reg-x')}</section>
      </div>
      {x.length>16&&<p role="alert">{t('Choose up to 16 covariates.')}</p>}
      <div className="reg-weights"><label><input type="checkbox" disabled={!x.length} id="reg-weighted" checked={graph}
        onChange={e=>settings(e.target.checked?{weights:data.hasWeights?'active':''}:{weights:'none',estimator:'ols'})}/>{t('Weights File')}</label>
        {graph&&<select id="reg-weights" value={o.weights} aria-label={t('Weights File')} onChange={e=>settings({weights:e.target.value})}>
          <option value="" disabled>{t('Choose weights…')}</option>
          {['active','queen','rook'].map(key=><option key={key} value={key} disabled={key==='active'&&!data.hasWeights}>{weights[key]}</option>)}
        </select>}
        {graph&&<button id="reg-manager" onClick={()=>run({model:'open_weights'}).catch(e=>warn(e.message))}>{t('Weights Manager')}</button>}
      </div>
      <fieldset><legend>{t('Models')}</legend>
        <div className="reg-models">
          {Object.entries(estimators).map(([k,v])=><label key={k}><input type="radio" name="estimator" value={k}
            disabled={!x.length||(!graph&&k!=='ols')} checked={o.estimator===k} onChange={()=>settings({estimator:k})}/>{t(v)}</label>)}
          {check('predictions','Pred. Val. and Res.')}{check('coefficientMatrix','Coeff. Var. Mat.')}{check('whiteTest','White Test',o.estimator!=='ols')}
        </div>
      </fieldset>
      {notice&&<p role="status">{notice}</p>}
      {error&&<p role="alert">{error}</p>}
      {latest&&<div role="status"><button data-report="" onClick={()=>show(latest.text)}>{t('Regression Report')}</button>
        {t(estimators[latest.result.model])} · {latest.fields[0]} · n = {latest.result.n} · R² = {latest.result.r2.toFixed(6)}
        {latest.reports.length===10&&' · '+t('Latest 10 reports')}</div>}
      <footer>
        <button id="reg-run" disabled={!valid||!available} onClick={()=>execute()}>{t('Run')}</button>
        <button id="reg-table" disabled={!current} onClick={()=>ask(true)}>{t('Save to Table')}</button>
        <button id="reg-file" disabled={!latest} onClick={saveFile}>{t('Save to File')}</button>
        <button id="reg-reset" onClick={reset}>{t('Reset')}</button><button onClick={onClose}>{t('Close')}</button>
      </footer>
    </fieldset>
    {save&&current&&<SaveResults fit={latest.result} columns={Object.keys(data.columns)} submit={saveTable} cancel={()=>ask(false)} t={t}/>}
  </main>;
}

const css=`
.reg-classic{font:13px system-ui;overflow:auto;height:100%;padding:14px;box-sizing:border-box;background:Canvas;color:CanvasText}
.reg-classic header,.reg-classic footer,.reg-classic .reg-weights,.reg-classic [role=status],.reg-classic dialog>div{display:flex;gap:10px;align-items:center;margin:8px 0;flex-wrap:wrap}
.reg-classic header,.reg-classic dialog>div{justify-content:space-between}
.reg-classic header strong{font-size:17px}
.reg-classic fieldset{border:1px solid #8194a86b;border-radius:6px;min-width:0;padding:10px;margin:0}
.reg-classic>fieldset{max-width:740px;margin:auto;border:none;padding:0}
.reg-classic label{display:flex;gap:5px;align-items:center}
.reg-classic :is(input,select,button){font:inherit;min-width:0;accent-color:#07837d}
.reg-classic :is(input[readonly],select,button){border:1px solid #8298ad87;background:Field;color:FieldText;padding:5px 9px;border-radius:5px}
.reg-classic button:disabled{opacity:.45}
.reg-classic button:not(:disabled){cursor:pointer}
.reg-classic button:enabled:hover{border-color:#008578}
.reg-classic #reg-run{background:#00756e;color:white;min-width:80px}
.reg-classic #reg-reset{margin-left:auto}
.reg-classic .reg-vars{display:grid;grid-template-columns:minmax(0,1fr) 40px minmax(0,1fr);gap:10px}
.reg-classic .reg-vars section,.reg-classic .reg-arrows{display:flex;flex-direction:column;gap:5px}
.reg-classic .reg-vars select{flex:1;height:0;min-height:138px;padding:3px}
.reg-classic .reg-vars option{padding:3px 7px}
.reg-classic .reg-arrows{padding-top:21px}
.reg-classic .reg-arrows button{font-size:20px;line-height:20px}
.reg-classic #reg-add{margin-top:26px}
.reg-classic .reg-models{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.reg-classic [role=alert]{color:#d26042}
.reg-classic dialog{border:1px solid #8298ad87;border-radius:8px;min-width:310px;padding:18px}
.reg-classic dialog::backdrop{background:#13233555}
.reg-classic dialog footer{justify-content:flex-end}
`;
