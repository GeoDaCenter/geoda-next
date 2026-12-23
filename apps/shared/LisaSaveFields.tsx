import React, {useId} from 'react';

type Choice = {field: string; enabled: boolean; caption: string; inputId?: string; maxLength?: number};
type Problem = 'Enter a field name.' | 'Field already exists.' | 'Duplicate field name.';
type Validation = {
  problems: Map<number, Problem>;
  count: number;
  valid: boolean;
};

export function validateLisaFields(choices: readonly Pick<Choice, 'field' | 'enabled'>[],
                                   columns: readonly string[]): Validation {
  const existing = new Set(columns.map(name => name.toLowerCase()));
  const seen = new Map<string, number>();
  const problems = new Map<number, Problem>();
  let count = 0;
  choices.forEach(({enabled, field}, index) => {
    if (!enabled) return;
    count++;
    const name = field.trim().toLowerCase();
    const first = seen.get(name);
    if (!name) problems.set(index, 'Enter a field name.');
    else if (existing.has(name)) problems.set(index, 'Field already exists.');
    else if (first !== undefined) {
      problems.set(first, 'Duplicate field name.');
      problems.set(index, 'Duplicate field name.');
    } else seen.set(name, index);
  });
  return {problems, count, valid: count > 0 && problems.size === 0};
}

type Props = {
  save: Choice[];
  rename: (fields: Choice[]) => void;
  rows: number;
  t: (key: string) => string;
  validation: Validation;
};

export function LisaSaveFields({save, rename, rows, t, validation}: Props) {
  const prefix = useId();
  return <>
    <div className="xp-row" style={{justifyContent:'flex-end'}}>{t('Variable Name')}</div>
    {save.map(({caption, enabled, field, inputId, maxLength}, i) => {
      const edit = (patch: Partial<Choice>) =>
        rename(save.map((value, j) => i === j ? {...value, ...patch} : value));
      const problem = validation.problems.get(i);
      const hint = prefix + '-' + i;
      return <div key={i}>
        <div className="xp-row">
          <label style={{flex:1}}>
            <input type="checkbox" checked={enabled} onChange={e => edit({enabled:e.target.checked})} />
            {t(caption)}
          </label>
          <input type="text" id={inputId} maxLength={maxLength} aria-label={t(caption) + ' · ' + t('Variable Name')}
            aria-invalid={!!problem} aria-describedby={problem ? hint : undefined}
            value={field} disabled={!enabled} onChange={e => edit({field:e.target.value})} />
        </div>
        {problem && <small id={hint} role="alert">{t(problem)}</small>}
      </div>;
    })}
    {!validation.count && <small role="alert">{t('Choose at least one output column.')}</small>}
    <small>{validation.count} / {save.length} {t('fields')} · {rows} {t('rows')} · {t('Existing fields are preserved.')}</small>
  </>;
}
