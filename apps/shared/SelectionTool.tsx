import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {usePlotText} from './locale.tsx';
import {variables as sourceFields} from './merge-plan.ts';
import {groupedFields,groupOf} from './periods.ts';
import { selectionEdit, rangeRequest, saveRequest } from './SelectionForm.ts';
import { variableTools, validateVariable } from './variable-format.ts';
import { toolPreview } from './table-preview.ts';

import tableMenu from './tableMenu.json';

type SelectionToolTime = {
  labels: string[];
  index: number;
};

type SelectionToolStats = {
  theme?: {time: SelectionToolTime};
  project: {weightNames: string[]; undoAssignment?: string; activeWeights: string};
  selectedSlots: number[] | Uint32Array;
  epoch: number | string;
  selected: number;
  rows: number;
  rev: number | string;
  time: SelectionToolTime;
  name: string;
};

type SelectionToolClient = {
  queryWeights: import('./tableTypes.ts').TableWeights;
  sql: (request: import('./tableTypes.ts').TableSqlRequest) => Promise<LegacyRecord>;
  selectionFilter: (request: {
    epoch: string | number;
    base: string;
    options: LegacyRecord;
  }) => Promise<Pick<SelectionToolRecent, 'before' | 'total' | 'kept' | 'added' | 'removed'>>;
  apply: import('./tableTypes.ts').ApplyTableEdit;
};

type SelectionToolRecent = SelectionToolItem & {
  text: string;
  before: number;
  total: number;
  kept: number;
  added: number;
  removed: number;
};

type SelectionToolBounds = {
  min: number;
  max: number;
  missing: number;
};

export type SelectionToolPreview = {
  included: number;
};

type SelectionToolTableItem = {
  columns:SelectionToolColumnItem[];
  name: string;
};

type SelectionToolColumnItem = {
  name: string;
  numeric: boolean;
  type:string;
};

type SelectionToolFilterItem = {
  name: string;
};

type SelectionToolItem = {
  column: string;
  low: string;
  high: string;
  operation: string;
};

type SelectionToolViewport = React.RefObject<HTMLElement | null>;

type SelectionToolSignal = {
  id: string;
};

const actions = {
  ...tableMenu,
  subset: 'Save Selected As Layer…',
  columns: 'Columns…',
  format: 'Format Variable…',
  points: 'Points from Table…',
  grid: 'Create Grid…',
};
const modes = {
  new: 'New Selection',
  sub: 'Select From Current Selection',
  append: 'Append To Current Selection',
};
const format = (n: number) => n.toLocaleString('en-US');

function FieldPeriod({variables,time,value,change,target=false}: {
  variables: string[];
  time: SelectionToolTime;
  value: string;
  change: (name: string) => void;
  target?: boolean;
}){
  const t=usePlotText();
  const group=groupOf(time,value);
  const options=groupedFields(variables,time);
  const id=target?'selection-target':'selection-variable';
  return <div className="selection-period">
    <label>{t(target?'Target Variable':'Selection Variable')}
      <select id={id} value={group?group.fields[time.index]:value} onChange={e=>change(e.target.value)}>
        <option value="">{t('Choose a variable')}</option>
        {options.map(([field])=><option key={field} value={field}>{groupOf(time,field)?.name||field}</option>)}
      </select>
    </label>
    <label>{t('Time')}
      <select id={id+'-time'} disabled={!group} value={group?value:''} onChange={e=>change(e.target.value)}>
        {group?group.fields.map((f: string,i: number)=><option key={f} value={f}>{time.labels[i]}</option>):<option value=""/>}
      </select>
    </label>
  </div>;
}

function SelectionDialog({stats, client, close, initial, tableAction}: {
  stats: SelectionToolStats;
  client: SelectionToolClient;
  close: () => void;
  initial: string;
  tableAction: (name: string) => void;
}) {
  const t=usePlotText();
  const [recent,remember]=useState<SelectionToolRecent[]>([]);
  const { epoch, selected, rows, rev, selectedSlots } = stats;
  const [weights,setWeights]=useState('');
  const [variables, setVariables] = useState<string[]>([]);
  const [column, setColumn] = useState('');
  const [bounds, setBounds] = useState<SelectionToolBounds | null>(null);
  const [low, setLow] = useState('0');
  const [high, setHigh] = useState('1');
  const [mode, setMode] = useState('new');
  const time=stats.time??stats.theme?.time;
  const [fields,setFields]=useState<string[]>([]);
  const [adding,setAdding]=useState(initial==='indicator');
  const [field, setField] = useState(initial==='indicator'?'SELECTED':'SELECT');
  const [kind,setKind]=useState('integer');
  const [digits,setDigits]=useState('');
  const [before,setBefore]=useState('');
  const [target,setTarget] = useState('');
  const [writeYes,setWriteYes] = useState(true);
  const [writeNo,setWriteNo] = useState(true);
  const [confirmed,setConfirmed] = useState(false);
  const undo = stats.project?.undoAssignment;
  const active=stats.project?.activeWeights;
  const [withNeighbors,setWithNeighbors]=useState(false);
  const [preview,setPreview]=useState<SelectionToolPreview | null>(null);
  const neighborWeights=withNeighbors && active && selected ? active : undefined;
  const included=neighborWeights ? preview?.included : selected;
  const affected = included==null ? 0 : (writeYes?included:0)+(writeNo?rows-included:0);
  const [name, setName] = useState(stats.name + ' selected');
  const [yes, setYes] = useState('1');
  const [no, setNo] = useState('0');
  const [panel, setPanel] = useState(['indicator','subset'].includes(initial) ? initial : 'tool');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const alive = useRef(false);
  const latest = useRef(stats);
  const immediate = useRef(initial === 'invert' || initial === 'clear' ? initial : null);
  const dialog = useRef<HTMLElement>(null);
  const ready = loaded && !busy && selectedSlots?.length === selected;
  useLayoutEffect(() => { latest.current = stats; }, [stats]);
  const request = (payload: LegacyRecord) => client.sql({epoch, op:'tools', request:payload});
  async function run(task: () => void) {
    setError('');
    setBusy(true);
    try {
      await task();
    } catch (e) {
      if (alive.current) setError(errorMessage(e) || String(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function choose(value: string) {
    setColumn(value);
    setBounds(null);
    if (!value) return;
    const next = await request({op:'bounds', column:value}) as SelectionToolBounds;
    if (!alive.current) return;
    setBounds(next);
  }
  async function load() {
    const {tables} = await request({op:'catalog'}) as {tables:SelectionToolTableItem[]};
    if (!alive.current) return;
    const source=tables.find(t=>t.name==='geoda');
    if(!source)throw Error('Missing project table.');
    const columns=sourceFields(source);
    setFields(columns.map((c: SelectionToolColumnItem)=>c.name));
    setVariables(columns.filter((c: SelectionToolColumnItem)=>c.numeric).map((c: SelectionToolFilterItem)=>c.name));
    setLoaded(true);
  }
  useLayoutEffect(() => {
    alive.current = true;
    run(load);
    return () => {
      alive.current = false;
      Promise.resolve(client.sql({epoch,op:'close'})).catch(()=>{});
    };
  }, []);
  useLayoutEffect(() => {
    dialog.current!.querySelector<HTMLElement>('input:checked, input[type=text], select')?.focus();
  }, [panel, loaded]);

  function valid() {
    if (!alive.current || latest.current.rev !== rev)
      throw Error('Selection changed during the query. Try again.');
  }
  function select(operation: string, dismiss = false) {
    if (!ready) return;
    run(async () => {
      const options: {mode:string; field?:string; weights?:string}={mode:operation};
      if(modes[operation as keyof typeof modes]){
        const {min,max}=rangeRequest(column,low,high);
        Object.assign(options,{field:column,min,max});
      }else if(operation==='missing') options.field=column;
      else if(operation==='neighbors') options.weights=weights||stats.project.activeWeights;
      valid();
      const summary=await client.selectionFilter({epoch,base:String(rev),options});
      if(!dismiss&&alive.current) {
        const text=operation==='missing'?column+' · '+t('Undefined'):
          operation==='neighbors'?t('Add Neighbors to Selection'):t(actions[operation as keyof typeof actions])||
          (low===high?column+' = '+low:low+' ≤ '+column+' ≤ '+high);
        // Retain only criteria and counts, never a second selection vector.
        remember(history=>[{operation,column,low,high,text,...summary},...history.slice(0,4)]);
      }
      if (dismiss && alive.current) close();
    });
  }
  function restore(item: SelectionToolItem) {
    run(async()=>{
      await choose(item.column);
      if(!alive.current)return;
      setLow(item.low);
      setHigh(item.high);
      setMode(item.operation);
    });
  }
  useLayoutEffect(() => {
    if (ready && immediate.current) {
      const op = immediate.current;
      immediate.current = null;
      select(op,true);
    }
  }, [ready]);
  useLayoutEffect(()=>{
    setConfirmed(false);
    setError('');
  },[target,rev,yes,no,writeYes,writeNo,panel,neighborWeights]);
  useLayoutEffect(()=>setWithNeighbors(false),[active,panel]);
  useLayoutEffect(()=>{
    setPreview(null);
    if(!neighborWeights||panel!=='indicator')return;
    let current=true;
    client.queryWeights({epoch,options:{action:'selectionCount',name:neighborWeights,base:String(rev)}})
      .then(result=>{if(current)setPreview(result)})
      .catch((e: Error)=>{if(current)setError(e.message)});
    return ()=>{current=false};
  },[epoch,rev,neighborWeights,panel]);
  function save() {
    if (!ready) return;
    run(async () => {
      if(panel!=='subset'){
        if(included==null)return;
        if(!adding&&(!confirmed||!affected||!target))throw Error('Review the target and confirm the update.');
        if(adding){
          const error=validateVariable(field,fields);
          if(error)throw Error(error);
        }
        const variable=selectionEdit({revision:String(rev),neighborWeights,field:adding?field:target,
          selected:writeYes?yes:undefined,unselected:writeNo?no:undefined,
          ...adding?{kind,before,digits:kind==='number'&&digits!==''?Number(digits):undefined}:{confirm:target}});
        valid();
        await client.apply({epoch,variable});
        return;
      }
      const params = saveRequest(panel,Array.from(selectedSlots),name);
      const result = await request(params);
      valid();
      await client.apply({epoch,...toolPreview(result,rows).apply});
    });
  }
  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (panel === 'tool'&&column) select(mode);
    else if(panel==='tool')return;
    else save();
  }
  return (
    <aside ref={dialog} role="dialog" aria-labelledby="selection-title"
      className="selection-dialog" id="selection-tool" data-ready={!!ready}
      onKeyDown={e=>{if (e.key === 'Escape' && !busy) close();}}>
      <div className="selection-title">
        <h1 id="selection-title">{t('Selection Tool')}</h1>
        <span role="status">{busy ? t('Working…') : format(selected)+' '+t('of')+' '+format(rows)+' '+t('selected')}</span>
        <button id="selection-close" disabled={busy} onClick={close}>{t('Close')}</button>
      </div>
      <div className="selection-tabs">
        {['tool','indicator','subset'].map(key=>(
          <button key={key} id={'selection-tab-'+key} aria-pressed={panel===key} disabled={busy}
            onClick={()=>{setError('');setPanel(key);if(key==='indicator'&&!target)setAdding(true);}}>
            {t(key==='tool'?'Selection':actions[key as keyof typeof actions])}
          </button>
        ))}
      </div>
      <form onSubmit={submit} onKeyDown={e=>{
        if(e.key==='Enter'&&(e.target as HTMLElement).matches('input[type=text]')&&!['selection-min','selection-max'].includes((e.target as HTMLElement).id)){
          e.preventDefault();
          dialog.current!.querySelector<HTMLElement>(panel==='subset'?'#selection-save':'#selection-apply')?.click();
        }
      }}>
        {error && <div role="alert">{t(error)}</div>}
        {!busy && !loaded && <button type="button" onClick={()=>run(load)}>{t('Retry')}</button>}
        <fieldset disabled={!ready}>
          {panel === 'tool' && (
            <>
              <div className="selection-modes">
                {Object.entries(modes).map(([id,label])=>(
                  <label key={id}>
                    <input type="radio" name="selection-mode" id={'selection-'+id}
                      value={id} checked={mode===id} onChange={()=>setMode(id)} />
                    {t(label)}
                  </label>
                ))}
              </div>
              <FieldPeriod {...{variables,time,value:column,change:v=>run(()=>choose(v))}}/>
              <div className="selection-bounds">
                <input id="selection-min" aria-label={t('Minimum')} type="text" value={low}
                  onChange={e=>setLow(e.target.value)} />
                ≤ <b title={column}>{column || t('Choose a variable')}</b> ≤
                <input id="selection-max" aria-label={t('Maximum')} type="text" value={high}
                  onChange={e=>setHigh(e.target.value)} />
              </div>
              <div className="selection-buttons">
                {bounds?.min!=null&&<small style={{gridColumn:'1 / -1'}}>{t('Range')} · {bounds.min} – {bounds.max}</small>}
                <button id="selection-range" type="submit" className="primary"
                  disabled={!column || !low.trim() || !high.trim()}>{t('Select All In Range')}</button>
                <button id="selection-missing" type="button" disabled={!column} onClick={()=>select('missing')}>
                  {t('Select All Undefined')}{bounds ? ' ('+format(bounds.missing)+')' : ''}
                </button>
                <button id="selection-invert" type="button" onClick={()=>select('invert')}>{t('Invert Selection')}</button>
                <button id="selection-clear" type="button" onClick={()=>select('clear')}>{t('Clear Selection')}</button>
              </div>
              <div className="selection-buttons">
                <label>{t('Weights')}
                  <select id="selection-weights" disabled={!stats.project?.activeWeights}
                    value={weights||stats.project?.activeWeights||''} onChange={e=>setWeights(e.target.value)}>
                    {!stats.project?.activeWeights&&<option value="">{t('No active weights')}</option>}
                    {stats.project?.weightNames?.map((name: string)=><option key={name}>{name}</option>)}
                  </select>
                </label>
                <button id="selection-neighbors" type="button" disabled={!selected||!stats.project?.activeWeights}
                  onClick={()=>select('neighbors')}>{t('Add Neighbors to Selection')}</button>
              </div>
              <button id="selection-top" type="button" disabled={!selected}
                onClick={()=>tableAction('top')}>{t(actions.top)}</button>
              {recent.length>0&&<div id="selection-history" style={{display:'grid',gap:5}}>
                <div aria-live="polite" data-last104={JSON.stringify(recent[0])}
                  style={{padding:'7px 9px',background:'color-mix(in srgb, currentColor 6%, transparent)',borderRadius:5,display:'grid',gap:3,
                    overflowWrap:'anywhere',fontVariantNumeric:'tabular-nums'}}>
                  <strong>{t('Last query')} · {recent[0].text}</strong>
                  <span>{format(recent[0].before)} → {format(recent[0].total)} {t('selected')}</span>
                  <small>{format(recent[0].kept)} {t('kept')} · {format(recent[0].added)} {t('added')} · {format(recent[0].removed)} {t('removed')}</small>
                </div>
                {recent.some(item=>modes[item.operation as keyof typeof modes])&&<label>{t('Reuse range')}
                  <select id="selection-reuse" value="" onChange={e=>restore(recent[+e.target.value])}>
                    <option value="" disabled>{t('Choose a recent query…')}</option>
                    {recent.map((item,i)=>modes[item.operation as keyof typeof modes]&&<option key={i} value={i}>
                      {item.text} · {t(modes[item.operation as keyof typeof modes])}
                    </option>)}
                  </select>
                </label>}
              </div>}
            </>
          )}
          {panel!=='subset' ? (
            <>
              <b className="selection-assign">{t('Assign Values to Currently Selected / Unselected')}</b>
              <div className="selection-buttons">
                <button type="button" id="selection-add" aria-pressed={adding}
                  onClick={()=>{setAdding(!adding);setTarget('')}}>{t('Add Variable…')}</button>
                {adding&&<label>{t('Name')}
                  <input type="text" id="selection-field" value={field} onChange={e=>setField(e.target.value)}/>
                </label>}
              </div>
              {adding&&<>
                <div className="selection-buttons">
                  <label>{t('Type')}
                    <select id="selection-kind" value={kind} onChange={e=>setKind(e.target.value)}>
                      <option value="integer">{t('integer')}</option>
                      <option value="number">{t('real')}</option>
                    </select>
                  </label>
                  <label>{t('Displayed decimal places')}
                    <select id="selection-digits" disabled={kind!=='number'} value={kind==='number'?digits:''}
                      onChange={e=>setDigits(e.target.value)}>
                      <option value="">{t('default')}</option>
                      {Array.from({length:16},(_,i)=><option key={i}>{i}</option>)}
                    </select>
                  </label>
                </div>
                <label>{t('Insert before')}
                  <select id="selection-before" value={before||fields[0]||''} onChange={e=>setBefore(e.target.value)}>
                    {fields.map(f=><option key={f}>{f}</option>)}
                  </select>
                </label>
              </>}
              <FieldPeriod {...{variables,time,target:true,value:target,change:v=>{setTarget(v);setAdding(false)}}}/>
              <div className="selection-buttons">
                {['yes','no'].map((id,i)=>{
                  const enabled=i?writeNo:writeYes;
                  const label=t(i?'Unselected':'Selected');
                  return <label key={id}>
                    <input type="checkbox" id={'selection-write-'+id}
                      aria-label={label} checked={enabled}
                      onChange={e=>(i?setWriteNo:setWriteYes)(e.target.checked)}/>
                    {label} =
                    <input type="text" id={'selection-'+id} disabled={!enabled} aria-label={label}
                      value={enabled?(i?no:yes):''} placeholder={t(enabled?'Undefined':'Keep existing values')}
                      onChange={e=>(i?setNo:setYes)(e.target.value)} />
                  </label>;
                })}
              </div>
              {panel==='indicator'&&active&&<>
                <label style={{whiteSpace:'normal',overflowWrap:'anywhere'}}>
                  <input id="selection-include" type="checkbox" checked={!!neighborWeights} disabled={!selected}
                    onChange={e=>setWithNeighbors(e.target.checked)}/>
                  {t('Include neighbors?')} · {active}
                </label>
                {neighborWeights&&<small role="status" id="selection-count" data-included={included}>
                  {t('Included in saved selection')} · {included==null?'…':format(included)}
                </small>}
              </>}
              <small>{t('Leave a value empty for undefined.')} {target && t('Unchecked groups keep their values. The original file stays unchanged.')}</small>
              {!!target && <label style={{whiteSpace:'normal',overflowWrap:'anywhere'}}>
                <input type="checkbox" id="selection-replace" checked={confirmed} disabled={!affected}
                  onChange={e=>setConfirmed(e.target.checked)}/>
                {t('Update')} {format(affected)} {t('records in')} {target}
              </label>}
              <button type="button" id="selection-apply" className="primary" onClick={save}
                disabled={included==null||(adding?!field||!writeYes&&!writeNo:!target||!confirmed||!affected)}>{t('Apply')}</button>
              {undo && <>
                <button type="button" id="selection-restore" onClick={()=>run(()=>
                  client.apply({epoch,variable:{action:'restore',field:undo}}))}>{t('Undo last assignment to')} {undo}</button>
                <small>{t('Available until another variable edit or project reload.')}</small>
              </>}
            </>
          ) : (
            <>
              <label>{t('New layer name')}
                <input type="text" id="selection-layer" value={name} onChange={e=>setName(e.target.value)} />
              </label>
              <small>{t('The new layer keeps the selected records and their attributes. Save the project to keep both layers.')}</small>
              <button type="submit" id="selection-save" className="primary" disabled={!selected}>
                {t('Save Selected As Layer')}
              </button>
              <button type="button" id="selection-export" disabled={!selected}
                onClick={()=>window.dispatchEvent(new CustomEvent('geoda-selection',{detail:'export-selected'}))}>
                {t('Save Selected As File…')}
              </button>
            </>
          )}
        </fieldset>
      </form>
    </aside>
  );
}

// Keep the table mounted: sorting, scroll position and brush feedback survive
// the dialog. The menu is clamped to the visible window on either host.
export function SelectionButton({stats, client, viewport, signal, consume, tableAction}: {
  stats: SelectionToolStats;
  client: SelectionToolClient;
  viewport: SelectionToolViewport;
  signal: SelectionToolSignal | null;
  consume: (value: null) => void;
  tableAction: (name: string, index?: number) => void;
}) {
  const t=usePlotText();
  const [open,setOpen] = useState<string | null>(null);
  const [position,setPosition] = useState<[number, number, number | undefined, string | null] | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  function launch(key: string, index?: number) {
    setPosition(null);
    if (['top','calculate','columns','points','grid','group','merge','encode','recode','separators'].includes(key) || Object.hasOwn(variableTools,key)) {
      setOpen(null);
      tableAction(key, index);
    } else setOpen(key);
  }
  function close() {
    setPosition(null);
    setOpen(null);
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  useEffect(() => {
    if (!signal) return;
    if (Object.hasOwn(actions,signal.id)) launch(signal.id);
    consume(null);
  }, [signal, consume]);
  useEffect(() => {
    const table = viewport.current!;
    const context = (e: MouseEvent) => {
      e.preventDefault();
      if (open) return;
      if((e.target as HTMLElement).closest('tbody th'))return;
      const header=(e.target as HTMLElement).closest<HTMLElement>('th[data-field-index]');
      const cell=(e.target as HTMLElement).closest<HTMLElement>('td[data-cell-index]');
      const index=header?.dataset.fieldIndex??cell?.dataset.cellIndex;
      const column=header||index!=null&&table.querySelector<HTMLElement>('th[data-field-index="'+index+'"]');
      const name=column&&column.querySelector<HTMLElement>('[data-column]')?.dataset.column;
      const source=column&&column.dataset?.source==='true';
      setPosition([e.clientX,e.clientY,source?Number(index):undefined,source?name||null:null]);
    };
    table.addEventListener('contextmenu',context);
    return () => {
      table.removeEventListener('contextmenu',context);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!position) return;
    const el = menu.current!;
    const rect = el.getBoundingClientRect();
    el.style.left = Math.max(4,Math.min(position[0],innerWidth-rect.width-4))+'px';
    el.style.top = Math.max(4,Math.min(position[1],innerHeight-rect.height-4))+'px';
    (el.firstElementChild as HTMLElement).focus();
    const outside = (e: Event) => { if (!el.contains(e.target as Node)) setPosition(null); };
    window.addEventListener('pointerdown',outside,true);
    window.addEventListener('focusin',outside,true);
    return () => {
      window.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('focusin',outside,true);
    };
  }, [position]);
  function navigate(e: React.KeyboardEvent) {
    const el = menu.current!;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') (((e.target as HTMLElement).nextElementSibling || el.firstElementChild) as HTMLElement | null)?.focus();
    else if (e.key === 'ArrowUp') (((e.target as HTMLElement).previousElementSibling || el.lastElementChild) as HTMLElement | null)?.focus();
    else return;
    e.preventDefault();
  }
  return (
    <>
      <button id="selection-toggle" title={t('Selection Tool')} aria-label={t('Selection Tool')}
        aria-haspopup="dialog" aria-expanded={!!open} onClick={()=>launch('tool')} disabled={!!open}
        ref={trigger}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2" y="2" width="13" height="13" strokeDasharray="3 3" />
          <path d="M9 8 18 12 14 13 13 18Z" fill="currentColor" />
        </svg>
        <span>{t('Selection Tool')}</span>
      </button>
      {position && createPortal(
        <div ref={menu} className="selection-menu" role="menu" aria-label={t('Table')} onKeyDown={navigate}>
          {Object.entries(actions).filter(([key])=>position[3]||key!=='rename').map(([key,label])=>(
            <button role="menuitem" id={'selection-menu-'+key} key={key}
              data-group-start={['tool','calculate','recode','encode','subset'].includes(key)||undefined}
              title={key==='rename'?position[3]??undefined:undefined}
              aria-disabled={key==='top' && !stats.selected}
              onClick={()=>launch(key,position[2])}>
              {key==='rename'?t(label)+' "'+position[3]+'"':t(label)}
            </button>
          ))}
        </div>,viewport.current!.parentElement!
      )}
      {open && createPortal(
        <SelectionDialog key={open} {...{stats, client, close, initial:open, tableAction}} />,viewport.current!.parentElement!
      )}
    </>
  );
}
