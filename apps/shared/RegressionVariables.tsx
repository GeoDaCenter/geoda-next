import React, {useState} from 'react';

type Props = {
  columns: string[];
  fields: string[];
  fieldLabel: (field: string) => string;
  move: (fields: string[]) => void;
  t: (label: string) => string;
};

// A released variable goes to the end of the list. Keep this ordering local
// to the dialog. Only the ordered model inputs belong in the saved recipe.
export function RegressionVariables({columns, fields, fieldLabel, move, t}: Props) {
  const [tail, reorder] = useState<string[]>([]);
  const [left, pick] = useState('');
  const [right, choose] = useState('');
  const [y, ...x] = fields;
  const appended = new Set(tail);
  const available = new Set(columns);
  const candidates = [...columns.filter(f => !appended.has(f)), ...tail.filter(f => available.has(f))]
    .filter(f => !fields.includes(f));
  const candidate = candidates.includes(left) ? left : candidates[0];
  const covariate = x.includes(right) ? right : x[0];

  function append(released: string[]) {
    const moved = new Set(released);
    reorder([...tail.filter(f => !moved.has(f)), ...released]);
  }
  function dependent(f: string) {
    if (y) append([y]);
    pick('');
    move([f, ...x]);
  }
  function add(f: string) {
    if (!y) return dependent(f);
    const i = candidates.indexOf(f);
    pick(candidates[i + 1] ?? candidates[i - 1] ?? '');
    move([...fields, f]);
  }
  function drop(f: string) {
    const i = x.indexOf(f);
    append([f]);
    choose(x[i + 1] ?? x[i - 1] ?? '');
    move(fields.filter(v => v !== f));
  }
  function list(items: string[], value: string | undefined, change: (v: string) => void,
                accept: (v: string) => void, label: string, id: string) {
    return <select id={id} aria-label={t(label)} size={10} value={value ?? ''}
      onChange={e => change(e.target.value)}
      onDoubleClick={e => {if (e.target instanceof HTMLOptionElement) accept(e.target.value)}}
      onKeyDown={e => {if (e.key === 'Enter' && value) {e.preventDefault(); accept(value)}}}>
      {items.map(f => <option key={f} value={f}>{fieldLabel(f)}</option>)}
    </select>;
  }
  return <div className="reg-vars">
    <section><label htmlFor="reg-vars">{t('Variables')}</label>
      {list(candidates, candidate, pick, add, 'Variables', 'reg-vars')}</section>
    <div className="reg-arrows">
      <button id="reg-y" title={t('Dependent Variable')} disabled={!candidate}
        onClick={() => candidate && dependent(candidate)}>›</button>
      <button id="reg-add" title={t('Add covariate')} disabled={!y || !candidate}
        onClick={() => candidate && add(candidate)}>›</button>
      <button id="reg-drop" title={t('Remove covariate')} disabled={!covariate}
        onClick={() => covariate && drop(covariate)}>‹</button>
      <button id="reg-all" title={t('Add all')} disabled={!y || !candidate}
        onClick={() => {pick(''); move([...fields, ...candidates])}}>»</button>
      <button id="reg-none" title={t('Remove all')} disabled={!x.length}
        onClick={() => {if (y) {append(x); choose(''); move([y])}}}>«</button>
    </div>
    <section><label htmlFor="reg-dependent">{t('Dependent Variable')}</label>
      <input id="reg-dependent" readOnly value={y ? fieldLabel(y) : ''}/>
      <label htmlFor="reg-x">{t('Covariates')} ({x.length})</label>
      {list(x, covariate, choose, drop, 'Covariates', 'reg-x')}</section>
  </div>;
}
