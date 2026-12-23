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

type Props = {
  csvt: boolean;
  changeCsvt: (enabled: boolean) => void;
  digits: TableDigits;
  change: (value: TableDigits) => void;
  t: (text: string) => string;
};

export function DataPreferences({digits, change, csvt, changeCsvt, t}: Props) {
  const example = 123.456789123;
  return <fieldset>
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
    <label>
      {t('Create CSVT when saving CSV file')}
      <input type="checkbox" id="pref-csvt" checked={csvt} onChange={e => changeCsvt(e.target.checked)}/>
    </label>
    <small>{t('Save As bundles the CSV and its field types in one ZIP.')}</small>
  </fieldset>;
}
