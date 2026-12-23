import React from 'react';

type Entry = {id: number, title: string, minimized: boolean};
type Props = {
  entries: Entry[],
  t: (label: string) => string,
  activate: (id: number) => void
};

export function WindowList({entries, t, activate}: Props) {
  return <>{entries.map(({id, title, minimized}) =>
    <button key={id} type="button" data-command={'window-'+id} onClick={()=>activate(id)}
      style={{maxWidth:'min(440px,80vw)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}
      title={title}>
      {minimized && <span>{t('Minimized')} · </span>}{title}
    </button>
  )}</>;
}
