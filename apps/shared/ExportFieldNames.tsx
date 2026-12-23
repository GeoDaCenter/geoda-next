import React, {useEffect, useRef, useState} from 'react';

type Alias = [source: string, output: string];
type Props = {
  fields: string[];
  initial: Alias[];
  suggest: (names: string[]) => string[];
  check: (names: string[], aliases: Alias[]) => string[];
  apply: (aliases: Alias[]) => void;
  close: () => void;
  t: (key: string) => string;
};

export function ExportFieldNames({fields, initial, suggest, check, apply, close, t}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [changes, set] = useState(new Map(initial));
  const defaults = suggest(fields);
  const [search, filter] = useState('');
  const needle = search.trim().toLowerCase();
  const aliases = Array.from(changes.entries());
  const outputs = fields.map((f,i) => changes.get(f) ?? defaults[i]!);
  let error = '';
  const conflicts = new Set<string>();
  try { check(fields, aliases); } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    if (e instanceof Error && 'fields' in e && Array.isArray(e.fields)) {
      for (const name of e.fields) conflicts.add(name);
    }
  }
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} id="export-fields" aria-labelledby="export-fields-heading"
    onCancel={close} onKeyDown={e => {
      e.stopPropagation();
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        if (e.target.type !== 'search' && !error) apply(aliases);
      }
    }} style={{width:'min(520px, 88vw)', background:'Canvas', color:'CanvasText',
      border:'1px solid #8595a5', borderRadius:8}}>
    <style>{`
      #export-fields button{border:1px solid #8194a8;border-radius:5px;padding:5px 14px;color:inherit;background:transparent}
      #export-fields #export-fields-ok:enabled{background:#05786f;color:white;border-color:#05786f}
      #export-fields #export-fields-ok:disabled{opacity:.45}
      #export-fields input{font:inherit;padding:3px 6px}
      #export-fields input[aria-invalid=true]{outline:2px solid #dd6d2f}
    `}</style>
    <strong id="export-fields-heading">{t('Update Field Name')}</strong>
    <p>{t('These names apply only to the exported DBF. The source table stays unchanged.')}</p>
    <input type="search" autoFocus value={search} style={{width:'100%', marginBottom:8}}
      placeholder={t('Search field names')} aria-label={t('Search field names')} onChange={e => filter(e.target.value)}/>
    <div style={{maxHeight:'41vh', overflow:'auto'}}>
      <table style={{width:'100%', textAlign:'left'}}>
        <thead style={{position:'sticky',top:0,background:'Canvas'}}><tr>
          <th>{t('Current field name')}</th><th>{t('Suggested field name')}</th>
        </tr></thead>
        <tbody>{fields.map((field,i) => {
          const value = outputs[i]!;
          const invalid = conflicts.has(field);
          if (needle && !field.toLowerCase().includes(needle) && !value.toLowerCase().includes(needle)
              && !invalid && !changes.has(field)) return null;
          return <tr key={field}>
            <td style={{overflowWrap:'anywhere'}}>{field}</td>
            <td><input aria-label={field} data-dbf-field={field} value={value} size={16}
              aria-invalid={invalid} maxLength={10}
              style={{fontWeight:value === field ? 400 : 650}}
              onChange={e => {
                const next = new Map(changes);
                if (e.target.value === defaults[i]) next.delete(field);
                else next.set(field, e.target.value);
                set(next);
              }}/></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {error && <p role="alert">{t(error)}</p>}
    <div style={{display:'flex', gap:8, marginTop:12}}>
      <button type="button" onClick={() => {set(new Map());filter('')}}>{t('Reset')}</button>
      <button type="button" style={{marginLeft:'auto'}} onClick={close}>{t('Cancel')}</button>
      <button type="button" id="export-fields-ok" disabled={!!error} onClick={() => apply(aliases)}>{t('OK')}</button>
    </div>
  </dialog>;
}
