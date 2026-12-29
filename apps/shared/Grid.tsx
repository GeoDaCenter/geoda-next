import type {Variable17Request} from './Variable17.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { memo, useLayoutEffect, useRef, useState } from 'react';

import {useTableDigits} from './DataPreferences.tsx';
import {usePlotText} from './locale.tsx';
import { groupGrid } from './time20.mjs';
import { gridSort, gridTop, arrangeColumns, moveColumn, resizeColumn, size } from './Grid17.mjs';
import { ColumnDialog, WidthHandle } from './Grid17.tsx';
import { NumberSeparators,readSeparators } from './NumberSeparators.tsx';
import { displayValue, variableTools, typeNames } from './Variable17.mjs';
import {EncodeDialog} from './EncodeDialog.tsx';
import { VariableDialog } from './Variable17.tsx';
import { ShapeDialog } from './Shape17.tsx';
import { SelectionButton } from './SelectionTool.tsx';
import { SqlEditor } from './SqlEditor.tsx';
import { templates } from './SqlRows.mjs';
import { version } from './sql-client.cjs';

type GridCell = LegacyRecord & {
  value: number | string;
  field: string;
  key: string;
};

export type GridStats = React.ComponentProps<typeof SqlEditor>['stats'] &
  React.ComponentProps<typeof SelectionButton>['stats'] &
  React.ComponentProps<typeof VariableDialog>['stats'] &
  React.ComponentProps<typeof ShapeDialog>['stats'] &
  React.ComponentProps<typeof EncodeDialog>['stats'] & {
    project: {
      tableView?: GridQuery & GridLayout;
      tableUndo?: {label: string};
      tableRedo?: {label: string};
      sourceOrder?: boolean;
    };
    theme?: {time: LegacyRecord};
    epoch: string | number;
    analysisId?: string | number;
    rev: string;
    rows: number;
    selected: number;
    name: string;
    x: string;
    y: string;
    time: LegacyRecord;
  };

export type GridClient = React.ComponentProps<typeof SqlEditor>['client'] &
  React.ComponentProps<typeof SelectionButton>['client'] &
  React.ComponentProps<typeof VariableDialog>['client'] &
  React.ComponentProps<typeof ShapeDialog>['client'] &
  React.ComponentProps<typeof EncodeDialog>['client'] & {
    send: (message: GridMessage) => void;
    onPage: (callback: (next: GridNext) => void) => () => void;
    encode: () => void;
  };

export type GridMessage = {epoch: number | string} & (
  | {op: 'tableview'; view: GridLayout & GridQuery}
  | {op: 'flags'; request: number; start: number; keys: string[]}
  | ({op: 'page'; request: number; limit: number} & GridQuery)
  | {op: 'rows'; base: number | string; mode: string; keys: string[]}
);
export type GridSource = {
  type: 'save-as' | 'merge-source' | 'join-source';
  source: string;
  layer: string;
  stackPlan?: LegacyRecord;
};
type GridLocate = {type: 'map-rank'; field: string; epoch: string | number; rank: number};
type GridId =
  | GridSource
  | GridLocate
  | {type: 'separators'; preset: ReturnType<typeof readSeparators>}
  | {type: 'grid-reference'};
type GridOpen = {editor: string | GridSource; stackRequest: GridSource};
type GridSignal = {id: string; preset?: ReturnType<typeof readSeparators>; reference?: LegacyRecord};
type GridLayout = {order: number[]; hidden: number[]; widths: Record<number, number>};
type GridQuery = {start: number; sort: number | null; desc: boolean; front?: string};
type GridViewport = React.RefObject<HTMLElement | null>;
type GridPage = Omit<React.ComponentProps<typeof VariableDialog>['page'], 'items'> & {
  columns: string[];
  sourceColumns: number;
  variables: React.ComponentProps<typeof VariableDialog>['page']['variables'];
  query: GridQuery;
  items: GridRow[];
  rev: number | string;
  request: number;
  epoch: number | string;
  start: number;
};

type GridVariable = Variable17Request;

type GridInline = GridCell &
  LegacyRecord & {
    key: string;
    index: number;
  };

type PageData = Pick<GridPage, 'items' | 'columns' | 'variables' | 'sourceColumns'>;
export type GridNext = Pick<GridPage, 'epoch' | 'rev' | 'start' | 'request'> &
  ({flags: boolean[]; items?: never} | (PageData & {flags?: never}));
type GridRow = {key: string; selected: boolean; values: (string | number)[]};
const limit = 100;

// A completed analysis can change columns without changing selection or
// dataset epoch. Keep requests unique across all table remounts.
let sequence = 0;
const format = (value: number) => value.toLocaleString('en-US');

// Display plot variables and a label beside the key. Keep source column
// indices for both cell access and server-side sorting. Infer a fallback
// label once per dataset so paging past nulls cannot reorder the grid.
function columnOrder({ columns, items, sourceColumns = columns.length }: { columns: string[]; items: {key:string;values:(number|string)[]}[]; sourceColumns?: number }, x: string, y: string, sourceOrder?: boolean) {
  if(sourceOrder)return [...columns.keys()];
  let label = columns.indexOf('Dprtmnt');
  if (label < 0) {
    label = columns
      .slice(0, sourceColumns)
      .findIndex((_: unknown, i: number) =>
        items.some(({ key, values }: { key: string; values: (number|string)[] }) => typeof values[i] === 'string' && values[i] !== key)
      );
  }
  const metrics = columns.slice(sourceColumns).map((_: unknown, i: number) => sourceColumns + i);
  const first = [...metrics, columns.indexOf(x), columns.indexOf(y), label].filter((i) => i >= 0);
  return [...new Set([...first, ...columns.keys()])];
}

// Keep the original key and source column even if the visible order changes.
function CellInput({cell,close,apply}: { cell: GridCell; close: () => void; apply: (value: LegacyRecord) => void }) {
  const input=useRef<HTMLInputElement>(null),pending=useRef(false),cancelled=useRef(false);
  const [error,warn]=useState('');
  useLayoutEffect(()=>{input.current?.focus();input.current?.select()},[]);
  async function save(missing=false){
    const el=input.current;
    if(pending.current||cancelled.current||!el)return;
    const value=missing?null:el.value;
    if(!missing&&value===String(cell.value??''))return close();
    pending.current=true;
    el.readOnly=true;
    try{
      await apply({action:'cell',field:cell.field,key:cell.key,input:value});
      close();
    }catch(e){
      pending.current=false;
      el.readOnly=false;
      warn(errorMessage(e)||String(e));el.focus();el.select();
    }
  }
  const hint='Enter to save · Esc to cancel · Ctrl+Delete to set missing';
  return <><input ref={input} data-edit-cell="" aria-label={'Edit '+cell.field+' · '+cell.key}
    aria-invalid={!!error} defaultValue={cell.value??''} title={hint} placeholder="Missing"
    onBlur={()=>{if(!error)save()}} onChange={()=>warn('')}
    onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.nativeEvent.isComposing||pending.current)return;
      if(e.key==='Escape'){cancelled.current=true;close()}
      else if(e.key==='Enter')save();
      else if((e.ctrlKey||e.metaKey)&&e.key==='Delete')save(true);
      else return;
      e.preventDefault();
    }}/>
    {error&&<span className="cell-problem" role="alert">{error}</span>}</>;
}

// A brush changes flags but normally leaves the visible attribute values intact.
const Cells = memo(
  function Cells({ values, missing, order, widths, variables, sourceColumns, editor, separators, digits }: {
    values: (string | number | boolean | null)[];
    missing: Set<number>;
    order: number[];
    widths: GridLayout["widths"];
    variables: GridPage["variables"];
    sourceColumns: number;
    editor?: null | {index:number; node: React.ReactNode};
    separators: object;
    digits: number | null;
  }) {
    return order.map((index) => {
      const value = missing.has(index)?null:values[index];
      const diagnostic = index >= sourceColumns;
      const label = diagnostic && typeof value === 'number' ? Number(value.toPrecision(6))
        : displayValue(value,variables?.[index]?.format,separators,digits);
      return (
        <td
          key={index}
          style={size(widths[index])}
          data-placeholder={missing.has(index)||undefined}
          data-cell-index={diagnostic||missing.has(index) ? undefined : index}
          data-metric={diagnostic ? index - sourceColumns : undefined}
          className={value == null ? 'missing' : typeof value}
          title={String(value ?? 'Missing')}
        >
          {!missing.has(index)&&editor?.index===index?editor.node:label == null ? '—' : String(label)}
        </td>
      );
    });
  },
  (a, b) => a.digits===b.digits && a.missing===b.missing && a.separators === b.separators && a.editor === b.editor && a.order === b.order && a.widths === b.widths && a.variables === b.variables && a.values.every((v, i) => v === b.values[i])
);

export function Grid({ stats, client }: { stats: GridStats; client: GridClient }) {
  return <Workspace key={stats.epoch} stats={stats} client={client} />;
}

function Workspace({ stats, client }: { stats: GridStats; client: GridClient }) {
  const [open, setOpen] = useState<string | GridOpen | GridSource | null>(null);
  const [signal, setSignal] = useState<GridSignal | null>(null);
  const [locate,finishLocate]=useState<GridLocate | null>(null);
  useLayoutEffect(() => {
    if (!client.apply) return;
    function launch(id: string | GridId) {
      if(typeof id !== 'string' && id?.type==='save-as'&&id.stackPlan){
        // The imported table belongs to this SQL session. Remounting the
        // editor would close it before Save As could read the chosen rows.
        setSignal(null);
        setOpen(previous=>({editor:typeof previous==='string'?previous:previous&&'editor' in previous?previous.editor:previous??'merge',stackRequest:id}));
        return;
      }
      if(typeof id !== 'string' && id?.type==='separators'){
        setOpen(null);
        setSignal({id:'separators',preset:id.preset});
        return;
      }
      if(typeof id !== 'string' && id?.type==='grid-reference'){
        setOpen(null);
        setSignal({id:'grid',reference:id});
        return;
      }
      if(typeof id !== 'string' && id?.type==='map-rank'){
        setSignal(null);
        finishLocate(id);
        setOpen(null);
        return;
      }
      if(typeof id !== 'string' && (id?.type==='save-as'||id?.type==='merge-source'||id?.type==='join-source')){setSignal(null);setOpen(id);return}
      if(typeof id !== 'string') return; if (['data','calculate','join','spatial','sql','merge','group','export','export-selected'].includes(id)) {
        setSignal(null);
        setOpen(id);
      } else if (['tool','indicator','subset','invert','clear','top','columns','points','grid','separators','recode'].includes(id) || Object.hasOwn(variableTools,id)) {
        setOpen(null);
        setSignal({id});
      }
    }
    const listen = (e: Event) => launch((e as CustomEvent<string|GridId>).detail);
    window.addEventListener('geoda-selection', listen);
    const unsubscribe = window.geoTable?.onTool?.(launch);
    return () => {
      window.removeEventListener('geoda-selection', listen);
      unsubscribe?.();
    };
  }, []);
  const [sql, setSql] = useState(templates.all[1]);
  // Seed once per layer/analysis, then keep local edits through selection updates.
  const seed = React.useMemo(() => stats.project?.tableView, [stats.analysisId]);
  const firstPage = React.useMemo<GridQuery>(() => ({
    start:seed?.start??0, sort:seed?.sort??null, desc:seed?.desc??false
  }), [stats.analysisId]);
  const [layout, changeLayout] = useState<{data:GridLayout;firstPage:GridQuery}|null>(null);
  const layoutState = React.useMemo(() => ({order:seed?.order??[],hidden:seed?.hidden??[],widths:seed?.widths??{}}),[firstPage]);
  const [page, setPage] = useState<{firstPage:GridQuery;query:GridQuery}|null>(null);
  const state:GridQuery = page && page.firstPage === firstPage ? page.query : firstPage;
  const setState = (query: GridQuery) => setPage({ firstPage, query });
  const currentLayout=layout?.firstPage === firstPage ? layout.data : layoutState;
  useLayoutEffect(()=>{
    // A temporary "selected first" order is tied to a live selection revision.
    // Restore ordinary source order instead of replaying a stale revision.
    const {start,sort,desc}=state;
    client.send({op:'tableview',epoch:stats.epoch,view:{start:state.front?0:start,sort,desc,...currentLayout}});
  },[state,currentLayout]);
  if (open)
    return (
      <SqlEditor
        key={JSON.stringify(typeof open==='string'?open:'editor' in open?open.editor:open) + version(stats.epoch, stats.project?.layers || [])}
        stats={{...stats, tableOrder:state}}
        client={client}
        sql={sql}
        change={setSql}
        initialTool={typeof open==='string'?open:'editor' in open?open.editor:open}
        stackRequest={typeof open==='object'&&'editor' in open?open.stackRequest:undefined}
        closeStack={()=>setOpen(typeof open==='string'||!('editor' in open)?open:open.editor)}
        close={() => setOpen(null)}
      />
    );
  return (
    <PageGrid
      key={stats.analysisId}
      stats={stats}
      client={client}
      layout={currentLayout}
      setLayout={data => changeLayout({firstPage, data})}
      locate={locate} finishLocate={finishLocate}
      signal={signal}
      consume={setSignal}
      query={state}
      setQuery={setState}
      edit={typeof client.sql==="function" ? setOpen : null}
    />
  );
}

function TableHistory({client,stats,viewport,disabled}: {
  client: GridClient;
  stats: GridStats;
  viewport: GridViewport;
  disabled: boolean;
}){
  const [error,report]=useState(''),[busy,setBusy]=useState(false);
  const entries={undo:stats.project?.tableUndo,redo:stats.project?.tableRedo};
  async function step(history: string){
    if(!entries[history as keyof typeof entries]||disabled||busy)return;
    setBusy(true);report('');
    try{await client.apply({epoch:stats.epoch,history})}
    catch(e){report(errorMessage(e)||String(e));setBusy(false)}
  }
  React.useEffect(()=>{
    const el=viewport.current!;
    function keys(e: KeyboardEvent){
      if(!(e.metaKey||e.ctrlKey)||e.altKey||(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]'))return;
      const key=e.key.toLowerCase();
      if(key!=='z'&&key!=='y')return;
      const action=e.shiftKey||key==='y'?'redo':'undo';
      if(!entries[action])return;
      e.preventDefault();e.stopPropagation();step(action);
    }
    el.addEventListener('keydown',keys);
    return ()=>el.removeEventListener('keydown',keys);
  });
  return <>{['undo','redo'].map(key=>{
    const label=key==='undo'?'Undo table edit':'Redo table edit';
    return <button key={key} type="button" data-table-history={key} title={label+(entries[key as keyof typeof entries]?' · '+entries[key as keyof typeof entries]!.label:'')}
      aria-label={label} disabled={disabled||busy||!entries[key as keyof typeof entries]} onClick={()=>step(key)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path transform={key==='redo'?'translate(20 0) scale(-1 1)':undefined}
        d="M8 3 3 8l5 5M3 8h9a5 5 0 0 1 5 5v3"/></svg>
    </button>
  })}{error&&<div className="table-edit-error" role="alert">{error}
    <button onClick={()=>report('')} aria-label="Dismiss table error">×</button></div>}</>;
}

function PageGrid({ stats, client, query, setQuery, edit, signal, consume, layout, setLayout, locate, finishLocate }: {
  stats: GridStats;
  client: GridClient;
  query: GridQuery;
  setQuery: (query: GridQuery) => void;
  edit: ((value: string) => void) | null;
  signal: GridSignal | null;
  consume: (value: null) => void;
  layout: GridLayout;
  setLayout: (value: GridLayout) => void;
  locate: GridLocate | null;
  finishLocate: (value: null) => void;
}) {
  const t=usePlotText();
  const { epoch, rev, rows, selected, name, x, y } = stats;
  const { start, sort, desc } = query;
  const [page, setPage] = useState<GridPage | null>(null);
  const displayed = useRef<GridPage>(null);
  const anchor = useRef<number>(null);
  const viewport = useRef<HTMLElement>(null);
  const dragged = useRef<number>(null);
  const digits=useTableDigits();
  const [separators,changeSeparators]=useState(readSeparators);
  const [showSeparators,configure]=useState<false | {initial:typeof separators}>(false);
  const [variable,setVariable] = useState<GridVariable | null>(null);
  const activeCell = useRef<number>(null);
  const [inline,editInline]=useState<GridInline | null>(null);
  const pickTimer=useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(()=>()=>clearTimeout(pickTimer.current),[query,epoch,rev]);
  const [shape,setShape] = useState<LegacyRecord | null>(null);
  const [columnDialog, setColumnDialog] = useState<number | null>(null);

  useLayoutEffect(() => {
    anchor.current = null;
    viewport.current!.scrollTop = 0;
  }, [query]);

  // Only the current page, in the requested order and revision, can issue row
  // commands. Keep the last page visible during continuous brush previews.
  useLayoutEffect(() => {
    const request = ++sequence;
    const cached = displayed.current?.query === query ? displayed.current : null;
    const unsubscribe = client.onPage((next: GridNext) => {
      if (next.epoch !== epoch || next.rev !== rev || next.request !== request || next.start !== start)
        return;
      let updated;
      if (cached) {
        if (next.flags?.length !== cached.items.length) return;
        const items = cached.items.map((item: GridRow, i: number) => ({ ...item, selected: next.flags![i] }));
        updated = { ...cached, rev, request, items };
      } else {
        if (!next.items) return;
        updated = { ...next, query };
      }
      displayed.current = updated;
      setPage(updated);
    });
    if (cached)
      client.send({ op: 'flags', epoch, request, start, keys: cached.items.map((item: GridRow) => item.key) });
    else client.send({ op: 'page', epoch, request, limit, ...query });
    return unsubscribe;
  }, [epoch, rev, query, x, y]);

  const ready = page !== null && page.rev === rev && page.query === query;
  const columns = page?.columns ?? [];
  const sourceColumns = page?.sourceColumns ?? columns.length;
  const time=stats.time ?? stats.theme?.time;
  const timeKey=JSON.stringify(time);
  const grouped=React.useMemo(()=>groupGrid(columns,time,page?columnOrder(page as Parameters<typeof columnOrder>[0],x,y,stats.project?.sourceOrder):[]),
    [page?.columns,x,y,timeKey,stats.project?.sourceOrder]);
  const {all, shown:orderIds} = React.useMemo(
    () => arrangeColumns(grouped.order, layout.order.map(grouped.resolve), layout.hidden.map(grouped.resolve)),
    [grouped, layout.order, layout.hidden]);
  useLayoutEffect(()=>{
    if(!page || !time)return;
    const index=grouped.missing.has(grouped.resolve(sort))?null:grouped.resolve(sort);
    if(index!==sort)setQuery({...query,start:0,sort:index});
    if(activeCell.current!=null)activeCell.current=grouped.resolve(activeCell.current);
  },[grouped,query]);
  function move(source: number, target: number) {
    setLayout({...layout, order:moveColumn(all, source, target)});
  }
  function resize(index: number, width: number | null) {
    setLayout({...layout, widths:resizeColumn(layout.widths, index, width)});
  }
  function toggle(index: number) {
    const hidden = new Set(layout.hidden.map(grouped.resolve));
    if (!hidden.delete(index)) {
      if (orderIds.length === 1) return;
      hidden.add(index);
      if (index === sort) order(null);
    }
    setLayout({...layout, hidden:[...hidden]});
  }
  function tableAction(key: string, index?: number) {
    if (['merge','group','calculate'].includes(key)) edit?.(key);
    if (key==='encode') client.encode();
    if (key==='recode') setVariable({action:key,index:index??activeCell.current});
    if (key==='separators') configure({initial:signal?.preset??separators});
    if (Object.hasOwn(variableTools,key)) setVariable({action:key,index:index ?? activeCell.current,context:index!=null});
    if (key === 'grid' || key === 'points') setShape({kind:key,preset:signal?.reference});
    if (key === 'top' && selected) setQuery(gridTop(rev));
    if (key === 'columns') setColumnDialog(index ?? -1);
  }
  const items = page?.items ?? [];
  const onPage = items.filter((item: GridRow) => item.selected).length;

  const [rankColumn,ranked]=useState<number | null>(null);
  const rankTarget=useRef<number>(null);
  useLayoutEffect(()=>{
    if(!locate||!ready)return;
    finishLocate(null);
    const index=columns.indexOf(locate.field);
    if(index<0||grouped.resolve(index)!==index||locate.epoch!==epoch||
       !Number.isInteger(locate.rank)||locate.rank<1||locate.rank>rows)return;
    if(!orderIds.includes(index))toggle(index);
    ranked(index);
    rankTarget.current=locate.rank;
    setQuery({sort:index,desc:false,start:Math.floor((locate.rank-1)/limit)*limit});
  },[locate,ready,epoch,columns]);
  useLayoutEffect(()=>{
    const target=rankTarget.current;
    if(!ready||target==null||rankColumn!==sort)return;
    const row=viewport.current!.querySelector('tr[data-rank="'+target+'"]')!;
    const cell=row?.querySelector('td[data-cell-index="'+sort+'"]');
    if(!cell)return;
    (row as HTMLElement).focus({preventScroll:true});
    cell.scrollIntoView({block:'center',inline:'center'});
    rankTarget.current=null;
  },[query,ready,rankColumn]);
  const showRanks=rankColumn!==null&&rankColumn===sort&&!desc;
  function order(column: LegacyRecord | null) {
    ranked(null);
    setQuery(gridSort(query, column));
  }
  function changePage(offset: number) {
    setQuery({ ...query, start: offset });
  }
  function choose(event: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>, index: number) {
    if (!ready) return;
    const multiple = event.ctrlKey || event.metaKey;
    const range = event.shiftKey && anchor.current !== null;
    if (!range) anchor.current = index;
    const mode = event.altKey ? 'subtract' : multiple ? (event.shiftKey ? 'add' : 'toggle') : 'replace';
    const keys = items
      .slice(Math.min(index, anchor.current!), Math.max(index, anchor.current!) + 1)
      .map((item: GridRow) => item.key);
    client.send({ op: 'rows', epoch, base: page.rev, mode, keys });
  }
  function editCell(row: number, index: number, dialog=false) {
    if (ready && typeof client.apply==="function" && index != null && !grouped.missing.has(index) && index < sourceColumns) {
      const item = items[row];
      clearTimeout(pickTimer.current);
      const cell={action:'cell',index,key:item.key,field:columns[index],value:item.values[index]};
      if(dialog)setVariable(cell);
      else editInline(cell);
    }
  }
  function navigate(event: React.KeyboardEvent, index: number) {
    const row = event.currentTarget;
    if (event.key === 'ArrowDown') ((row as HTMLElement).nextElementSibling as HTMLElement | null)?.focus();
    else if (event.key === 'ArrowUp') ((row as HTMLElement).previousElementSibling as HTMLElement | null)?.focus();
    else if (event.key === 'F2') editCell(index,activeCell.current ?? orderIds.find(i=>i<sourceColumns),event.shiftKey);
    else if (event.key === 'Enter' || event.key === ' ') choose(event, index);
    else return;
    event.preventDefault();
  }
  function showSelected() {
    viewport.current!.querySelector('tr[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  }

  return (
    <>
      <header className="grid-heading">
        <h1 title={name}>{name}</h1>
        {edit && (
          <div className="grid-tools" role="group" aria-label="Table tools">
            {typeof client.apply==="function" && (
              <>
                <button
                  id="data-toggle"
                  title="Data Manager"
                  aria-label="Data Manager"
                  onClick={() => edit('data')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <ellipse cx="10" cy="5" rx="7" ry="3" />
                    <path d="M3 5v10a7 3 0 0 0 14 0V5 M3 10a7 3 0 0 0 14 0" />
                  </svg>
                  <span>Data</span>
                </button>
                <TableHistory {...{client,stats,viewport}} disabled={!ready||!!inline||!!variable}/>
                <SelectionButton {...{stats, client, viewport, signal, consume, tableAction}} />
                <button id="grid-columns" title="Columns" aria-label="Columns" aria-haspopup="dialog"
                  onClick={()=>tableAction('columns')} disabled={!ready}>
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <rect x="2" y="3" width="16" height="14" rx="2"/>
                    <path d="M7 3v14 M13 3v14"/>
                  </svg>
                </button>
                <button
                  id="calculator-toggle"
                  title="Calculator"
                  aria-label="Calculator"
                  onClick={() => edit('calculate')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <rect x="3" y="2" width="14" height="16" rx="2" />
                    <path d="M6 6h8 M6 10h1m3 0h.1m3 0h1M6 14h1m3 0h.1m3 0h1" />
                  </svg>
                  <span>Calculator</span>
                </button>
                <button
                  id="join-toggle"
                  title="Spatial Join"
                  aria-label="Spatial Join"
                  onClick={() => edit('join')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="7" cy="10" r="6" />
                    <circle cx="13" cy="10" r="6" />
                  </svg>
                  <span>Spatial Join</span>
                </button>
                <button
                  id="spatial-toggle"
                  title="Spatial Tools"
                  aria-label="Spatial Tools"
                  onClick={() => edit('spatial')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M2 7 10 3 18 7 10 11Z M2 11 10 15 18 11 M2 15 10 19 18 15" />
                  </svg>
                  <span>Spatial Tools</span>
                </button>
              </>
            )}
            <button id="sql-toggle" title="SQL Editor" onClick={() => edit('sql')}>
              SQL
            </button>
          </div>
        )}
        <div role="status">
          <strong>{format(selected)}</strong> of {format(rows)} selected
        </div>
        <button
          onClick={showSelected}
          disabled={!ready || !onPage}
          title="Scroll to the first selected row on this page"
        >
          {ready ? format(onPage) + ' on page' : 'Updating…'}
        </button>
      </header>
      {showSeparators&&<NumberSeparators key={JSON.stringify(showSeparators)} initial={showSeparators.initial} close={()=>configure(false)}
        apply={next=>{changeSeparators(next);configure(false)}}/>}
      {variable && page?.variables && (variable.action==='recode'
        ? <EncodeDialog index={variable.index!} {...{stats,page,client}} close={()=>setVariable(null)}/>
        : <VariableDialog request={variable} {...{stats,page,client}} close={()=>setVariable(null)}/>)}
      {shape && page && <ShapeDialog key={JSON.stringify(shape)} {...shape as React.ComponentProps<typeof ShapeDialog>} {...{stats,page,client}} close={()=>setShape(null)} />}
      {columnDialog !== null && page && (
        <ColumnDialog properties={index=>{
            setColumnDialog(null);
            tableAction('properties',index);
          }} sourceColumns={sourceColumns} names={grouped.names} shown={orderIds} widths={layout.widths} focus={columnDialog}
          {...{all, move, resize, toggle}}
          reset={()=>setLayout({order:[], hidden:[], widths:{}})}
          close={()=>setColumnDialog(null)} />
      )}
      <section ref={viewport} aria-label="Attribute table">
        {showRanks&&<style>{`
          tbody tr[data-rank] th::before{content:attr(data-rank) " · ";color:#216665;font-weight:700}
          tbody tr[data-rank]:focus th{outline:2px solid #14847d;outline-offset:-2px}
        `}</style>}
        <table aria-busy={!ready} aria-label={name}>
          <thead className="grid-fields">
            <tr>
              <th scope="col">
                <button id="reset-sort" title="Restore source order" aria-pressed={!!query.front}
                  onClick={() => order(null)}>
                  {showRanks?'Rank · Key ↺':query.front ? 'Top ↺' : 'Key ↺'}
                </button>
              </th>
              {orderIds.map((index) => {
                const field = columns[index];
                return (
                  <th
                    key={field}
                    scope="col"
                    data-field-index={index} data-source={index<sourceColumns}
                    style={{...size(layout.widths[index]),color:index >= sourceColumns ? '#0d665f' : undefined}}
                    onDragOver={e=>{
                      if (dragged.current === null) return;
                      e.preventDefault();
                      e.currentTarget.dataset.dragOver='true';
                    }}
                    onDragLeave={e=>{delete e.currentTarget.dataset.dragOver;}}
                    onDrop={e=>{
                      if (dragged.current === null) return;
                      e.preventDefault();
                      delete e.currentTarget.dataset.dragOver;
                      move(dragged.current,index);
                      dragged.current=null;
                    }}
                    aria-sort={sort !== index ? 'none' : desc ? 'descending' : 'ascending'}
                  >
                    <button
                      data-column={field}
                      disabled={grouped.missing.has(index)}
                      draggable
                      onDragStart={e=>{
                        dragged.current=index;
                        e.dataTransfer.effectAllowed='move';
                        e.dataTransfer.setData('text/plain',field);
                      }}
                      onDragEnd={()=>{dragged.current=null;}}
                      onClick={e=>{if(e.detail < 2) order(index);}}
                      onKeyDown={e=>{
                        if (!(e.ctrlKey && e.shiftKey && ['ArrowLeft','ArrowRight'].includes(e.key))) return;
                        e.preventDefault();
                        move(index,orderIds[orderIds.indexOf(index)+(e.key==='ArrowLeft' ? -1 : 1)]);
                      }}
                      title={'Sort by '+field+' · Drag or Ctrl+Shift+←/→ to move · Right-click for Columns'}
                    >
                      <span>{grouped.names[index]}</span>
                      <i aria-hidden="true">{sort === index ? (desc ? '↓' : '↑') : '↕'}</i>
                    </button>
                    {typeof client.apply==="function"&&!grouped.missing.has(index)&&index<sourceColumns&&page!.variables?.[index]&&<button
                      type="button" className="field-type" data-edit-type={field}
                      aria-label={t('Change type of')+' '+field}
                      title={t(typeNames[page!.variables[index].format.kind as keyof typeof typeNames])+' · '+t('Change type or edit properties')}
                      onClick={()=>tableAction('properties',index)}>
                      {({number:'1.2',integer:'123',text:'Abc',date:t('Date'),time:t('Time'),datetime:'D/T',bool:'T/F',unknown:'?'} as Record<string, string>)[page!.variables[index].format.kind]}
                    </button>}
                    <WidthHandle name={field} resize={width=>resize(index,width)}/>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            data-request={page?.request}
            data-analysis={stats.analysisId}
            data-rev={page?.rev}
            data-epoch={page?.epoch}
            data-start={page?.start}
          >
            {items.map(({ key, values, selected }: { key: string; values: (number|string)[]; selected: boolean }, index: number) => (
              <tr
                key={key}
                data-key={key}
                data-rank={showRanks?start+index+1:undefined}
                aria-selected={selected}
                tabIndex={index === 0 ? 0 : -1}
                onClick={(event) => {
                  const col=(event.target as HTMLElement).dataset.cellIndex;
                  if(col!=null) activeCell.current=Number(col);
                  if(col!=null&&typeof client.apply==="function"&&event.detail>0&&!event.shiftKey&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
                    clearTimeout(pickTimer.current);
                    if(event.detail===1)pickTimer.current=setTimeout(()=>choose(event,index),250);
                  }else if(event.detail<2)choose(event,index);
                }}
                onDoubleClick={event=>{
                  const col=(event.target as HTMLElement).dataset.cellIndex;
                  if(col!=null) editCell(index,Number(col));
                }}
                onKeyDown={(event) => navigate(event, index)}
              >
                <th scope="row" title={showRanks?`Rank ${start+index+1} · ${key}`:key}
                  data-rank={showRanks?start+index+1:undefined}>
                  {key}
                </th>
                <Cells digits={digits} missing={grouped.missing} separators={separators} editor={inline?.key===key?{index:inline.index,node:<CellInput key={inline.index} cell={inline}
                  apply={variable=>client.apply({epoch,variable})} close={()=>editInline(v=>v===inline?null:v)}/>} : null}
                  values={values} order={orderIds} variables={page!.variables} widths={layout.widths} sourceColumns={sourceColumns} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <footer>
        <div>
          <span className="hint">⌘ toggle · Shift range · ⌥ subtract</span>
          <span className="short-hint">⌘ · ⇧ · ⌥</span>
        </div>
        <nav aria-label="Pagination">
          <button onClick={() => changePage(0)} disabled={!start} aria-label="First page">
            «
          </button>
          <button
            id="prev-page"
            onClick={() => changePage(start - limit)}
            disabled={!start}
            aria-label="Previous page"
          >
            ‹
          </button>
          <span>
            {format(rows ? start + 1 : 0)}–{format(Math.min(start + limit, rows))} of {format(rows)}
          </span>
          <button
            id="next-page"
            onClick={() => changePage(start + limit)}
            disabled={start + limit >= rows}
            aria-label="Next page"
          >
            ›
          </button>
          <button
            onClick={() => changePage(Math.floor((rows - 1) / limit) * limit)}
            disabled={start + limit >= rows}
            aria-label="Last page"
          >
            »
          </button>
        </nav>
      </footer>
    </>
  );
}
