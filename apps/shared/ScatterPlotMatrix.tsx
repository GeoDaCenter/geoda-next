import type {PlotExport} from './CanvasImage.tsx';
import type {ConnectivitySaveState} from './ConnectivitySave.tsx';
import {runModel, type MatrixFit, type MatrixSmooth} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {StudySelection} from './ConnectivitySave.tsx';
import {periodLabel,expandedColumns} from './periods.ts';
import {usePlotText} from './locale.tsx';
import {useDark} from './Appearance.tsx';
import {bitmap} from './map-image.ts';
import {PrecisionDialog,LowessDialog,usePlotPng,plotImage} from './PlotSettings.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {autoRestore} from './view-state.ts';
import { Plot, style } from './Explore.tsx';
import { defaults, matrixColors, matrixIntervals, maxVariables, coefficient, drawMatrix, selectedColor, otherColor, curveColor } from './matrix-layout.ts';

type MatrixDisplay = LegacyRecord & {
  shape: string;
  standard: boolean;
  line?: string;
  point?: string;
};

type ScatterPlotMatrixView = LegacyRecord & {
  fields: string[];
  options: LegacyRecord & {intervals: number; details: boolean};
};

const matrixStyle=`
.mx19{position:relative}
.mx19 .xp-row{gap:7px 11px}
.mx19 .xp-row button{max-width:none}
.mx19 .mx-board{display:flex;flex-direction:column;overflow:auto;min-height:0;flex:1}
.mx19 .mx-board .xp-area{min-height:var(--mx-h);min-width:var(--mx-w)}
.mx19 .mx-board .xp-caption{flex-shrink:0}
.mx19 .mx-dlg{position:absolute;top:50px;right:12px;z-index:5;width:340px;max-width:96%;
 max-height:calc(100% - 60px);overflow:auto;border:1px solid #b3c7d7;background:white;box-shadow:0 7px 25px #12284129;
 border-radius:10px;padding:12px;display:grid;gap:10px;font-size:12px}
.mx19 .mx-dlg button{max-width:none}
.mx19 .mx-dlg strong{font-size:14px}
.mx19 .mx-dual{display:grid;grid-template-columns:minmax(0,1fr) 32px minmax(0,1fr);gap:8px;align-items:center}
.mx19 .mx-dual>div{display:grid;gap:6px}
.mx19 .mx-dual label{display:grid;gap:5px}
.mx19 .mx-dual select{max-width:none;padding:0;overflow:auto;width:100%}
.mx19 .mx-dual select option{padding:3px 7px}
.mx19 .mx-dlg p{margin:0;line-height:1.55;color:#49637a}
.mx19 .mx-dlg footer{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end}
.mx19 .mx-dlg footer button:last-child{background:#05756e;border:1px solid #05756e;color:white}
.mx19 button:disabled{opacity:.5;cursor:default}
.mx19 .mx-dlg fieldset{margin:0;display:flex;flex-wrap:wrap;gap:5px 9px;border:1px solid #c7d9e6;border-radius:7px}
.mx19 .mx-dlg legend{color:#4c6981;font-weight:600}
.mx19 .mx-dlg details,.mx19 .mx-dlg details label{width:100%}
.mx19 .mx-dlg details label{justify-content:space-between;margin-top:5px}
.mx19 .mx-dlg input[type=number]{width:68px}
.mx19 .mx-dlg input[type=color]{width:33px;height:20px;border:0;background:none;padding:0}
.mx19 .mx-dlg summary{cursor:pointer;color:#155c86}
.mx19 .mx-foot{display:flex;flex-wrap:wrap;align-items:center;gap:7px 14px;padding:7px 14px;font-size:12px;
 border-top:1px solid #d6e3ec;background:#f6fafc}
.mx19 .mx-foot button{margin-left:auto}
.mx19 .mx-foot b{font-weight:600}
.mx19 .mx-foot output{color:#525c66}
.mx19 .mx-modes,.mx19 .mx-compare{display:flex;gap:8px;align-items:center;padding:4px 12px;
 border-top:1px solid #d6e3ec;color:#304e67;font-size:12px}
.mx19 .mx-modes span{margin-left:auto}
.mx19 .mx-compare{align-items:stretch;overflow:auto;max-height:195px;flex-shrink:0}
.mx19 .mx-grid{overflow:auto;flex:1;min-width:170px}
.mx19 .mx-grid th{font-weight:600;z-index:1}
.mx19 .mx-grid th[scope=row]{position:sticky;left:0;top:auto;z-index:0}
.mx19 .mx-grid td,.mx19 .mx-grid th{padding:3px 5px;white-space:nowrap}
.mx19 .mx-grid td button{width:100%;border:none;text-align:right;background:#edf4f9}
.mx19 .mx-compare button,.mx19 .mx-modes button{font-size:12px;padding:3px 7px;max-width:none}
.mx19 .mx-grid button[aria-pressed=true],.mx19 .mx-modes button[aria-pressed=true]{background:#006e68;color:white}
.mx19 .mx-detail{min-width:295px;max-width:48%;padding:7px 12px;border-radius:8px;background:#f1f7fa;overflow:auto;line-height:1.65;font-variant-numeric:tabular-nums}
.mx19 .mx-detail input{width:78px;padding:3px;border-radius:4px;border:1px solid #b8cbd9}
.mx19 .mx-detail button{margin-left:8px}
.mx19 .mx-stats{max-height:150px;overflow:auto;border-top:1px solid #d6e3ec}
.mx19 table{width:100%;text-align:right;border-spacing:0;font:12px system-ui}
.mx19 th,.mx19 td{padding:4px 10px;text-align:right;border-bottom:1px solid #e2ecf3}
.mx19 th{position:sticky;top:0;background:#f1f7fb}
.mx19 [role=alert]{padding:7px 14px;background:#fff4e9;color:#873514}
`;

function Variables({time,fields,include,update,limit,close,apply}: {
  time: LegacyRecord;
  fields: string[];
  include: string[];
  update: (value: string[]) => void;
  limit: number;
  close: () => void;
  apply: () => void;
}) {
  const t=usePlotText();
  const [help,toggle]=useState(false);
  const [left,choose]=useState(''),[right,mark]=useState('');
  const available=fields.filter(f=>!include.includes(f));
  const index=include.indexOf(right);
  function move(by: number){
    if(index<0||index+by<0||index+by>=include.length)return;
    const next=include.slice();
    next.splice(index,1);
    next.splice(index+by,0,right);
    update(next);
  }
  const add=(field: string)=>{
    if(!available.includes(field)||include.length>=limit)return;
    const i=available.indexOf(field);
    update([...include,field]);
    mark(field);
    choose(available[i+1]||available[i-1]||'');
  };
  const remove=(field: string)=>{
    if(!include.includes(field))return;
    const i=include.indexOf(field);
    update(include.filter(f=>f!==field));
    mark(include[i+1]||include[i-1]||'');
    choose(field);
  };
  return <aside className="mx-dlg" role="dialog" aria-label={t("Scatter Plot Matrix Variables Add/Remove")}>
    <strong>{t('Scatter Plot Matrix Variables Add/Remove')}</strong>
    <div className="mx-dual">
      <label>{t('Variables')}
        <select aria-label={t("Variables")} data-matrix-control="Variables" size={9} value={left} autoFocus onChange={e=>choose(e.target.value)}
          onDoubleClick={e=>add(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter')add(left);}}>
          {available.map(k=><option key={k} value={k}>{periodLabel(time,k)}</option>)}
        </select>
      </label>
      <div>
        <button aria-label={t("Add variable")} data-matrix-control="Add variable" disabled={!left||include.length>=limit} onClick={()=>add(left)}>&gt;</button>
        <button aria-label={t("Remove variable")} data-matrix-control="Remove variable" disabled={!right} onClick={()=>remove(right)}>&lt;</button>
      </div>
      <label>{t('Include')} · {include.length}
        <select aria-label={t("Include")} data-matrix-control="Include" size={9} value={right} onChange={e=>mark(e.target.value)}
          onDoubleClick={e=>remove(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Delete')remove(right);}}>
          {include.map(k=><option key={k} value={k}>{periodLabel(time,k)}</option>)}
        </select>
      </label>
    </div>
    {include.length>=limit&&<p>{t('Variable limit')} · {limit}</p>}
    {help&&<p>{t('Double-click to add or remove. Columns are X, rows are Y. Use Up and Down to reorder.')}</p>}
    <footer>
      <button data-step="-1" disabled={index<1} onClick={()=>move(-1)}>{t('Up')}</button>
      <button data-step="1" disabled={index<0||index===include.length-1} onClick={()=>move(1)}>{t('Down')}</button>
      <button onClick={()=>{update([]);choose('');mark('');}} disabled={!include.length}>{t('Remove All')}</button>
      <button aria-expanded={help} onClick={()=>toggle(!help)}>{t('Help')}</button>
      <button data-matrix-cancel="" onClick={close}>{t('Cancel')}</button>
      <button data-matrix-done="" onClick={apply}>{t('Done')}</button>
    </footer>
  </aside>;
}

const labels={multicolor:'Color by bin',linear:'Show Linear Smoother',lowess:'Show LOWESS Smoother',regimes:'Regimes Regression',slopes:'Display Slope Values'};
function matrixPages({v,set,save,rows,open,t,format,chooseFormat}: { v: MatrixDisplay; set: (action: string, value: unknown) => void; save: () => void; rows: number; open: (name: string) => void; t: (label: string) => string; format: string; chooseFormat: (name: string) => void }) {
  const toggle=(id: string)=><label key={id}>
    <input type="checkbox" data-matrix-option={id} checked={v[id] as boolean} onChange={e=>set(id,e.target.checked)}/>{t(labels[id as keyof typeof labels])}
  </label>;
  const number=(id: string,label: string,min: number,max: number,step=1)=><label>{t(label)}
    <input aria-label={t(label)} value={v[id] as number} type="number" min={min} max={max} step={step}
      onChange={e=>{if(e.target.value && e.target.validity.valid)set(id,+e.target.value);}}/>
  </label>;
  return {
    'Selection Shape':<>
      {['rectangle','circle','line'].map(shape=><button key={shape} aria-pressed={v.shape===shape}
        onClick={()=>set('shape',shape)}>{t(shape[0].toUpperCase()+shape.slice(1))}</button>)}
    </>,
    Data:<>
      {[false,true].map(z=><button key={String(z)} data-standardize={z} aria-pressed={v.standard===z} onClick={()=>set('standard',z)}>
        {t(z?'View Standardized Data':'View Original Data')}
      </button>)}
    </>,
    Smoother:<>
      {toggle('linear')}{toggle('lowess')}
      <button data-edit-lowess="" onClick={()=>open('lowess')}>{t('Edit LOWESS Parameters')}…</button>
    </>,
    View:<>
      {number('intervals','Choose Intervals',1,Math.min(rows,200))}
      {toggle('multicolor')}
      <button data-precision="axes" onClick={()=>open('precision')}>{t('Set Display Precision on Axes')}…</button>
      {toggle('regimes')}{toggle('slopes')}
    </>,
    Color:<>
      <label>{t('Regression Line Color')}<input type="color" data-matrix-color="line" value={v.line} onChange={e=>set('line',e.target.value)}/></label>
      <label>{t('Point Color')}<input type="color" data-matrix-color="point" value={v.point} onChange={e=>set('point',e.target.value)}/></label>
      <button data-reset-colors="" onClick={()=>set('resetColors',true)}>{t('Reset')}</button>
    </>,
    'Save & Export':<>
      <button data-matrix-selection="" onClick={()=>open('selection')}>{t('Save Selection')}…</button>
      <label>{t('Format')}<select data-matrix-format="" value={format} onChange={e=>chooseFormat(e.target.value)}>
        <option value="png">PNG</option><option value="bmp">BMP</option>
      </select></label>
      <button data-save-matrix="" onClick={save}>{t('Save Image As')}…</button>
    </>
  };
}

function PairDetails({results,data,regimes,set,onSelect}: {
  results: MatrixFit & {axisLabels: string[]};
  data: StudyData;
  regimes: boolean;
  set: (action: string, value: unknown) => void;
  onSelect: SelectSlots;
}) {
  const t=usePlotText();
  const [pair,inspect]=useState([1,0]);
  const [row,col]=pair;
  const {names,axisLabels,cells,standard}=results;
  const {fit,error}=cells.find(c=>c.row===row&&c.col===col)||{};
  const back=cells.find(c=>c.row===col&&c.col===row)?.fit;
  const x=names[col],y=names[row];
  const [lo,lower]=useState(''),[hi,upper]=useState('');
  const slots=useMemo(()=>{
    if(!lo.trim()||!hi.trim()||!Number.isFinite(+lo)||!Number.isFinite(+hi)||+lo>+hi)return null;
    const a=data.columns[x],b=data.columns[y],ids=[];
    for(let i=0;i<a.length;i++)
      if(Number.isFinite(a[i])&&Number.isFinite(b[i])&&a[i]>=+lo&&a[i]<=+hi)ids.push(i);
    return ids;
  },[lo,hi,x,y,data.columns]);
  const choose=(r: number,c: number)=>{
    if(c!==col){lower('');upper('');}
    inspect([r,c]);
  };
  const fmt=(n: number | null | undefined)=>n!=null&&Number.isFinite(n)?Number(n.toPrecision(5)).toString():'—';
  return <div className="mx-compare">
    <div className="mx-grid"><table aria-label={t("Choose matrix pair")} data-matrix-control="Choose matrix pair">
      <thead><tr><th scope="col">Y ↓ / X →</th>{names.map((n: string,i: number)=><th key={n}>{axisLabels[i]}</th>)}</tr></thead>
      <tbody>{names.map((name: string,r: number)=><tr key={name}>
        <th scope="row">{axisLabels[r]}</th>
        {names.map((field: string,c: number)=>{
          const f=cells.find(item=>item.row===r&&item.col===c)?.fit?.full;
          return <td key={field}>{r===c?'·':<button data-cell110={r+'-'+c}
            aria-label={axisLabels[r]+' '+t('on')+' '+axisLabels[c]} aria-pressed={row===r&&col===c}
            title={axisLabels[r]+' '+t('on')+' '+axisLabels[c]+' · p = '+fmt(f?.slope.p)}
            onClick={()=>choose(r,c)}>{coefficient(f)}</button>}</td>;
        })}
      </tr>)}</tbody>
    </table></div>
    <div className="mx-detail" data-pair110={row+'-'+col}>
      <div><b>{axisLabels[row]} {t('on')} {axisLabels[col]}</b> · n = {fit?.n??'—'}
        <button data-swap110 onClick={()=>choose(col,row)}>⇄ {t('Swap axes')}</button></div>
      {error?<span>{error}</span>:<>
        <div>{t(standard?'Correlation':'Slope')} <b data-slope110={fit?.full?.slope.value}>{coefficient(fit?.full)}</b>
          {' · '+t('Reverse')+' '}<b data-back110={back?.full?.slope.value}>{coefficient(back?.full)}</b>
          {' · R² '+fmt(fit?.full?.r2)}</div>
        <div>{t('Brush')} {axisLabels[col]} · {t('Original units, inclusive')}</div>
        <div>
          <input type="number" step="any" aria-label={t("Lower X")} data-matrix-control="Lower X" placeholder="Min" value={lo} onChange={e=>lower(e.target.value)}/>
          {' – '}
          <input type="number" step="any" aria-label={t("Upper X")} data-matrix-control="Upper X" placeholder="Max" value={hi} onChange={e=>upper(e.target.value)}/>
          <button data-brush110 disabled={!slots?.length} onClick={()=>{set('regimes',true);if(slots)onSelect(slots,'replace');}}>
            {t('Select')}{slots?' '+slots.length:''}</button>
        </div>
        {regimes&&<div data-regimes110={fit?.marked}>
          <b style={{color:selectedColor}}>{t('Selected')} ({fit?.marked})</b> · b = {fmt(fit?.selected?.slope.value)}
          {' · p = '}<span data-prob110={fit?.selected?.slope.p}>{fmt(fit?.selected?.slope.p)}</span>
          <br/>Chow F = {fmt(fit?.chow?.f)} · p = <span data-chow110={fit?.chow?.p}>{fmt(fit?.chow?.p)}</span>
        </div>}
      </>}
    </div>
  </div>;
}

function Estimates({results,regimes,data,set,onSelect}: {
  results: MatrixFit & {axisLabels: string[]};
  regimes: boolean;
  data: StudyData;
  set: (action: string, value: unknown) => void;
  onSelect: SelectSlots;
}) {
  const t=usePlotText();
  const [paired,toggle]=useState(true);
  return <>
    <div className="mx-modes">
      <button aria-pressed={paired} onClick={()=>toggle(true)}>{t('Compare pairs')}</button>
      <button aria-pressed={!paired} onClick={()=>toggle(false)}>{t('All estimates')}</button>
      <span>* p &lt; 0.05 · ** p &lt; 0.01</span>
    </div>
    {paired?<PairDetails {...{results,regimes,data,set,onSelect}}/>:<div className="mx-stats">
    <table aria-label={t("Matrix estimates")} data-matrix-control="Matrix estimates">
      <thead><tr>
        <th>Y</th><th>X</th><th>n</th><th>{t(results.standard?'Correlation':'Slope')}</th><th>p</th>
        {regimes&&<><th>{t('Selected n')}</th><th>{t('Selected slope')}</th><th>{t('Other slope')}</th></>}
      </tr></thead>
      <tbody>{results.cells.map(({row,col,fit,error})=><tr key={row+'-'+col} title={error}>
        <td>{results.axisLabels[row]}</td><td>{results.axisLabels[col]}</td>
        <td>{fit?.n??'—'}</td><td>{coefficient(fit?.full)}</td>
        <td>{fit?.full?.slope.p?.toPrecision(4)??'—'}</td>
        {regimes&&<><td>{fit?.marked??'—'}</td><td>{coefficient(fit?.selected)}</td><td>{coefficient(fit?.other)}</td></>}
      </tr>)}</tbody>
    </table>
  </div>}
  </>;
}

export function ScatterPlotMatrix({time,state,epoch,owner,view,record,revision,data,selected=[],onSelect,onPreview,onCancel,onClose,onStatistics,run}: {
  time: LegacyRecord;
  state: LegacyRecord;
  epoch: number|string;
  owner: number;
  view: ScatterPlotMatrixView;
  record: RecordView;
  revision: number|string;
  data: StudyData;
  selected?: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
  run: RunModel;
}) {
  const t=usePlotText(),night=useDark();
  const fields=useMemo(()=>expandedColumns(Object.keys(data.columns),time),[data.columns,time]);
  const limit=maxVariables(data.keys.length,fields.length);
  const restored=view?.fields.length<=limit&&autoRestore(view,data);
  const [committed,commit]=useState(()=>restored?view.fields:[]);
  const [draft,update]=useState(()=>!restored&&view?view.fields.filter((f: string)=>fields.includes(f)).slice(0,limit):[]);
  const [panel,show]=useState(restored?'':'variables');
  const [v,configure]=useState<typeof defaults & {intervals:number;point?:string;line?:string}>(()=>({...defaults,...(restored?view.options:{}),intervals:Math.min(data.keys.length,restored&&view.options.intervals||matrixIntervals(data.keys.length))}));
  const [details,expand]=useState(restored&&!!view.options.details);
  const [fit,showFit]=useState<{key:string; values:MatrixFit}>(),[lines,showLines]=useState<{key:string; values:MatrixSmooth}>(),[error,warn]=useState('');
  const names=panel==='variables'?draft:committed;
  const labelKey=JSON.stringify(names.map((field: string)=>periodLabel(time,field)));
  const axisLabels=useMemo(()=>JSON.parse(labelKey),[labelKey]);
  const ready=names.length>=2;
  const submit=useRef(run),queue=useRef(Promise.resolve()),exportPlot=useRef<PlotExport>(null);
  submit.current=run;
  const group=v.regimes?selected:null;
  const key=JSON.stringify([names,v.standard,v.regimes,v.regimes?revision:null]);
  const smoothKey=JSON.stringify([names,v.span,v.iterations,v.delta]);
  const results=fit?.key===key?fit.values:null;
  const scaleKey=JSON.stringify(results?.standard?results.scales:null);
  const scales=useMemo(()=>JSON.parse(scaleKey),[scaleKey]);
  const colors=matrixColors({...v,night,point:v.point,line:v.line});
  const geometry=useMemo(()=>({kind:'matrix',axisLabels,scales,t,columns:data.columns,names,point:colors.point,shape:v.shape,intervals:v.intervals,multicolor:v.multicolor,contextMenu:true}),
    [axisLabels,names,scales,t,data.columns,colors.point,v.shape,v.intervals,v.multicolor]);
  const curves=lines?.key===smoothKey?lines.values:null;
  useEffect(()=>{
    if(!ready)return;
    let obsolete=false;
    queue.current=queue.current.then(async()=>{
      if(obsolete)return;
      const values=await runModel(submit.current,{model:'matrix',x:names,
        options:{operation:'fit',standard:v.standard,selected:group?Array.from(group):[]}});
      if(!obsolete) {
        showFit({key,values});
        warn('');
      }
    }).catch(e=>{if(!obsolete)warn(e.message);});
    return ()=>{obsolete=true;};
  },[key,ready,group]);
  useEffect(()=>{
    if(!ready||!v.lowess||curves)return;
    let obsolete=false;
    queue.current=queue.current.then(async()=>{
      if(obsolete)return;
      const values=await runModel(submit.current,{model:'matrix',x:names,
        options:{operation:'smooth',span:v.span,iterations:v.iterations,delta:v.delta}});
      if(!obsolete) {
        showLines({key:smoothKey,values});
        warn('');
      }
    }).catch(e=>{if(!obsolete){configure((old)=>({...old,lowess:false}));warn(e.message);}});
    return ()=>{obsolete=true;};
  },[smoothKey,ready,v.lowess,curves]);
  const pairs=useMemo(()=>results?.cells.map(({row,col,fit,error})=>({
      ...(error?{error}:{}),
      row,col,n:fit?.n,value:fit?.full?.slope.value,p:fit?.full?.slope.p,marked:fit?.marked,
      selected:fit?.selected?.slope.value,other:fit?.other?.slope.value,
    })),[results]);
  useEffect(()=>{
    if(!results || !onStatistics)return;
    onStatistics({names,standard:v.standard,regimes:v.regimes,pairs,
      curves:v.lowess?curves?.cells.map(c=>c.points?.length||0):[],span:curves?.span});
  },[results,curves,v.lowess,onStatistics]);

  useEffect(()=>{
    if(!panel&&!ready){record?.(null,null);return}
    if(panel!=='variables'&&results&&(!v.lowess||curves)){
      record?.(committed,{...v,details},{axisLabels,cells:results.cells.length,intervals:v.intervals,outputs:{pairs},
        ...(v.regimes?{revision}:{}),
        fitted:results.cells.filter(c=>c.fit).length,curves:v.lowess?curves!.cells.filter(c=>c.points?.length).length:0});
    }
  },[panel,results,curves,committed,v,details,axisLabels]);
  const set=(id: string,value: unknown)=>configure((prev)=>{
    if(id!=='resetColors')return {...prev,[id]:value};
    const {point,line,...rest}=prev;
    return rest;
  });
  const choose=()=>{ update(names); show('variables'); };
  const close=()=>show('');
  const [format,chooseFormat]=useState('png');
  function bmp(){
    const canvas=exportPlot.current!(undefined,true);
    const {width,height}=canvas;
    if(width*height>25000000)throw Error('Check image size and resolution.');
    return bitmap(canvas.getContext('2d')!.getImageData(0,0,width,height),300);
  }
  usePlotPng(epoch,owner,Boolean(ready&&panel!=='variables'&&results&&(!v.lowess||curves)),()=>exportPlot.current!(),bmp);
  async function save(){
    try {
      if(ready&&exportPlot.current)await plotImage(false,format==='bmp'?bmp():exportPlot.current(),epoch,'Scatter Plot Matrix',format);
    }catch(e){warn(errorMessage(e))}
  }
  const display={...v,night,...colors};
  const count=v.lowess&&curves ? curves.cells.filter(c=>c.points?.length).length : 0;
  const issue=results?.cells.find(c=>c.error) || (v.lowess && curves?.cells.find(c=>c.error));
  const k=names.length;
  const variables=<button data-matrix-variables="" onClick={choose}>{t('Add/Remove Variables')}…</button>;
  return <WindowFrame as="section" pageLabel={t} heading={t('Scatter Plot Matrix')+' · '+k+' '+t('variables')}
    locked={!!panel||!ready} onClose={onClose} count={selected.length}
    shortcuts={<>{variables}
        <button disabled={!ready} data-estimates110 aria-pressed={details} onClick={()=>expand(!details)}>{t('Estimates')}</button>
    </>} actions={variables} pages={matrixPages({v:display,set,save,t,format,chooseFormat,open:show,rows:data.keys.length})}
    className="xp-root mx19" data-explore="matrix" data-matrix-size={k} data-point={colors.point} data-line={colors.line}
    data-standard={v.standard} data-shape={v.shape} data-curves={count} data-slopes={v.slopes} data-linear={v.linear}
    style={{'--mx-w':(110+k*112)+'px','--mx-h':(57+k*75)+'px'}}
    onKeyDown={e=>{if(e.key==='Escape' && panel){e.stopPropagation();close();}}}
    >
    <style>{style+matrixStyle}</style>
    {panel==='selection'&&<StudySelection state={state as ConnectivitySaveState} run={run} close={close}/>}
    {panel==='variables'&&<Variables time={time} fields={fields} include={draft} update={update}
      {...{limit,close}} apply={()=>{commit(draft);close()}}/>}
    {panel==='lowess'&&<LowessDialog settings={v} close={close} apply={patch=>configure((prev)=>({...prev,...patch}))}/>}
    {panel==='precision'&&<PrecisionDialog axes digits={v.axisDigits} fixed={v.axisFixed} max={8}
      close={close} apply={(axisDigits,axisFixed)=>configure((prev)=>({...prev,axisDigits,axisFixed}))}/>}
    {!ready?<div className="xp-empty" style={{paddingRight:panel?'min(365px,50%)':0}} role="status">
      {k===1?<span><b>{axisLabels[0]}</b> · {t('Please add at least one additional variable.')}</span>:
       t(limit<2?'Choose a layer with at least two numeric variables.':'Select at least two variables.')}
    </div>:<>
      {error && <div role="alert">{error}</div>}
      <div className="mx-board">
        <Plot {...{data,selected,onSelect,onPreview,onCancel,exportPlot}} options={geometry}
          probe={Boolean(onStatistics)} overlay={drawMatrix(results,curves,display)}/>
      </div>
      {details && fit && <div hidden={!results}>
        <Estimates key={JSON.stringify(fit.values.names)} {...{results:{...fit.values,axisLabels},regimes:v.regimes,data,set,onSelect}}/>
      </div>}
      <div className="mx-foot">
        <b style={{color:display.line}}>{t(v.standard?'Correlation':'Slope')}</b>
        {v.regimes&&<><b style={{color:selectedColor}}>{t('Selected slope')}</b><b style={{color:night?'#82bfff':otherColor}}>{t('Unselected slope')}</b></>}
        {v.lowess && <b style={{color:night?'#74d9ce':curveColor}}>LOWESS · {v.span}</b>}
        <output>{issue?issue.error:!results||v.lowess&&!curves?t('Fitting…'):k*(k-1)+' '+t('scatter plots')+' · '+k+' '+t('histograms')}</output>
        <button disabled={!selected.length} onClick={()=>onSelect([],'replace')}>{t('Clear')}</button>
      </div>
    </>}
  </WindowFrame>;
}
