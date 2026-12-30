import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React, { useMemo, useState } from 'react';
import { coordinateNames, csvProblem, missingCell } from './shape-input.ts';
import {columnChoices,inputTypes} from './csv-columns.ts';
import {labels,bom,decode} from './text-encoding.ts';

type CsvProps = {
  book?: CsvBook;
  name: string;
  onRead?: (sheet: string) => Promise<LegacyRecord>;
  onCancel: () => void;
  adding?: boolean | 'overlay';
  text?: string;
  prefix?: Uint8Array;
  truncated: boolean;
  onImport: (options: LegacyRecord, preview?: CsvPreview) => void;
};

type CsvBook = {
  sheets: CsvSheetItem[];
  driver: string;
};

type CsvSheetItem = {
  rows: number;
  columns: number;
  name: string;
};

type CsvPreview = {
  file: File;
  dbf?: unknown;
  text: string;
  types: LegacyRecord;
  sheet: string;
};

const separators = [
  [',', 'Comma'],
  ['\t', 'Tab'],
  [';', 'Semicolon'],
  ['|', 'Pipe'],
];

// Only inspect the header and a few preview records from the host's prefix.
// Import always uses the full file and Rust's strict schema validation.
function sample(prefix: string, separator: string) {
  const text = prefix.replace(/^\uFEFF/, '');
  const records = [];
  let fields = [],
    cell = '',
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else if (c !== undefined) cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) {
      fields.push(cell);
      cell = '';
      if (fields.length >= 512) return [];
    } else if (c === '\r' || c === '\n' || c === undefined) {
      if (fields.length || cell) records.push([...fields, cell]);
      if (records.length >= 5) break;
      fields = [];
      cell = '';
    } else cell += c;
  }
  return records;
}

function infer(text: string, delimiter: string) {
  const [header = [], ...rows] = sample(text, delimiter);
  const fields = header.map((h) => h.trim());
  const find = (...names: unknown[]) => fields.find((f) => names.includes(f.toLowerCase())) || '';
  const {x,y} = coordinateNames(fields);
  return {
    delimiter,
    fields,
    rows,
    id: find('code_de', 'id', 'geoid', 'fips'),
    x, y, mode:x && y ? 'points' : 'table', missing:'',
    epsg: 4326,
  };
}

function initial(text: string) {
  return separators.map(([sep]) => infer(text, sep)).sort((a, b) => b.fields.length - a.fields.length)[0];
}

export function CrsOptions() {
  return <>
    <option value="4326">WGS 84 · 4326</option>
    <option value="3857">Web Mercator · 3857</option>
    <option value="3435">NAD83 / Illinois East · ftUS · 3435</option>
    {['N', 'S'].map((letter, i) => (
      <optgroup key={letter} label={'WGS 84 / UTM ' + letter}>
        {Array.from({ length: 60 }, (_, j) => {
          const zone = j + 1,
            code = 32600 + 100 * i + zone;
          return (
            <option value={code} key={code}>
              UTM {zone}
              {letter} · {code}
            </option>
          );
        })}
      </optgroup>
    ))}
  </>;
}

export function CsvDialog(props: CsvProps) {
  if(props.book)return <Workbook {...props as React.ComponentProps<typeof Workbook>}/>;
  return props.prefix?<Encoded {...props} prefix={props.prefix}/>:<Fields {...props as React.ComponentProps<typeof Fields>}/>;
}
function Encoded(props: CsvProps & {prefix: Uint8Array}){
  const t=usePlotText();
  const {prefix,truncated,onImport}=props;
  const [encoding,choose]=useState(()=>bom(prefix)||'utf-8');
  const preview=useMemo(()=>{
    try{return {text:decode(prefix,encoding,truncated)};}
    catch(e){return {text:'',problem:errorMessage(e)};}
  },[prefix,encoding,truncated]);
  return <Fields {...props as React.ComponentProps<typeof Fields>} {...preview} key={encoding}
    encoding={<label className="csv-encoding">{t('Encode')}
      <select id="csv-encoding" value={encoding} onChange={e=>choose(e.target.value)}>
        {Object.entries<string>(labels).map(([id,label])=><option value={id} key={id}>{t(label)}</option>)}
      </select>
      {t(bom(prefix)?'Byte order mark detected.':'Check names and IDs before importing.')}
    </label>}
    onImport={options=>onImport({...options,encoding})}/>;
}
function Workbook({book,name,onRead,onImport,onCancel}: {
  book: CsvBook;
  name: string;
  onRead: (sheet: string) => Promise<LegacyRecord>;
  onImport: (value: LegacyRecord, preview: CsvPreview) => void;
  onCancel: () => void;
}){
  const t=usePlotText();
  const [sheet,choose]=useState(book.sheets.find((s: CsvSheetItem)=>s.rows>0)?.name||book.sheets[0].name);
  const [preview,show]=useState<CsvPreview | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const selected=book.sheets.find((s: CsvSheetItem)=>s.name===sheet)!;
  async function read(){
    wait(true);fail('');
    try{
      const data=await onRead(sheet) as CsvPreview;
      if(data.sheet!==sheet)throw Error('The selected worksheet changed.');
      show(data);
    }catch(e){fail(errorMessage(e)||String(e));}
    finally{wait(false);}
  }
  if(preview)return <Fields name={name+(book.driver==='DBF'?'':' · '+sheet)}
    text={preview.text} preset={preview.types} onImport={opts=>onImport(opts,preview)}
    onBack={book.sheets.length>1?()=>show(null):null} onCancel={onCancel}/>;
  return <div id="workbook65" role="dialog" aria-modal="true" aria-labelledby="workbook65-title"
    onKeyDown={e=>{if(e.key==='Escape'&&!busy)onCancel();}}>
    <style>{`
      #workbook65{position:fixed;inset:0;z-index:5000;display:grid;place-items:center;
        background:#10243e55;-webkit-app-region:no-drag;color:#183850;font:13px/1.5 system-ui}
      #workbook65 fieldset{border:none;background:white;box-shadow:0 10px 45px #14293a40;
        border-radius:11px;padding:20px;width:min(460px,94vw);box-sizing:border-box;overflow:auto;max-height:95vh}
      #workbook65 h2{font-size:17px;overflow-wrap:anywhere;margin:0 0 12px}
      #workbook65 select,#workbook65 button{padding:6px 12px;border-radius:6px;background:white;
        border:1px solid #bacddf;font:inherit;color:inherit}
      #workbook65 select{width:100%;margin:5px 0}
      #workbook65 button{display:inline-flex;width:auto;cursor:pointer;margin-left:7px}
      #workbook65 .actions{display:flex;justify-content:flex-end;align-items:center}
      #workbook65 #sheet65-preview:enabled{background:#076f68;color:white}
      #workbook65 [role=alert]{color:#983115;overflow-wrap:anywhere}
    `}</style>
    <fieldset disabled={busy}>
      <h2 id="workbook65-title">{t('Import')} {book.driver} · {name}</h2>
      <label>{t(book.driver==='DBF'?'Table':'Worksheet')}
        <select id="sheet65-select" value={sheet} onChange={e=>{choose(e.target.value);fail('');}} autoFocus>
          {book.sheets.map((s: CsvSheetItem)=><option key={s.name} value={s.name}>
            {book.driver==='DBF'?name:s.name} · {s.rows.toLocaleString('en-US')} {t('rows')}
          </option>)}
        </select>
      </label>
      <p id="sheet65-info" data-rows={selected.rows} data-columns={selected.columns}>
        {selected.columns} {t('columns')} · {selected.rows.toLocaleString('en-US')} {t('records')}
      </p>
      {book.driver!=='DBF'&&<p>{t('Review the saved cell values and date formats. Formulas are not recalculated.')}</p>}
      {error&&<p role="alert">{error}</p>}
      <div className="actions">
        <button type="button" onClick={onCancel}>{t('Cancel')}</button>
        <button type="button" id="sheet65-preview" disabled={selected.rows<=0} onClick={read}>
          {t(busy?'Reading…':'Preview')}
        </button>
      </div>
    </fieldset>
  </div>;
}
function Fields({ text, name, preset, onBack, onImport, onCancel, encoding, problem, adding }: {
  text: string;
  name: string;
  preset?:LegacyRecord;
  onBack?: (() => void) | null;
  onImport: (value: LegacyRecord) => void;
  onCancel: () => void;
  encoding?:React.ReactNode;
  problem?: string;
  adding?: boolean|'overlay';
}) {
  const t=usePlotText();
  const guess = useMemo(() => preset?infer(text,','):initial(text), [text,preset]);
  const [overrides,setTypes]=useState(preset||{});
  const [options, setOptions] = useState(guess);
  const { fields, rows, x, y, id, delimiter, epsg, mode, missing } = options;
  const {cells,types,error}=columnChoices(options,overrides);
  const invalid = problem||csvProblem(options)||error;
  function update(field: string,value: string | number) {
    const next={...options,[field]:value};
    if (field==='mode') Object.assign(next,value==='points' ? coordinateNames(fields,true) : {x:'',y:''});
    if (field==='x'||field==='y') next.mode=next.x || next.y ? 'points' : 'table';
    setOptions(next);
  }
  const field = (key: 'x'|'y'|'id', label: string, empty: string) => (
    <label>
      {t(label)}
      <select id={'csv-' + key} value={options[key]} onChange={(e) => update(key, e.target.value)}>
        <option value="">{t(empty)}</option>
        {fields.map((name, i) => (
          <option key={i} value={name}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  const submit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!invalid) onImport({ delimiter, x: x || null, y: y || null, id: id || null, epsg: x ? epsg : null, missing:missing.trim() || null, ...(Object.keys(types).length&&{types}) });
  };
  return (
    <div
      className="csv-shade"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <style>{`
        .csv-shade{position:fixed;inset:0;z-index:5000;display:grid;place-items:center;
          background:#10243e55;-webkit-app-region:no-drag;color:#1d3853;font:13px system-ui}
        .csv-sheet{background:white;box-shadow:0 10px 45px #14293a40;border-radius:10px;padding:18px;
          box-sizing:border-box;width:min(760px,96vw);max-height:96vh;overflow:auto}
        .csv-sheet h2{font:650 17px system-ui;margin:0 0 13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .csv-sheet .csv-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:10px}
        .csv-sheet label{display:grid;gap:6px;min-width:0;font:500 12px system-ui}
        .csv-sheet .csv-encoding{display:flex;align-items:center;gap:9px;margin-bottom:11px;flex-wrap:wrap}
        .csv-sheet .csv-mode{display:flex;align-items:center;gap:8px;margin-bottom:12px}
        .csv-sheet .csv-mode button[aria-pressed=true]{background:#dcf0ec;border-color:#198270;color:#07584d}
        .csv-sheet .csv-mode label{display:flex;align-items:center;margin-left:auto}
        .csv-sheet .csv-mode input{width:94px}
        .csv-sheet .csv-preview [data-axis]{background:#d7efed;color:#076760}
        .csv-sheet .csv-preview select{font-size:12px;height:26px;width:128px;max-width:100%}
        .csv-sheet .csv-preview td.csv-null{background:#faf1e3;color:#875523}
        .csv-sheet select,.csv-sheet input{border:1px solid #b3c6d6;border-radius:5px;padding:5px;min-width:0;
          height:31px;font:13px system-ui;background:#fff;color:inherit}
        .csv-sheet .csv-preview{margin:12px 0;overflow:auto;max-height:155px;border:1px solid #d9e2eb;border-radius:5px}
        .csv-sheet table{width:100%;border-collapse:collapse;font:12px system-ui;font-variant-numeric:tabular-nums}
        .csv-sheet td,.csv-sheet th{white-space:nowrap;padding:5px 9px;text-align:left;
          border-bottom:1px solid #e6edf3;max-width:180px;overflow:hidden;text-overflow:ellipsis}
        .csv-sheet th{background:#edf4fa;color:#225372}
        .csv-sheet p{font:12px/1.45 system-ui;color:#54687c;margin:10px 0}
        .csv-sheet p[role=alert]{color:#a83320}
        .csv-sheet .csv-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px}
        .csv-sheet button{display:inline-block;width:auto;height:auto;cursor:pointer;border:1px solid #b3c6d6;
          border-radius:6px;padding:7px 16px;background:white;color:#233c55;font:600 13px system-ui}
        .csv-sheet #csv-import{background:#086c75;color:white;border-color:#086c75}
        .csv-sheet button:disabled{opacity:.4;cursor:default}
      `}</style>
      <form
        className="csv-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-title"
        onSubmit={submit}
      >
        <h2 id="csv-title" title={name}>
          {t(adding?'Add Table Layer':preset?'Import Table':'Import CSV')} · {name}
        </h2>
        {encoding}
        <div className="csv-mode" role="group" aria-label={t('Import as')}>
          <button type="button" id="csv-table" aria-pressed={mode==='table'}
            onClick={()=>update('mode','table')}>{t('Table only')}</button>
          <button type="button" id="csv-points" aria-pressed={mode==='points'}
            onClick={()=>update('mode','points')}>{t('Points from Table')}</button>
          <label>{t('Missing value')}
            <input id="csv-missing" maxLength={128} value={missing} placeholder={t('Blank')}
              onChange={e=>update('missing',e.target.value)}/>
          </label>
        </div>
        <div className="csv-fields">
          <label>
            {t('Separator')}
            <select
              autoFocus
              id="csv-delimiter"
              value={delimiter}
              disabled={!!preset}
              onChange={(e) => {setTypes({});setOptions(infer(text, e.target.value));}}
            >
              {separators.map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          {field('id', 'Unique ID', 'Row number')}
          {field('x', 'X / longitude', 'None')}
          {field('y', 'Y / latitude', 'None')}
          <label>
            {t('Source CRS')}
            <select
              id="csv-epsg"
              value={epsg}
              disabled={!x || !y}
              onChange={(e) => update('epsg', Number(e.target.value))}
            >
              <CrsOptions />
            </select>
          </label>
        </div>
        <div className="csv-preview">
          <table aria-label={t('CSV preview')}>
            <thead>
              <tr>
                {fields.map((f, i) => (
                  <th key={i} data-axis={f===x?'x':f===y?'y':undefined}>
                    {f===x?'X · ':f===y?'Y · ':''}{f}
                  </th>
                ))}
              </tr>
              <tr aria-label={t('Data Type')}>
                {cells.map(({field,guess,selected}: { field: string; guess: string; selected: string },i: number)=><td key={i}>
                  <select data-csv-type={field} aria-label={t('Data Type')+' · '+field} value={selected}
                    disabled={field===id} onChange={e=>setTypes({...overrides,[field]:e.target.value})}>
                    {Object.entries<string>(inputTypes).map(([kind,title])=>
                      <option key={kind} value={kind}>{kind==='auto'&&guess?t('Auto')+' · '+t(guess):t(title)}</option>)}
                  </select>
                </td>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {fields.map((f, j) => {
                    const absent=missingCell(row[j],f===id ? '' : missing);
                    return <td key={j} title={row[j] || t('Missing')} className={absent?'csv-null':undefined}
                      data-axis={f===x?'x':f===y?'y':undefined}>{absent ? '—' : row[j]}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {fields.length} {t('fields')} · {t('Change the type below a column name. Auto checks all records. Blank cells are missing and IDs stay text. Plots need a numeric field.')}
          {' '}{t(x && y
            ? 'Coordinates are transformed to WGS 84. Original columns keep their units.'
            : 'Open without geometry. Add coordinates later with Tools → Shape → Points from Table.')}
        </p>
        {invalid && <p role="alert">{invalid}</p>}
        <div className="csv-actions">
          {onBack&&<button type="button" id="sheet65-back" onClick={onBack}>{t('Change sheet')}</button>}
          <button type="button" id="csv-cancel" onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button type="submit" id="csv-import" disabled={!!invalid}>
            {t('Import')}
          </button>
        </div>
      </form>
    </div>
  );
}
