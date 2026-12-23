import React, {useLayoutEffect, useRef} from 'react';

type Props = {
  count: number, total: number,
  t: (label: string) => string,
  accept: () => void, cancel: () => void
};

export function MoranIsolates({count, total, t, accept, cancel}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const dialog = ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} data-moran-isolates={count} aria-label={t('Exclude isolates')}
    style={{maxWidth:'min(410px,90vw)',border:'1px solid #9aafbf',borderRadius:10,padding:18}}
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();cancel()}}>
    <strong>{t('Warning')} · {count} / {total} {t('without neighbors')}</strong>
    <p>{t('Continue without these observations?')}</p>
    <p>{t('The table and weights will stay unchanged.')}</p>
    <div style={{display:'flex',gap:8,justifyContent:'end'}}>
      <button type="button" autoFocus data-exclude="no" onClick={cancel}>{t('No')}</button>
      <button type="button" className="mor-primary" data-exclude="yes" onClick={accept}>{t('Yes')}</button>
    </div>
  </dialog>;
}
