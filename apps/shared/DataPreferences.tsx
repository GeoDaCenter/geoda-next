import policy from './http-timeout.json';
import React, {useSyncExternalStore} from 'react';

// This value belongs to the local profile, never to the project's field format.
// null keeps the original digits. A column with digits=0 is an explicit override.
export type TableDigits = number | null;
export const defaultDigits = 6;
const key = 'geoda-next.table-digits.v1';

export function readTableDigits(): TableDigits {
  try {
    const value = localStorage.getItem(key);
    if (value === 'raw') return null;
    if (value && /^(?:[0-9]|1[0-5])$/.test(value)) return Number(value);
  } catch {}
  return defaultDigits;
}

export function saveTableDigits(value: TableDigits) {
  try {
    if (value === defaultDigits) localStorage.removeItem(key);
    else if (value === null) localStorage.setItem(key, 'raw');
    else if (Number.isInteger(value) && value >= 0 && value <= 15) localStorage.setItem(key, String(value));
    else throw Error();
  } catch {
    throw Error('Could not save this preference.');
  }
  window.dispatchEvent(new Event(key));
}

function subscribe(change: () => void) {
  const update = (event: StorageEvent) => {
    if (event.key === key || event.key === null) change();
  };
  window.addEventListener('storage', update);
  window.addEventListener(key, change);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(key, change);
  };
}

export function useTableDigits() {
  return useSyncExternalStore(subscribe, readTableDigits, () => defaultDigits);
}

const csvtKey = 'geoda-next.csvt.v1';
export function readCsvt() {
  try { return localStorage.getItem(csvtKey) === '1'; }
  catch { return false; }
}
export function saveCsvt(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(csvtKey, '1');
    else localStorage.removeItem(csvtKey);
  } catch {
    throw Error('Could not save this preference.');
  }
}

const timeoutKey = 'geoda-next.http-timeout.v1';
export const defaultHttpTimeout = policy.defaultSeconds;

export function timeoutSeconds(input: string) {
  const n = Number(input);
  return /^\d+$/.test(input) && Number.isSafeInteger(n) && n <= policy.maxSeconds ? n : null;
}

export function readHttpTimeout() {
  try { return timeoutSeconds(localStorage.getItem(timeoutKey) ?? '') ?? defaultHttpTimeout; }
  catch { return defaultHttpTimeout; }
}

export function saveHttpTimeout(seconds: number) {
  try {
    if (seconds === defaultHttpTimeout) localStorage.removeItem(timeoutKey);
    else if (timeoutSeconds(String(seconds)) !== null) localStorage.setItem(timeoutKey, String(seconds));
    else throw Error();
  } catch {
    throw Error('Could not save this preference.');
  }
}

type TimeoutProps = {
  id: string;
  value: string;
  change: (value: string) => void;
  t: (text: string) => string;
};

export function HttpTimeout({id,value,change,t}: TimeoutProps) {
  return <label style={{display:'flex',alignItems:'center',gap:10,justifyContent:'space-between'}}>
    {t('HTTP timeout (seconds)')}
    <input id={id} type="number" required min={0} max={policy.maxSeconds} step={1} value={value}
      style={{width:106}} title={t('Use 0 for no timeout.')} aria-invalid={timeoutSeconds(value)===null}
      onChange={e=>change(e.target.value)}/>
  </label>;
}

const postgresKey = 'geoda-next.show-postgis-metadata.v1';
export function showPostgisMetadata() {
  try { return localStorage.getItem(postgresKey) === '1'; }
  catch { return false; }
}

export function savePostgisMetadata(show: boolean) {
  try {
    if (show) localStorage.setItem(postgresKey, '1');
    else localStorage.removeItem(postgresKey);
  } catch {
    throw Error('Could not save this preference.');
  }
}

const sqliteKey = 'geoda-next.show-sqlite-metadata.v1';
export function showSqliteMetadata() {
  try { return localStorage.getItem(sqliteKey) === '1'; }
  catch { return false; }
}

export function saveSqliteMetadata(show: boolean) {
  try {
    if (show) localStorage.setItem(sqliteKey, '1');
    else localStorage.removeItem(sqliteKey);
  } catch {
    throw Error('Could not save this preference.');
  }
}

const stopKey = 'geoda-next.auto-weight-stop.v1';
export const defaultStop = 0.0001;

export function stoppingCriterion(text: string) {
  const value = Number(text);
  return value > 0 && value < 1 ? value : null;
}

export function readWeightStop() {
  try { return stoppingCriterion(localStorage.getItem(stopKey) ?? '') ?? defaultStop; }
  catch { return defaultStop; }
}

export function saveWeightStop(stop: number) {
  try {
    if (stop === defaultStop) localStorage.removeItem(stopKey);
    else if (stoppingCriterion(String(stop)) !== null) localStorage.setItem(stopKey, String(stop));
    else throw Error();
  } catch { throw Error('Could not save this preference.'); }
}

type Props = {
  stop: string;
  changeStop: (value: string) => void;
  dateFormats: string;
  changeFormats: (value: string) => void;
  showPostgis: boolean;
  changePostgis: (show: boolean) => void;
  showMetadata: boolean;
  changeMetadata: (show: boolean) => void;
  timeout: string;
  changeTimeout: (value: string) => void;
  csvt: boolean;
  changeCsvt: (enabled: boolean) => void;
  digits: TableDigits;
  change: (value: TableDigits) => void;
  t: (text: string) => string;
};

export function DataPreferences({digits, change, csvt, changeCsvt, timeout, changeTimeout, showPostgis, changePostgis, showMetadata, changeMetadata, dateFormats, changeFormats, stop, changeStop, t}: Props) {
  const example = 123.456789123;
  return <>
    <fieldset>
      <legend>{t('Data Source')}</legend>
      <label>
        {t('Hide PostGIS metadata tables')}
        <input type="checkbox" id="pref-hide-postgis" checked={!showPostgis}
          onChange={e=>changePostgis(!e.target.checked)}/>
      </label>
      <label>
        {t('Hide system tables in SQLite connections')}
        <input type="checkbox" id="pref-hide-sqlite" checked={!showMetadata}
          onChange={e=>changeMetadata(!e.target.checked)}/>
      </label>
      <HttpTimeout id="pref-http-timeout" value={timeout} change={changeTimeout} t={t}/>
      <small>{t('Applies to WFS and GeoJSON requests. Use 0 for no timeout.')}</small>
    </fieldset>
    <fieldset>
    <legend>{t('Table')}</legend>
    <label className="appearance-choice">
      {t('Default displayed decimal places in Table')}
      <select id="pref-digits" value={digits ?? 'raw'}
        onChange={e => change(e.target.value === 'raw' ? null : Number(e.target.value))}>
        {Array.from({length: 16}, (_, n) => <option key={n} value={n}>{n}</option>)}
        <option value="raw">{t('Full precision')}</option>
      </select>
    </label>
    <small>{t('Preview')} · <output id="pref-preview">
      {digits === null ? String(example) : example.toFixed(digits)}
    </output></small>
    <small>{t('Applies to real columns set to Automatic. Editing and exports keep the original values.')}</small>
    <label htmlFor="pref-date-formats">{t('Date/Time formats')}</label>
    <textarea id="pref-date-formats" rows={4} spellCheck={false} value={dateFormats}
      style={{resize:'vertical',font:'12px/1.5 monospace',padding:6}} aria-describedby="pref-date-hint"
      onChange={e=>changeFormats(e.target.value)}/>
    <small id="pref-date-hint">{t('Separate formats with commas. Automatic tries each format in order for every value.')}</small>
    <label>
      {t('Create CSVT when saving CSV file')}
      <input type="checkbox" id="pref-csvt" checked={csvt} onChange={e => changeCsvt(e.target.checked)}/>
    </label>
    <small>{t('Save As bundles the CSV and its field types in one ZIP.')}</small>
  </fieldset>
  <fieldset>
    <legend>{t('Clustering')}</legend>
    <label>
      {t('Stop criterion for auto-weighting')}
      <input id="pref-auto-weight-stop" type="number" step="any" value={stop} required
        aria-invalid={stoppingCriterion(stop)===null} onChange={e=>changeStop(e.target.value)}/>
    </label>
    <small>{t('Stop when the search interval is this narrow. Smaller values allow more trials.')}</small>
  </fieldset>
  </>;
}
