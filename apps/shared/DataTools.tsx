import {isRecord,isStringList} from './guards.ts';
import {fieldsOf,joinResult,mergeResult,stackResult,calculationResult,details} from './preview-response.ts';
import type {ConfirmReplacementColumnItem} from './ConfirmReplacement.tsx';
import type {DatabaseLayersLayerItem} from './DatabaseLayers.tsx';
import type {DataExportClient} from './DataExport.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { quoted, spatialFiles, tableQuery, toolPreview, reviewIndices, reviewPage, trackPreview, vectorFiles } from './table-preview.ts';
import { DataExport } from './DataExport.tsx';
import { AggregateDialog, GroupMethod } from './AggregateDialog.tsx';
import { LayerChoice,initialLayer } from './DatabaseLayers.tsx';
import {TableSource} from './TableSource.tsx';
import {MergeCsv,showMergeCsv} from './MergeCsv.tsx';
import { MergeSettings } from './MergeSettings.tsx';
import { initialMerge, mergePreview, fieldProblem } from './merge-plan.ts';
import {usePlotText} from './locale.tsx';
import { FieldCalculator } from './FieldCalculator.tsx';
import { ResultColumn } from './ResultColumn.tsx';
import { resultEdit, resultProblem } from './result-edit.ts';
import { ResultColumnChoice, ConfirmOverwrite } from './ConfirmReplacement.tsx';
import { reviewReplacement, replaceEdit, seriesReview, seriesEdit } from './replacement.ts';
import { CalculationSummary } from './CalculationSummary.tsx';
import { calculationProfile } from './calculationProfile.ts';
import { SpatialLagDetail } from './SpatialLagDetails.tsx';
import { allTimes, seriesPreview, seriesPlan } from './series-preview.ts';
import { calculatorFields as rateFields } from './rateCalculations.ts';
import { groupOutput,groupedCalculation,specialDefaults,calculatorOptions,dateFormula, dateDefaults, dates, formats, readPatterns, readDateFormats, enumerate } from './calculator-operations.ts';
import { groups } from './aggregate.ts';
import {SaveJoin,JoinModes,JoinList,MatchReport,invalidNames,reviewJoin} from './SpatialJoin.tsx';
import { rowSlots } from './SqlRows.ts';

type DataToolsTables = LegacyRecord & {
  columns: DataToolsNumericItem[];
  name: string;
  geometryType: string;
  managed: boolean;
  spatial: boolean;
  rows: number;
};

export type DataToolsClient = import('./calculator-operations.ts').PageClient & React.ComponentProps<typeof SpatialLagDetail>['client'] &
  Pick<DataExportClient, 'exportProject'> &
  React.ComponentProps<typeof FieldCalculator>['client'] & {
    sql: (request: import('./tableTypes.ts').TableSqlRequest) => Promise<LegacyRecord>;
    calculator: (request: {
      epoch: string | number;
      options: LegacyRecord;
    }) => Promise<LegacyRecord & {keys: string[]; columns: ColumnPreview[]; values: number[]}>;
    selectSlots: import('./tableTypes.ts').SelectTableSlots;
    apply: import('./tableTypes.ts').ApplyTableEdit;
    rates: (request: {
      epoch: string | number;
      settings: LegacyRecord;
    }) => Promise<LegacyRecord & {keys: string[]; values: number[]}>;
  };

export type DataToolsStats = LegacyRecord & {
  theme?: {time: DataToolsStats['time']};
  project: LegacyRecord & {
    layers: DataToolsAllLayerItem[];
    weightNames: string[];
    activeWeights: string;
    undoAssignment?: string;
  };
  tableOrder?:import('./gridMessages.ts').GridQuery;
  time: LegacyRecord & {groups: DataToolsGroupItem[]; labels: string[]};
  epoch: number | string;
  rev: number | string;
  selected: number;
  selectedSlots: number[] | Uint32Array;
  name: string;
  rows: number;
};

type DataToolsSettings = import('./FieldCalculator.tsx').FieldCalculatorSettings;
type MergeConfig = import('./MergeSettings.tsx').MergeSettingsConfig;
type OutputField = import('./table-preview.ts').Field;


type DataToolsFieldItem = LegacyRecord & {
  type: string;
  name: string;
  numeric: boolean;
};

type DataToolsFilterItem = LegacyRecord & {
  name: string;
};

type CalculatorGroup = LegacyRecord & {
  name: string;
};

type DataToolsColumnItem = LegacyRecord & {
  type: string;
  name: string;
};

type DataToolsResult = import('./table-preview.ts').Preview & Partial<{
  assigned: LegacyRecord & {matched: number; unmatched: number};
  stack: ReturnType<typeof stackResult>;
  extra: string[];
  replacement: React.ComponentProps<typeof ConfirmOverwrite>['review'];
  summaries: OutputField[];
  detail: ReturnType<typeof details>;
  profile: React.ComponentProps<typeof CalculationSummary>['profile'];
  review: React.ComponentProps<typeof MatchReport>['report'];

  seed: number;
  lagSteps: React.ComponentProps<typeof SpatialLagDetail>['steps'];
  groupLabel: string;
  metric: string;
  integer: boolean;
}>;

type DataToolsProps = Omit<React.ComponentProps<typeof ToolPanel>, 'initial'> & {
  initial: string | import('./Grid.tsx').GridSource;
};

type DataToolsGroupItem = LegacyRecord & {
  name: string;
  fields: string[];
};

type DataToolsMergePlan = LegacyRecord & {
  config: MergeConfig;
  source: DataToolsTables;
};

type DataToolsDatabase = LegacyRecord & {
  input: File[];
  name: string;
  list: boolean;
  layers: DataToolsLayerItem[];
};

type DataToolsGroupPreset = LegacyRecord & {
  stackPlan?: LegacyRecord;
};

type DataToolsAllLayerItem = LegacyRecord & {
  epsg: number;
  active: boolean;
  name: string;
};

type DataToolsTable = LegacyRecord & {
  name: string;
};

type ToolColumn = LegacyRecord & {
  numeric: boolean;
};

type DataToolsNumericItem = ConfirmReplacementColumnItem &
  DataToolsFieldItem &
  ToolColumn &
  DataToolsColumnItem &
  LegacyRecord & {
    name: string;
  };

type DataToolsInfo = LegacyRecord & {
  tables: DataToolsTableItem[];
};

type DataToolsTableItem = DataToolsTables &
  LegacyRecord & {
    name: string;
  };

type DataToolsColItem = LegacyRecord & {
  type: string;
  name: string;
};

type DataToolsLayerItem = DatabaseLayersLayerItem &
  LegacyRecord & {
    name: string;
    crs: string;
    tableOnly: boolean;
  };

type DataToolsOptions = LegacyRecord & {
  seed?: number;
  integer?: boolean;
  targets?: string[];
};

type ColumnPreview = LegacyRecord & OutputField & {
  before: number[];
};

type DataToolsOutputItem = LegacyRecord & {
  field: string;
};


const titles = { merge:'Merge', group:'Aggregate', data: 'Data Manager', calculate: 'Calculator', join: 'Spatial Join', layer: 'New Layer', spatial: 'Spatial Tools' };
const predicates = {
  intersects: 'Intersects',
  contains: 'Contains',
  within: 'Within',
  touches: 'Touches',
  covers: 'Covers',
  coveredby: 'Covered by',
};
const summaries = {
  count: 'Count matches',
  sum: 'Sum',
  avg: 'Mean',
  median: 'Median',
  min: 'Minimum',
  max: 'Maximum',
  stddev: 'Std. deviation',
};
const format = (n: number) => n.toLocaleString('en-US');

function options(entries: Record<string, string>,t=(x: string)=>x) {
  return Object.entries(entries).map(([value, label]) => (
    <option key={value} value={value}>
      {t(label)}
    </option>
  ));
}

function Insert({ label, entries, insert }: { label: string; entries: Record<string,string>; insert: (text: string) => void }) {
  return (
    <select aria-label={label} value="" onChange={(e) => insert(e.target.value)}>
      <option disabled value="">
        {label}…
      </option>
      {options(entries)}
    </select>
  );
}

function Calculator({ tables, client, stats, field, setField, expression, setExpression, settings, update, warning, target, chooseTarget, existing, assignTo, restore }: {
  tables: DataToolsTables[];
  client: DataToolsClient;
  stats: DataToolsStats;
  field: string;
  setField: (name: string) => void;
  expression: string;
  setExpression: (name: string) => void;
  settings: DataToolsSettings;
  update: (value: Partial<DataToolsSettings>) => void;
  warning: string;
  target: React.ComponentProps<typeof ResultColumn>['target'];
  chooseTarget: React.ComponentProps<typeof ResultColumn>['choose'];
  existing: string;
  assignTo: (value: string) => void;
  restore: () => void;
}) {
  const t=usePlotText();
  const editor = useRef<HTMLTextAreaElement>(null);
  const {dateColumn,dateFormat,datePart,dateConstant}={...dateDefaults,...settings};
  const [savedPatterns]=useState(()=>[...new Set([...readDateFormats(),...readPatterns()])]);
  function changeDate(patch: LegacyRecord) {
    const next: DataToolsSettings={...dateDefaults,...settings,mode:'date',...patch};
    if('dateColumn' in patch){
      next.dateColumnAll=false;
      next.dateConstant='';
    }
    update(next);
    if((next.dateColumn||next.dateConstant)&&(!field||field===datePart))setField(next.datePart);
  }
  function insert(text: string) {
    const el = editor.current!;
    const start = el.selectionStart;
    const input = expression.slice(start, el.selectionEnd);
    const value = text.endsWith('()') ? text.slice(0, -1) + input + ')' : text;
    setExpression(expression.slice(0, start) + value + expression.slice(el.selectionEnd));
    const pos = start + value.length - Number(!input && text.endsWith('()'));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }
  const fields = tables.find((t) => t.name === 'geoda')?.columns || [];
  return (
    <>
      <FieldCalculator {...{field:existing||field, fields, settings, update, warning, client, stats}}>
      {(!allTimes(settings)||groupOutput(settings.mode))&&<ResultColumnChoice columns={fields} value={existing} onChange={assignTo}
        time={groupOutput(settings.mode)?(stats.time??stats.theme?.time):null}
        undo={stats.project?.undoAssignment} restore={restore}/>}
      {!existing&&<ResultColumn random={settings.mode==='special'&&settings.op!=='enumerate'} {...{field,setField,target}} group={allTimes(settings)} choose={chooseTarget}
        fields={fields.filter((c: DataToolsFieldItem)=>!['geometry','__geoda_id'].includes(c.name)).map((c: DataToolsFilterItem)=>c.name)}/>}
      {!!existing&&<small className="tool-wide">{t('Replacing')} {existing} {t(groupOutput(settings.mode)&&(stats.time??stats.theme?.time)?.groups.some((g: CalculatorGroup)=>g.name===existing)?'requires a preview and typed group name.':'requires a preview and typed confirmation.')}</small>}
      </FieldCalculator>
      {settings.mode === 'expression' && (
        <div className="tool-insert">
          <Insert
            label="Variable"
            entries={Object.fromEntries(fields.map((c: DataToolsFieldItem) => [quoted(c.name), c.name]))}
            insert={insert}
          />
          <Insert
            label="Function"
            entries={{
              'abs()': 'Absolute value',
              'sqrt()': 'Square root',
              'ln()': 'Natural log',
              'round()': 'Round',
              'coalesce()': 'Coalesce',
              'ST_Area()': 'Area',
              'ST_Length()': 'Length',
              'ST_X()': 'Point longitude',
              'ST_Y()': 'Point latitude',
            }}
            insert={insert}
          />
        </div>
      )}
      {['expression','date'].includes(settings.mode) &&
      <details className="tool-wide" open={settings.mode==='date'} onToggle={e=>{
        if(e.currentTarget.open && settings.mode!=='date') update(dateDefaults);
      }}>
        <summary hidden>{t('Date/Time')}</summary>
        <div className="tool-insert" style={{flexWrap:'wrap'}}>
          <label>{t('Operator')}
            <select id="calc-date-part" value={datePart} onChange={e=>changeDate({datePart:e.target.value})}>
              {dates.map(p=><option key={p} value={p}>{t('Get '+p)}</option>)}
            </select>
          </label>
          <label>{t('Variable / Constant')}
            <select id="calc-date-column" value={dateColumn} onChange={e=>changeDate({dateColumn:e.target.value})}>
              <option value="">{t('Constant…')}</option>
              {fields.filter((c: DataToolsFieldItem)=>c.name!=='__geoda_id'&&!c.type.startsWith('GEOMETRY')).map((c: DataToolsFilterItem)=>
                <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          {!dateColumn&&<label>{t('Date constant')}
            <input id="calc-date-constant" maxLength={128} value={dateConstant} placeholder={dateFormat==='auto'?t('Date constant'):formats[dateFormat as keyof typeof formats]||dateFormat}
              onChange={e=>changeDate({dateConstant:e.target.value})}/>
          </label>}
          <label>{t('Input format')}
            <select id="calc-date-format" value={dateFormat} onChange={e=>changeDate({dateFormat:e.target.value})}>
              <option value="auto">{t('Automatic · Preferences')}</option>
              {options(formats)}
              {savedPatterns.filter(p=>!Object.hasOwn(formats,p)).map(p=><option key={p}>{p}</option>)}
            </select>
          </label>
        </div>
        <small>{t('Select a value in the preview to highlight matching records. Unrecognized dates become missing values.')}</small>
      </details>}
      {(settings.mode==='expression'||settings.mode==='date'&&dateColumn) && <label className="tool-wide">
        {t('Expression')}
        <textarea
          id="calc-expression"
          value={expression}
          ref={editor}
          spellCheck={false}
          rows={2}
          onChange={(e) => {
            if(settings.mode==='date')update({mode:'expression'});
            setExpression(e.target.value);
          }}
          placeholder={'e.g. ' + quoted(fields.find((c: DataToolsFieldItem) => c.numeric)?.name ?? 'x') + ' * 2'}
        />
      </label>}
    </>
  );
}

const spatialMethods = {
  dissolve: ['Dissolve', 'Merge polygons by a common field or combine all polygons.'],
  buffer: ['Buffer', 'Expand each feature by a fixed distance. Negative values shrink polygons.'],
  clip: ['Clip', 'Keep the part of each input feature inside the combined mask.'],
  intersect: ['Intersect', 'Keep a separate overlap for each intersecting pair.'],
  union: ['Union', 'Combine two polygon layers, keeping overlaps and unmatched areas.'],
  aggregate: ['Spatial Aggregate', 'Summarize matching records for each active feature.'],
};

function SpatialSettings({ method, changeMethod, columns, group, setGroup, distance, setDistance, units, setUnits }: {
  method: string;
  changeMethod: (name: string) => void;
  columns: DataToolsColumnItem[];
  group: string;
  setGroup: (name: string) => void;
  distance: string;
  setDistance: (name: string) => void;
  units: string;
  setUnits: (name: string) => void;
}) {
  const t=usePlotText();
  return (
    <>
      <div role="group" aria-label={t('Spatial operation')} className="spatial-method">
        {Object.entries(spatialMethods).map(([id, [label]]) => (
          <button key={id} id={'spatial-' + id} aria-pressed={method === id} onClick={() => changeMethod(id)}>
            {t(label)}
          </button>
        ))}
      </div>
      <p className="tool-wide spatial-help">{t(spatialMethods[method as keyof typeof spatialMethods][1])}</p>
      {method === 'dissolve' && (
        <label>
          {t('Select variable for dissolving')}
          <select id="spatial-group" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">{t('All polygons')}</option>
            {columns.filter((c: DataToolsColumnItem) => !c.type.startsWith('GEOMETRY') && c.name !== '__geoda_id')
              .map((c: DataToolsFilterItem) => <option key={c.name}>{c.name}</option>)}
          </select>
        </label>
      )}
      {method === 'buffer' && (
        <>
          <label>
            Distance
            <input type="number" id="spatial-distance" value={distance} step="any"
              onChange={(e) => setDistance(e.target.value)} />
          </label>
          <label>
            Units
            <select id="spatial-units" value={units} onChange={(e) => setUnits(e.target.value)}>
              <option value="">WGS84 degrees</option>
              <option value="m">Meters</option>
              <option value="km">Kilometers</option>
            </select>
          </label>
          {units && (
            <small className="tool-wide">
              Each feature uses a local azimuthal equidistant projection. Use regional data away from the poles and date line.
            </small>
          )}
        </>
      )}
    </>
  );
}

function Preview({ stats, client, result, busy, fail }: {
  stats: DataToolsStats;
  client: DataToolsClient;
  result: DataToolsResult;
  busy: boolean;
  fail: (e: Error) => void;
}) {
  const t=usePlotText();
  const { epoch, rev, selected, selectedSlots } = stats;
  const active = new Set(selectedSlots || []);
  const ready = !busy && active.size === selected;
  const anchor = useRef<number>(null);
  useLayoutEffect(()=>busy?undefined:trackPreview(epoch,result),[epoch,result,busy]);
  const [filter,setFilter]=useState('all'),[search,setSearch]=useState(''),[page,go]=useState(0);
  const indices=React.useMemo(()=>reviewIndices(result,filter,search),[result,filter,search]);
  const view=React.useMemo(()=>reviewPage(result,indices,page),[result,indices,page]);
  useLayoutEffect(()=>{anchor.current=null},[view]);
  const select=(slots: number[])=>Promise.resolve(client.selectSlots({epoch,base:rev,mode:'replace',slots})).catch(fail);
  function choose(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>, index: number) {
    if (!ready || !view.links[index]) return;
    if (!e.shiftKey || anchor.current == null) anchor.current = index;
    const multi = e.ctrlKey || e.metaKey;
    const mode = e.altKey ? 'subtract' : multi ? (e.shiftKey ? 'add' : 'toggle') : 'replace';
    const slots = rowSlots(view, view.sorted, anchor.current, index);
    Promise.resolve(client.selectSlots({ epoch, base: rev, mode, slots })).catch(fail);
  }
  function navigate(e: React.KeyboardEvent, index: number) {
    if (e.key === 'ArrowDown') ((e.currentTarget as HTMLElement).nextElementSibling as HTMLElement | null)?.focus();
    else if (e.key === 'ArrowUp') ((e.currentTarget as HTMLElement).previousElementSibling as HTMLElement | null)?.focus();
    else if (e.key === ' ' || e.key === 'Enter') choose(e, index);
    else return;
    e.preventDefault();
  }
  return (
    <div className="tool-result" aria-label="Preview">
      <p>
        {t('Preview')} · {result.slots&&view.total?format(view.start+1)+'–'+format(view.start+view.rows.length):format(view.rows.length)} {t('of')} {format(view.total??result.count)} {t('rows')}
        {result.seed!=null&&<span data-draw-seed={result.seed}> · {t('Seed')} {result.seed}</span>}
        {result.linked ? ' · ' + format(selected) + ' '+t('selected in source') : ' · '+t('Unlinked')}
      </p>
      {result.profile&&<CalculationSummary profile={result.profile} {...{active,ready}}
        select={slots=>Promise.resolve(client.selectSlots({epoch,base:rev,mode:'replace',slots})).catch(fail)}/>}
      {result.lagSteps&&result.apply&&'keys' in result.apply&&<SpatialLagDetail steps={result.lagSteps} apply={result.apply} {...{epoch,client,active,ready}}
        select={slots=>Promise.resolve(client.selectSlots({epoch,base:rev,mode:'replace',slots})).catch(fail)}/>}
      {result.assigned && <p id="join-summary">
        {format(result.assigned.matched)} {t("assigned")} · {format(result.assigned.unmatched)} {t("unmatched")} (−1)
      </p>}
      {result.review&&<MatchReport report={result.review} ready={ready}
        select={slots=>Promise.resolve(client.selectSlots({epoch,base:rev,mode:'replace',slots})).catch(fail)}/>}
      {result.stack&&<p id="stack45-summary" data-appended={result.stack.appended} data-matched={result.stack.matched}>
        {format(result.stack.existing)} {t('current')} · {format(result.stack.matched)} {t('matched')} · {format(result.stack.appended)} {t('added')}
      </p>}
      {result.merge && <p data-merge-summary="">
        {format(result.merge.matched)} {t('matched')} · {format(result.merge.unmatched)} {t('unmatched')} · {format(result.merge.unused)} {t(result.merge.unused===1?'unused import row':'unused import rows')}
      </p>}
      {result.slots&&<div className="preview-pages" role="group" aria-label={t('Review proposed values')}>
        <input type="search" aria-label={t('Find row key')} placeholder={t('Find key')} value={search}
          onChange={e=>{setSearch(e.target.value);go(0)}}/>
        <select value={filter} aria-label={t('Filter preview')} onChange={e=>{setFilter(e.target.value);go(0)}}>
          <option value="all">{t('All rows')}</option>
          <option value="missing">{t('Missing values')}</option>
          {result.merge&&<>
            <option value="matched">{t('Matched keys')}</option>
            <option value="unmatched">{t('Unmatched keys')}</option>
            <option value="matchedMissing">{t('Matched rows with missing values')}</option>
          </>}
          {result.replacement&&<>
            <option value="changed">Changed values</option>
            <option value="cleared">Newly missing</option>
            <option value="filled">Filled values</option>
          </>}
        </select>
        <button type="button" aria-label={t('First preview page')} disabled={!view.page} onClick={()=>go(0)}>«</button>
        <button type="button" aria-label={t('Previous preview page')} disabled={!view.page} onClick={()=>go(view.page-1)}>‹</button>
        <span aria-live="polite">{view.total?format(view.page+1)+' / '+format(view.pages):t('No matches')}</span>
        <button type="button" aria-label={t('Next preview page')} disabled={view.page+1>=view.pages} onClick={()=>go(view.page+1)}>›</button>
        <button type="button" aria-label={t('Last preview page')} disabled={view.page+1>=view.pages} onClick={()=>go(view.pages-1)}>»</button>
        <button type="button" disabled={!ready||!view.rows.length}
          onClick={()=>select(rowSlots(view,view.sorted,0,view.rows.length-1))}>{t('Select page')}</button>
        {indices&&<small>{format(view.total)} {t('matches · Apply uses all')} {format(result.count)} {t('rows')}</small>}
      </div>}
      <table aria-busy={!ready} aria-label={t('Preview rows')}>
        <thead>
          <tr>
            <th>{result.groupLabel || t('Key')}</th>
            <th>{result.replacement?t('New')+' · '+result.columns[1]:result.detail?t(result.columns[1]):result.columns[1]}</th>
            {result.replacement&&<th>{t('Current')} · {result.columns[1]}</th>}
            {result.detail && <th>{result.groupLabel?'AGG_COUNT':t('Source rows')}</th>}
            {result.metric && <th>{result.metric}</th>}
            {result.extra?.map((label: string)=><th key={label}>{label}</th>)}
          </tr>
        </thead>
        <tbody data-preview="" data-epoch={epoch} data-rev={rev}>
          {view.rows.map(([key, v], i: number) => (
            <tr
              key={view.indices[i]}
              data-key={key}
              data-members={result.detail ? (view.links[i]?.length || 0) : undefined}
              aria-disabled={!ready || !view.links[i]}
              aria-selected={!!view.links[i]?.some((slot: number) => active.has(slot))}
              onClick={(e) => choose(e, i)}
              onKeyDown={(e) => navigate(e, i)}
              tabIndex={i ? -1 : 0}
            >
              <th scope="row">{key==null?'—':String(key)}</th>
              <td className={v == null ? 'missing' : typeof v}>{v == null ? 'NULL' : String(v)}</td>
              {result.replacement&&<td data-previous="" className="number">{result.replacement.before[view.indices[i]]??'NULL'}</td>}
              {(result.summaries||result.merge?.columns)?.map(({field,values}: OutputField)=>
                <td key={field} className={values[view.indices[i]]==null?'missing':typeof values[view.indices[i]]}>
                  {values[view.indices[i]]==null?'NULL':String(values[view.indices[i]])}
                </td>)}
              {result.detail && <td className="number">{view.links[i]?.length || 0}</td>}
              {result.metric && <td className="number">{result.detail?.[i].value ?? 'NULL'}</td>}
              {result.detail?.[i].extra?.map((v,j: number)=><td key={j} className="number">{v??'NULL'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DataTools(props: DataToolsProps) {
  const {initial,...rest}=props;
  if (typeof initial!=='string') {
    if(initial.type==='save-as')return <DataExport {...rest} initial={initial}/>;
    return <ToolPanel {...rest} initial={initial.type==='merge-source'?'merge':'join'}
      remote={initial.source} presetLayer={initial.layer}/>;
  }
  if(['export','export-selected'].includes(initial))return <DataExport {...rest} initial={initial}/>;
  return <ToolPanel {...rest} initial={initial}/>;


}

function ToolPanel({ remote, presetLayer, initial, stats, client, statement, backToSql, close, openSql, changed }: {
  remote?: string;
  presetLayer?: string;
  initial: string;
  stats: DataToolsStats;
  client: DataToolsClient;
  statement?: string;
  backToSql: boolean;
  close: () => void;
  openSql: (name: string, enabled?: boolean) => void;
  changed: (value: boolean) => void;
}) {
  const t=usePlotText();
  const { epoch } = stats;
  const [tool, setTool] = useState(initial);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tables, setTables] = useState<DataToolsTables[]>([]);
  const [skip,setSkip]=useState<string[]>([]);
  const [source, setSource] = useState('');
  const [predicate, setPredicate] = useState('intersects');
  const [aggregate, setAggregate] = useState(initial==='spatial'?'':'count');
  const [column, setColumn] = useState('');
  const [field, setField] = useState(initial === 'join' ? 'SC' : initial === 'spatial' ? spatialMethods.dissolve[0] : '');
  const [expression, setExpression] = useState('');
  const [settings, setSettings] = useState<DataToolsSettings>(specialDefaults as DataToolsSettings);
  const [customTarget, setTarget]=useState<{kind:string;digits:string;position:string} | null>(null);
  const [savedTarget,setSavedTarget]=useState('');
  const resultTime=stats.time??stats.theme?.time;
  function assignTo(name: string){
    setSavedTarget(name);
    setResult(null);
    setTyped('');
    setError('');
  }
  const [typed,setTyped]=useState('');
  const single=tool==='calculate'&&!allTimes(settings);
  const existing=tool==='calculate'&&(single||groupOutput(settings.mode))?savedTarget:'';
  const resultGroup=groupOutput(settings.mode)&&resultTime?.groups.find((g: DataToolsGroupItem)=>g.name===existing);
  const mismatch=existing&&!resultGroup&&allTimes(settings);
  const target=single&&!existing?customTarget:null;
  function chooseTarget(value: {kind:string;digits:string;position:string} | null){
    setTarget(value);
    setResult(null);
    setError('');
  }
  let calculated = expression, warning = '';
  if(tool==='calculate'&&settings.mode==='date'){
    const {dateColumn,dateFormat,datePart}=settings;
    calculated=dateColumn&&datePart?dateFormula(dateColumn,dateFormat,datePart):'';
  }
  const rates=tool==='calculate' && ['rates','lag'].includes(settings.mode);
  if (tool==='calculate' && !rates && !['expression','date'].includes(settings.mode)) {
    try {
      calculatorOptions(settings);
      calculated=settings.op;
    }
    catch (e) { warning = errorMessage(e); calculated = ''; }
  }
  function update(next: Partial<DataToolsSettings>) {
    if(resultGroup&&!groupOutput(next.mode))assignTo('');
    if(settings.mode==='date'&&next.mode==='expression')setExpression(calculated);
    if (next.mode==='rates' && next.x && next.y && (!field.trim() || (rates && field===rateFields[settings.op as keyof typeof rateFields])))
      setField(rateFields[next.op as keyof typeof rateFields]);
    if (next.mode==='lag' && next.x && (!field.trim() || field===rateFields[settings.op as keyof typeof rateFields] || field==='W_'+settings.x))
      setField('W_'+next.x);
    setResult(null);
    setError('');
    setSettings(next as DataToolsSettings);
  }
  const [rename, setRename] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<DataToolsResult | null>(null);
  const generation = useRef(0);
  const viewport = useRef<HTMLElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const data = tool === 'data';
  const merging = tool === 'merge';
  const localDatabase=['sqlite','gpkg','kml'].includes(remote??'');
  const csvOnly=remote==='csv';
  const [csvFile,setCsvFile]=useState<File | null>(null);
  const [connection,setConnection]=useState(localDatabase||csvOnly?null:remote);
  const [importLabel,setImportLabel]=useState('');
  const [mergePlan,setMergePlan] = useState<DataToolsMergePlan | null>(null);
  const [database,setDatabase]=useState<DataToolsDatabase | null>(null);
  const join = tool === 'join';
  const [metrics,setMetrics]=useState<import('./SpatialJoin.tsx').JoinMetric[]>([]);
  const [recordOrder,setRecordOrder]=useState(false);
  const mixed=join&&aggregate==='mixed';
  const layer = tool === 'layer';
  const spatial = tool === 'spatial';
  const [method, setMethod] = useState('dissolve');
  const [group, setGroup] = useState('');
  const [units, setUnits] = useState('');
  const [distance, setDistance] = useState('0.01');
  const overlay = spatial && !['dissolve', 'buffer'].includes(method);
  const groupTable = tool === 'group';
  const grouped = groupTable || (spatial && method === 'dissolve');
  const [extra, setExtra] = useState<string[]>([]);
  const [groupFields,setGroupFields]=useState<string[]>([]);
  const [groupPreset,setGroupPreset]=useState<DataToolsGroupPreset | null>(null);
  function pickGroupFields(fields: string[]){
    setGroupFields(fields);
    setResult(null);
    setError('');
  }
  function chooseKey(key: string){
    setGroup(key);
    pickGroupFields(groupFields.filter(f=>f!==key));
  }
  const relation = join || (spatial && method === 'aggregate');
  const allLayers = stats.project?.layers || [];
  const projectLayers = allLayers.filter((l: DataToolsAllLayerItem) => !l.active);
  function changeMethod(id: string) {
    if (id === method) return;
    const nextName = spatialMethods[id as keyof typeof spatialMethods][0];
    if (!field || field === spatialMethods[method as keyof typeof spatialMethods][0]) setField(nextName);
    if(!aggregate&&id!=='dissolve')setAggregate('count');
    setMethod(id);
    setResult(null);
    setError('');
  }
  function sourceLabel(table: DataToolsTable) {
    if(table.name==='overlay'&&importLabel)return importLabel+' (overlay)';
    if (table.name === 'geoda') return stats.name + ' (geoda)';
    if (/^layer_\d+$/.test(table.name)) {
      const layer = projectLayers[Number(table.name.slice(6)) - 1];
      if (layer) return layer.name + ' (' + table.name + ')';
    }
    return table.name;
  }
  const choices = merging ? tables.filter(t=>t.name!=='geoda') : join || overlay ? tables.filter((t) => t.spatial && (!join||t.name!=='geoda')) : tables;
  const main = tables.find((t) => t.name === 'geoda');
  const active =
    choices.find((t) => t.name === source) ??
    (join || overlay ? choices.find((t) => t.name !== 'geoda') : null) ??
    choices[0];
  const pointAssign=join && main?.geometryType==='Point' && /Polygon$/.test(active?.geometryType);
  const areaCount=join && /Polygon$/.test(main?.geometryType??"") && active?.geometryType==='Point';
  function setJoinOperation(next: string) {
    setAggregate(next);
    if (!join) return;
    if (!field || ['SA','SC','JoinResult'].includes(field))
      setField(next==='assign'?'SA':next==='count'?'SC':'JoinResult');
    if (next==='assign') setPredicate('within');
    if (aggregate==='assign' && next!=='assign') setPredicate('intersects');
  }
  useLayoutEffect(()=>{
    if (!join || !active) return;
    setExtra([]);
    setColumn('');
    setRecordOrder(false);
    setMetrics([]);
    if (pointAssign) setJoinOperation('assign');
    else if (aggregate==='assign' || areaCount) {
      setJoinOperation('count');
      setPredicate(areaCount?'contains':'intersects');
    }
  },[join,active?.name,pointAssign,areaCount]);
  const merge:MergeConfig|null = merging && active && main
    ? (mergePlan?.source===active ? mergePlan.config : initialMerge(main,active)) : null;
  function updateMerge(config: MergeConfig) {
    setMergePlan({source:active!,config});
    setResult(null);
    setError('');
  }
  const projectLayer = !active || active.managed ? null : active.name === 'geoda'
    ? allLayers.find((l: DataToolsAllLayerItem) => l.active)
    : projectLayers[Number(active?.name.slice(6)) - 1];
  const numeric = (grouped ? main : active)?.columns.filter((c: ToolColumn) => c.numeric) ?? [];
  const groupOptions=numeric.map((c: DataToolsNumericItem)=>c.name).filter((f: string)=>f!==group);
  const measures=groupFields.filter(f=>groupOptions.includes(f));
  const variable = grouped?measures[0]:numeric.find((c: DataToolsNumericItem) => c.name === column)?.name ?? numeric[0]?.name;
  const ready = !busy && tables.length > 0;
  const byOrder=join&&aggregate==='assign'&&recordOrder;
  const problems=invalidNames(metrics,main?.columns||[]);
  const nonPolygon=spatial&&grouped&&!!main&&!/Polygon$/.test(main.geometryType);
  const canPreview =
    !nonPolygon&&!mismatch&&(!grouped||!!aggregate)&&
    !data && !database && ready && (merging ? !!main && !!merge?.fields.length && (merge.mode==='order'||!!merge.currentKey&&!!merge.importKey) && !fieldProblem(main,merge) && (!merge!.stack||!!merge.name?.trim()) : mixed ? metrics.length>0&&!problems.some(Boolean) : groupTable || !!existing || !!field.trim()) &&
    (!(join || overlay) || !!active) &&
    (!grouped || aggregate==='count' || measures.length<=510) &&
    (!(relation || grouped) || aggregate === 'count' || byOrder || !!variable) &&
    (!(spatial && method === 'buffer') || (Number.isFinite(+distance) && +distance !== 0)) &&
    (!layer || statement) &&
    (tool !== 'calculate' || (settings.mode==='date' ? settings.dateColumn||settings.dateConstant.trim() : rates ? settings.x && (settings.mode==='lag' ? settings.name : settings.y && (!settings.op.startsWith('spatial') || stats.project?.weightNames?.includes(settings.name))) : calculated.trim()));
  const request = (payload: LegacyRecord) => client.sql({ epoch, op: 'tools', request: payload });
  const fail = (e: Error) => setError(t(e.message || String(e)));

  async function execute(task: (current: () => boolean) => Promise<unknown>) {
    const id = ++generation.current;
    const current = () => id === generation.current;
    setBusy(true);
    setError('');
    try {
      await task(current);
    } catch (e) {
      if (current()) fail((e instanceof Error ? e : Error(String(e))));
    } finally {
      if (current()) setBusy(false);
    }
  }

  async function catalog(current: () => boolean, next?: string) {
    const info = await request({ op: 'catalog' }) as LegacyRecord & DataToolsInfo;
    if (current()) updateCatalog(info as DataToolsInfo, next);
  }

  function updateCatalog(info: DataToolsInfo, next?: string) {
    setTables(info.tables);
    if(grouped&&next==null){
      const cols=info.tables.find((t: DataToolsTableItem)=>t.name==='geoda')?.columns||[];
      setGroup(cols.find((c: DataToolsColItem)=>c.name!=='__geoda_id'&&!c.type.startsWith('GEOMETRY'))?.name||'');
    }
    if (next != null) {
      changed(info.tables.some((t: DataToolsTableItem) => t.name === 'overlay'));
      setSource(next);
      setRename('');
      setConfirm(false);
    }
  }

  useLayoutEffect(() => {
    execute(catalog);
    return () => {
      ++generation.current;
    };
  }, []);

  useLayoutEffect(() => {
    if (result) {
      const box = viewport.current!;
      const offset =
        box.querySelector('.tool-result')!.getBoundingClientRect()!.top - box.getBoundingClientRect().top;
      if (offset > box.clientHeight - 128) box.scrollTop += offset;
    }
  }, [result]);

  function manage(op: string) {
    execute(async (current: () => boolean) => {
      const name = rename.trim();
      const info = await request({ op, table: active.name, name });
      if (current()) updateCatalog(info as DataToolsInfo, op === 'drop' ? 'geoda' : name);
    });
  }

  function editLayer(action: string) {
    if (!projectLayer || busy) return;
    execute(() => client.apply({ epoch, action, index: allLayers.indexOf(projectLayer), value: rename.trim() }));
  }

  async function csvRequest(csv: LegacyRecord) {
    if(!csvFile)throw Error('Choose a CSV file.');
    const files=await spatialFiles([csvFile]);
    return client.sql({epoch,op:'import',files,request:{csv}}) as Promise<LegacyRecord> as ReturnType<React.ComponentProps<typeof MergeCsv>['inspect']>;
  }
  async function acceptCsv(settings: Parameters<React.ComponentProps<typeof MergeCsv>['accept']>[0]){
    try{await csvRequest(settings)}
    catch{throw Error('Check all rows for invalid coordinates or field types.')}
    setCsvFile(null);setDatabase(null);setImportLabel('');setMergePlan(null);setResult(null);
    await execute((current: ()=>boolean)=>catalog(current,'overlay'));
  }

  function upload(input: File[],layer?: string) {
    execute(async (current: () => boolean) => {
      const files = await spatialFiles(input);
      if (!current()) return;
      if(!layer){
        setDatabase(null);
        if(files.length===1&&/\.(gpkg|sqlite|kml)$/i.test(files[0].name)){
          const {layers}=await request({op:'listLayers',files,attributes:merging||data}) as {layers:DataToolsLayerItem[]};
          if(!current())return;
          layer=initialLayer(layers);
          const list=merging||join&&(localDatabase||layers.length>1);
          if(list||layers.length>1){
            if(list&&presetLayer){
              if(!layers.some((l: DataToolsLayerItem)=>l.name===presetLayer&&(l.crs||l.tableOnly)))throw Error('The requested layer is unavailable. Choose a listed layer.');
              layer=presetLayer;
            }
            setDatabase({input,layers,name:layer,list});
            return;
          }
        }
      }
      const imported = await client.sql({ epoch, op: 'import', files, request:{layer} }) as {layer:string};
      if (current()) {
        setDatabase(null);
        setImportLabel(layer||'');
        setMergePlan(null);
        setResult(null);
        await catalog(current, imported.layer);
      }
    });
  }

  function restore(){
    if(!busy&&stats.project?.undoAssignment)
      execute(()=>client.apply({epoch,variable:{action:'restore',field:stats.project.undoAssignment}}));
  }
  function preview() {
    if (!canPreview || busy) return;
    setTyped('');
    const additional = grouped ? (aggregate==='count'?[]:measures.slice(1)) : extra.filter(c=>c!==variable);
    if (groupTable) {
      try {
        const plan=groups({group,aggregate,column:variable,additional,original:true},main!.columns);
        openSql(plan.sql,true);
      } catch (e) { fail((e instanceof Error ? e : Error(String(e)))); }
      return;
    }
    setResult(null);
    execute(async (current: () => boolean) => {
      const name = existing || field.trim();
      async function show(next: DataToolsResult){
        if(existing){
          const prior=await request({op:'calculate',field:existing,expression:quoted(existing),replace:true});
          if(!current())return;
          next.replacement={...reviewReplacement(next.apply,prior),integer:!!next.integer};
        }
        if(current())setResult(next);
      }
      if(resultGroup){
        const options=rates?settings:calculatorOptions(settings,true);
        const spec=groupedCalculation(resultTime,resultGroup,options,settings);
        const output=await client.calculator({epoch,options:spec});
        if(!current())return;
        const {keys,columns}=output;
        if(settings.mode==='special'&&settings.op==='enumerate'){
          const sorted=await enumerate({sourceKeys:keys},stats,client,current);
          const rank=new Map(sorted.keys.map((key: string,i: number)=>[key,i+1]));
          for(const c of columns)c.values=keys.map((key: string)=>rank.get(key));
        }
        if(!current())return;
        const replacement=seriesReview(resultGroup,resultTime,output);
        const preview=toolPreview({...columns[0],keys,sourceKeys:keys},stats.rows);
        const extra=columns.slice(1).flatMap((c: ColumnPreview)=>[t('New')+' · '+c.field,t('Current')+' · '+c.field]);
        const summaries=columns.slice(1).flatMap((c: ColumnPreview,i: number)=>[{...c,field:extra[i*2]},{field:extra[i*2+1],values:c.before}]);
        const labels=resultTime.labels.filter((_: unknown,i: number)=>resultGroup.fields[i]);
        const lagSteps=settings.mode==='lag'?spec.steps?.map((step,i)=>{
          if(!isRecord(step.options)||!isRecord(step.options.params)||typeof step.options.params.x!=='string')
            throw Error('Incomplete lag calculation.');
          return {label:labels[i],settings:{...settings,x:step.options.params.x}};
        }):undefined;
        setResult({...preview,replacement,extra,summaries,lagSteps,seed:typeof options.seed==='number'?options.seed:undefined,apply:{keys,fields:columns}});
        return;
      }
      if (tool==='calculate' && allTimes(settings)) {
        // A grouped shuffle uses one permutation across every period.
        const series=settings.mode==='univariate'&&settings.op==='shuffle'
          ? {...settings,fixedShuffle:true,shuffleSeed:String((calculatorOptions(settings,true) as LegacyRecord).seed)}:settings;
        const next: DataToolsResult|null=await seriesPreview({
          time:stats.time??stats.theme?.time,settings:series,target:name,count:stats.rows,current,
          calculate:({rate,settings})=>rate
            ? client.rates({epoch,settings})
            : client.calculator({epoch,options:calculatorOptions(settings,true)}),
        });
        if(current()&&next&&settings.mode==='lag')
          next.lagSteps=seriesPlan(stats.time??stats.theme?.time,settings,name);
        if (current()) setResult(next);
        return;
      }
      if (rates) {
        const {keys,values}=await client.rates({epoch,settings});
        if (current()){
          const next: DataToolsResult=toolPreview({field:name,keys,values,sourceKeys:keys},stats.rows);
          if(settings.mode==='lag')next.lagSteps=[{settings}];
          await show(next);
        }
        return;
      }
      const params = merging ? merge : spatial
        ? {
            method, name,
            ...(overlay && { table: active.name }),
            ...(grouped && { group: group || undefined, additional, original:true }),
            ...(method === 'buffer' && { distance: +distance, units: units || undefined }),
            ...(relation && { predicate }),
            ...((grouped || relation) && { aggregate, column: aggregate === 'count' ? undefined : variable }),
          }
        : layer
        ? { name, sql: statement }
        : join
        ? {
            field: name,
            table: active.name,
            review:true, predicate, aggregate,
            ...(mixed?{metrics}:byOrder?{recordOrder:true}:aggregate==='count'?{}:
              {column:variable,...(aggregate!=='assign'&&{additional})}),
          }
        : { field: name, expression: calculated, ...(existing&&{replace:true}) };
      let result:LegacyRecord;
      if(tool==='calculate'&&['special','univariate','bivariate','date'].includes(settings.mode)){
        const options: DataToolsOptions=calculatorOptions(settings,true);
        const random=settings.mode==='special'&&settings.op!=='enumerate';
        if(random&&target?.kind==='integer')options.integer=true;
        if(random&&existing)options.targets=[existing];
        const {keys,values,columns}=await client.calculator({epoch,options});
        result={keys,values:columns?.[0].values??values,sourceKeys:keys,field:name,seed:options.seed,integer:columns?.[0].integer};
      }else result = await request({ op: tool, ...params });
      if (tool==='calculate' && settings.op==='enumerate' && current())
        {
          if(!isStringList(result.sourceKeys))throw Error('Missing source keys.');
          result = await enumerate({...result,sourceKeys:result.sourceKeys}, stats, client, current);
        }
      if (!current()) return;
      const multiple=join?fieldsOf(result):undefined;
      const next: DataToolsResult = merging && !merge!.stack ? mergePreview(mergeResult(result),stats.rows)
        : toolPreview(multiple?{...result,...multiple[0]}:result, stats.rows);
      if(typeof result.seed==='number'){next.seed=result.seed;next.integer=result.integer===true}
      if(tool==='calculate')next.profile=calculationProfile(calculationResult(result),settings);
      if (result.stack) {
        next.stack=stackResult(result.stack);
        next.detail=details(result.preview);
        next.metric=next.stack.metrics[0];
        next.extra=next.stack.metrics.slice(1);
      }
      if (multiple) {
        if(!isStringList(result.keys))throw Error('Invalid result keys.');
        next.apply={keys:result.keys,fields:multiple};
        next.summaries=multiple.slice(1);
        next.extra=next.summaries.map((f)=>f.field);
      }
      if (join){
        next.review=reviewJoin(joinResult(result));
        setSkip([]);
      }
      if (join && aggregate==='assign') {
        const {keys,values}=calculationResult(result);
        const unmatched=values.filter((v)=>v===-1).length;
        next.assigned={matched:keys.length-unmatched,unmatched};
      }
      if (spatial) {
        next.detail = details(result.preview);
        if (grouped) {
          next.groupLabel = group || t('Group');
          if (aggregate!=='count') next.extra=additional.map(c=>t(summaries[aggregate as keyof typeof summaries])+' · '+c);
        }
        if (relation||grouped&&aggregate!=='count') next.metric = aggregate === 'count' ? t('Count') : t(summaries[aggregate as keyof typeof summaries]) + ' · ' + variable;
      }
      await show(next);
    });
  }

  const review=result?.replacement;
  const keyed=result?.apply&&'keys' in result.apply?result.apply:undefined;
  const outputs=result?.review&&keyed?(keyed.fields??[keyed]):null;
  const chosen=outputs?.filter((f: DataToolsOutputItem)=>!skip.includes(f.field));
  const needsConfirmation=chosen?.length===0||!!existing&&(!review?.changed||review.field!==existing||existing!==typed);
  const targetProblem=resultProblem(result?.apply,target);
  async function apply() {
    if (!result?.apply || result.stack?.tableOnly || busy || needsConfirmation || targetProblem || result.profile?.emptyDate) return;
    setSaving(true);
    try {
      await execute(async () => {
        function singleField(){
          if(!keyed||keyed.fields)throw Error('Choose one output field.');
          return keyed;
        }
        const edit=outputs&&keyed?.fields?{keys:keyed.keys,fields:chosen}:
          review?.group&&keyed?.fields?seriesEdit(keyed.keys,keyed.fields,review,typed):
          existing?replaceEdit(singleField(),review,typed):
          target?resultEdit(singleField(),target):
          single&&settings.mode==='date'?resultEdit(singleField(),{kind:'integer',position:'first',digits:undefined}):result.apply;
        await client.apply({ epoch, ...edit });
      });
    } finally {
      setSaving(false);
    }
  }

  useLayoutEffect(() => {
    viewport.current!.scrollTop = 0;
  }, [tool]);

  useLayoutEffect(()=>{
    if(result?.replacement)
      viewport.current!.querySelector('#calc-confirm')?.scrollIntoView({block:'center'});
    if(result?.review&&(mixed||result.review.summary?.repeated))
      viewport.current!.querySelector('#join61-review')?.scrollIntoView({block:'nearest'});
  },[result,mixed]);

  const back =
    tool !== initial
      ? () => {
          setTool(initial);
          setResult(null);
          setField('');
          setError('');
        }
      : close;

  if(groupPreset)return <DataExport initial={{...groupPreset,backLabel:groupPreset.stackPlan?"Merge":spatial?"Dissolve":"Aggregate"}} stats={stats} client={client} close={()=>setGroupPreset(null)}/>;
  return (
    <div
      className="sql-workspace tool-workspace"
      id="tools-ready"
      data-ready={ready}
      data-tool={tool}
      onKeyDown={(e) => {
        if (busy) return;
        if (e.key === 'Escape') database?setDatabase(null):back();
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          preview();
        }
      }}
    >
      <header>
        <button
          id="tools-close"
          disabled={saving || (busy && (backToSql || tool !== initial))}
          onClick={back}
        >
          ‹ {t(tool !== initial ? 'Data' : backToSql ? 'SQL' : 'Table')}
        </button>
        <h1>{spatial&&method==='dissolve'?t('Dissolve'):t(titles[tool as keyof typeof titles])}</h1>
        <span title={stats.name}>
          {stats.name} · {format(stats.rows)}
        </span>
      </header>
      {csvFile&&<MergeCsv file={csvFile} t={t} cancel={()=>setCsvFile(null)}
        inspect={settings=>csvRequest({...settings,preview:true})} accept={acceptCsv}/>}
      {connection&&ready&&<TableSource source={connection} epoch={epoch} upload={upload} close={()=>setConnection(null)}/>}
      <section ref={viewport} aria-label={titles[tool as keyof typeof titles]}>
        <fieldset
          disabled={busy}
          className="tool-grid"
          onChange={() => {
            setResult(null);
            setError('');
          }}
        >
          {spatial && (
            <SpatialSettings {...{ method, changeMethod, group, setGroup:chooseKey, distance, setDistance, units, setUnits }}
              columns={main?.columns || []} />
          )}
          {nonPolygon&&<small role="alert" className="tool-wide">{t('Dissolve only works on polygon datasets.')}</small>}
          {groupTable && <label>{t('Select key')}
            <select id="aggregate-group" value={group} onChange={e=>chooseKey(e.target.value)}>
              <option value="">{t('All observations')}</option>
              {main?.columns.filter((c: DataToolsColumnItem)=>!c.type.startsWith('GEOMETRY') && c.name!=='__geoda_id')
                .map((c: DataToolsFilterItem)=><option key={c.name}>{c.name}</option>)}
            </select>
          </label>}
          {(data || join || overlay || merging) && (
            <>
              <label>
                {merging ? t('Select datasource') : join ? t('Join layer') : overlay ? (method === 'clip' ? 'Mask layer' : 'Overlay layer') : 'Table'}
                <select
                  id={merging ? 'merge-source' : join ? 'join-source' : overlay ? 'spatial-source' : 'data-table'}
                  value={active?.name ?? ''}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setConfirm(false);
                    setRename('');
                  }}
                >
                  {join&&!choices.length&&<option value="">{t('Choose another spatial layer…')}</option>}
                  {choices.map((t) => (
                    <option key={t.name} value={t.name}>
                      {sourceLabel(t)} · {format(t.rows)}
                    </option>
                  ))}
                </select>
              </label>
              {join&&ready&&!choices.length&&<small role="status" className="tool-wide">
                {t('Please load another layer using the map window to apply Spatial Join, or open a spatial dataset here.')}
              </small>}
              <div className="tool-open">
                <button
                  id="data-open"
                  onClick={() => file.current?.click()}
                  title={merging?t('Choose a CSV, TSV, database table or spatial dataset'):t('Load a spatial dataset as overlay')}
                >
                  {t(csvOnly?'Open CSV or TSV…':remote==='sqlite'?'Open SQLite…':remote==='gpkg'?'Open GeoPackage…':remote==='kml'?'Open KML…':'Open file…')}
                </button>
                <button id="data-source" onClick={()=>setConnection('postgis')}>{t('Connect to Data Source')}…</button>
                <input
                  id="data-files"
                  type="file"
                  hidden
                  multiple
                  ref={file}
                  accept={csvOnly?'.csv,.tsv':localDatabase?'.'+remote:merging ? '.csv,.tsv,'+vectorFiles : vectorFiles}
                  onChange={(e) => {
                    const input = [...(e.target.files??[])];
                    e.target.value = '';
                    if (input.length){
                      if(localDatabase&&(input.length!==1||!input[0].name.toLowerCase().endsWith('.'+remote)))
                        setError(t(remote==='sqlite'?'Choose a SQLite database.':remote==='kml'?'Choose a KML file.':'Choose a GeoPackage database.'));
                      else if(merging&&input.length===1&&/\.(csv|tsv)$/i.test(input[0].name)&&(csvOnly||showMergeCsv()))
                        setCsvFile(input[0]);
                      else if(csvOnly)setError(t('Choose a CSV or TSV file.'));
                      else upload(input);
                    }
                  }}
                />
              </div>
            </>
          )}
          {database&&<div className="tool-wide" style={{display:'flex',gap:10,alignItems:'center'}}>
            <LayerChoice {...database} accept={()=>upload(database.input,database.name)} choose={name=>setDatabase({...database,name})}/>
            <button id="database45-import" onClick={()=>upload(database.input,database.name)}>{t(database.list?'OK':'Import')}</button>
            <button id="database45-cancel" onClick={()=>setDatabase(null)}>{t('Cancel')}</button>
          </div>}
          {merging && ready && !active && <small className="tool-wide">{t('Open a CSV, TSV or spatial dataset. You can also merge another project layer.')}</small>}
          {merging && main && <MergeSettings key={active?.name??''} main={main} source={active??{name:'',columns:[]}}
            config={merge??initialMerge(main,{name:'',columns:[]})} update={updateMerge} />}
          {data && active && (
            <>
              <div className="tool-wide tool-summary">
                <b>{active.geometryType ?? (active.spatial ? 'Geometry' : 'Attributes')}</b>
                <span>{active.columns.length} columns</span>
                <span>{active.managed ? 'Session table' : 'Project layer'}</span>
              </div>
              {projectLayer && (
                <>
                  <label>
                    New layer name
                    <input id="project-name" value={rename} placeholder={projectLayer.name}
                      onChange={(e) => setRename(e.target.value)} />
                  </label>
                  <div className="tool-open">
                    <button id="project-rename" disabled={!rename.trim() || confirm}
                      onClick={() => editLayer('rename')}>Rename</button>
                    {!projectLayer.active && (
                      <button id="project-activate" disabled={confirm}
                        onClick={() => editLayer('activate')}>Make Active</button>
                    )}
                    <button id="project-remove" disabled={allLayers.length < 2}
                      onClick={() => setConfirm(!confirm)}>{confirm ? 'Cancel' : 'Remove…'}</button>
                  </div>
                  {confirm && (
                    <div className="tool-wide tool-open">
                      Remove {projectLayer.name} from the project?
                      <button id="data-confirm" onClick={() => editLayer('remove')}>Remove</button>
                    </div>
                  )}
                </>
              )}
              {active.managed && (
                <>
                  <label>
                    New table name
                    <input id="data-rename" value={rename} onChange={(e) => setRename(e.target.value)} />
                  </label>
                  <div className="tool-open">
                    <button
                      id="data-save"
                      disabled={!rename.trim() || confirm}
                      onClick={() => manage('rename')}
                    >
                      Rename
                    </button>
                    <button id="data-drop" onClick={() => setConfirm(!confirm)}>
                      {confirm ? 'Cancel' : 'Delete…'}
                    </button>
                  </div>
                  {confirm && (
                    <div className="tool-wide tool-open">
                      Remove {active.name} from this session?
                      <button id="data-confirm" onClick={() => manage('drop')}>
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
              <table className="tool-wide" aria-busy={busy} aria-label="Columns">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Type</th>
                  </tr>
                </thead>
                <tbody data-schema="" data-epoch={epoch} data-rev={stats.rev}>
                  {active.columns.map((c: DataToolsColumnItem) => (
                    <tr key={c.name}>
                      <td>{c.name}</td>
                      <td>{c.type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {relation && (
            <>
              <label>
                {t('Active layer')}
                <select id="join-predicate" value={predicate} onChange={(e) => setPredicate(e.target.value)}>
                  {options(join && aggregate==='assign'?{within:'Within',coveredby:'Covered by'}:predicates,t)}
                </select>
              </label>
            </>
          )}
          {join&&!pointAssign&&<JoinModes aggregate={aggregate} choose={setJoinOperation}/>}
          {join&&!pointAssign&&active&&(mixed||aggregate==='count')&&<JoinList existing={main?.columns||[]} disabled={!mixed} key={active?.name} metrics={metrics} numeric={numeric} problems={problems}
            change={next=>{setMetrics(next);setResult(null);setError('');}}/>}
          {spatial&&grouped&&<label>{t('Output layer')}
            <input id="spatial-name" value={field} onChange={e=>setField(e.target.value)}/>
          </label>}
          {grouped&&<GroupMethod value={aggregate} onChange={setJoinOperation}/>}
          {!mixed&&relation && (
            <>
              <label>
                {t('Operation')}
                <select id="join-aggregate" value={aggregate} onChange={(e) => setJoinOperation(e.target.value)}>
                  {options(join ? {...(pointAssign && {assign:'Spatial Assign'}),...summaries,count:'Spatial Count'} : summaries,t)}
                </select>
              </label>
              {!grouped && <label>
                {t(join && aggregate==='assign'?'ID Variable':'Variable')}
                <select
                  id="join-column"
                  disabled={aggregate === 'count'||byOrder}
                  value={byOrder?'':variable ?? ''}
                  onChange={(e) => setColumn(e.target.value)}
                >
                  {byOrder&&<option value="">{t('Record number')}</option>}
                  {numeric.map((c: DataToolsNumericItem) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>}
            </>
          )}
          {grouped && <AggregateDialog key={group} columns={groupOptions} fields={measures} setFields={pickGroupFields}
            count={aggregate==='count'}/>}
          {join && !['count','assign','mixed'].includes(aggregate) && numeric.length>1 && <label className="tool-wide">
            {t('Additional variables')} · {extra.filter(c=>c!==variable).length} {t("selected")}
            <select multiple id="aggregate-more" size={4} style={{height:86}} value={extra}
              onChange={e=>setExtra(Array.from(e.target.selectedOptions,o=>o.value))}>
              {numeric.filter((c: DataToolsNumericItem)=>c.name!==variable).map((c: DataToolsFilterItem)=><option key={c.name}>{c.name}</option>)}
            </select>
          </label>}
          {join&&!mixed && (
            <>
              {aggregate==='assign'&&/^layer_\d+$/.test(active?.name)&&<label className="tool-wide join61-check">
                <input type="checkbox" id="join61-order" style={{width:14,height:14,margin:0}}
                  checked={recordOrder} onChange={e=>setRecordOrder(e.target.checked)}/>
                {t('Use polygon record order (starts at 0)')}
              </label>}
              <label>
                {t('Target · New field')}
                <input id="join-field" value={field} onChange={(e) => setField(e.target.value)} />
              </label>
              <small className="tool-wide">
                {stats.name} {t(predicates[predicate as keyof typeof predicates]).toLowerCase()} {active?.name}.
                {active?.name === 'geoda' && ' Joining the active layer to itself.'}
                {aggregate==='assign' && t(byOrder?'Record numbers follow the original layer order. Unmatched points receive −1.':'Use a unique integer ID. Unmatched points receive −1.')}
                {!['count','assign'].includes(aggregate) && extra.some(c=>c!==variable) &&
                  t('Also save')+' '+extra.filter(c=>c!==variable).map(c=>aggregate+'_'+c).join(', ')+'.'}
              </small>
            </>
          )}
          {tool === 'calculate' && <Calculator {...{ tables, client, stats, field, setField, expression:calculated, setExpression, settings, update, warning:mismatch?'For an all-period input, choose All Times for the result.':warning, target, chooseTarget, existing, assignTo, restore }} />}
          {spatial && !grouped && (
            <>
              <label>
                {t('Output layer')}
                <input id="spatial-name" value={field} onChange={(e) => setField(e.target.value)} />
              </label>
              {overlay && (
                <small className="tool-wide">
                  {method === 'aggregate' && stats.name + ' ' + predicates[predicate as keyof typeof predicates].toLowerCase() + ' ' + active?.name + '. '}
                  {active?.name === 'geoda' ? 'Using the active layer twice. ' : ''}
                  {method !== 'aggregate' && 'Use a polygon overlay. '}
                  Use the same coordinates for both layers.
                </small>
              )}
            </>
          )}
          {layer && (
            <>
              <label>
                Layer name
                <input
                  id="layer-name"
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                  placeholder="Layer name"
                />
              </label>
              <small>Preview reruns the full query, including rows omitted from the SQL display. Include geometry or a unique source key.</small>
              <pre className="tool-wide">{statement}</pre>
            </>
          )}
        </fieldset>
        {outputs&&<SaveJoin fields={outputs} {...{skip,setSkip,busy}}/>}
        {review&&<ConfirmOverwrite review={review} confirm={typed} setConfirm={setTyped} busy={busy}/>}
        {result && <Preview stats={stats} client={client} result={result} busy={busy} fail={fail} />}
      </section>
      {(error||targetProblem) && (
        <div role="alert" className="tool-error">
          {t((error||targetProblem).replace(/^Error invoking remote method 'table-calculator': Error: /,''))}
        </div>
      )}
      <footer>
        <span role="status">
          {saving
            ? t('Applying…')
            : busy
            ? t('Working…')
            : result
            ? format(result.count) + ' '+t('rows')
            : groupTable ? t('Select a result row to highlight its members.')
            : data
            ? 'DuckDB'
            : t('Preview before applying')}
        </span>
        {!tables.length && !busy ? (
          <button id="tools-retry" onClick={() => execute(catalog)}>
            Retry
          </button>
        ) : grouped ? (
          <>
            <button id={spatial?'tools-preview':'aggregate-run'} disabled={!canPreview} onClick={preview}>{t('Preview')}</button>
            {spatial&&result&&<button id="tools-apply" disabled={!ready} onClick={apply}>{t('Add Layer')}</button>}
            <button id="aggregate-file" disabled={!canPreview} onClick={()=>{
              const plan={aggregate,group,column:variable,additional:aggregate==='count'?[]:measures.slice(1)};
              setGroupPreset(spatial
                ?{filename:field.trim().replace(/\.(?:zip|shp)$/i,''),format:'shp',dissolve:plan}
                :{filename:'Aggregate',format:'csv',groupTable:plan});
            }}>{t(spatial?'Dissolve':'Aggregate')}…</button>
          </>
        ) : data ? (
          <>
            <button id="data-merge" disabled={!ready} onClick={()=>{
              setSource(active?.name || '');
              setTool('merge');
              setMergePlan(null);
            }}>Merge</button>
            <button
              id="data-join"
              disabled={!ready || !active?.spatial}
              onClick={() => {
                setSource(active.name);
                setTool('join');
                setField('SC');
              }}
            >
              Spatial Join
            </button>
            <button
              id="data-sql"
              disabled={!ready || !active}
              onClick={() => openSql(tableQuery(active.name))}
            >
              SQL Editor
            </button>
          </>
        ) : (
          <>
            <button id="tools-preview" disabled={!canPreview} onClick={preview}>
              {t('Preview')}
            </button>
            {merging&&merge?.stack&&result?.stack&&<button id="stack-save" disabled={!canPreview}
              onClick={()=>setGroupPreset({filename:merge.name!.trim(),format:result.stack?.tableOnly?'csv':'geojson',stackPlan:merge,stackRows:result.count})}>
              {t('Save As')}…</button>}
            {!(merging&&merge?.stack&&!main!.spatial)&&<button id="tools-apply" disabled={!ready || !!database || !result || needsConfirmation || !!targetProblem || !!result.profile?.emptyDate} onClick={apply}>
              {merging ? t(merge?.stack?'Add Layer':'Merge') : layer || spatial ? t('Add Layer') : join ? t('Apply') : existing ? t('Replace values') : t('Assign To Target')}
            </button>}
          </>
        )}
      </footer>
    </div>
  );
}
