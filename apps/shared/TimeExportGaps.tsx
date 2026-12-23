import React from 'react';

type Props = {
  gaps: readonly { group: string; periods: readonly string[] }[];
  t: (label: string) => string;
};

export function TimeExportGaps({gaps, t}: Props) {
  if (!gaps.length) return null;
  return <details data-time-gaps="" style={{fontSize: 13, minWidth: 0, overflowWrap: 'anywhere'}}>
    <summary style={{cursor: 'pointer'}}>{t('Groups with missing periods')} ({gaps.length})</summary>
    <p style={{margin: '6px 0'}}>{t('These periods will be blank for every observation.')}</p>
    <ul style={{margin: 0, paddingInlineStart: 20, maxHeight: 96, overflow: 'auto'}}>
      {gaps.map(({group, periods}) =>
        <li key={group}><strong>{group}</strong> · {periods.join(', ')}</li>)}
    </ul>
  </details>;
}
