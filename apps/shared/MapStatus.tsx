import React from 'react';
import {mapPan} from './panShortcut.ts';

type Props = {
  keys: readonly (string | number)[];
  selected: ReadonlySet<number>;
  hover: number | null;
  value: string;
  idleDetail?: string;
  hovering: readonly number[];
  neighbors: readonly (readonly number[])[] | undefined;
  t: (label: string) => string;
};

// The graph is already materialized by Rust. Hover changes should never
// trigger another weights query or change the selection in other windows.
export function MapStatus({keys, selected, hover, hovering, value, idleDetail, neighbors, t}: Props) {
  const focus = (hovering.length > 1 ? null : hover) ?? (selected.size === 1 ? selected.values().next().value : undefined);
  const adjacent = focus == null ? undefined : neighbors?.[focus];
  const detail = adjacent && focus != null
    ? [t('Observation') + ' ' + keys[focus], t('Neighbor count') + ' ' + adjacent.length,
        adjacent.slice(0, 20).map(i => keys[i]).join(', ') + (adjacent.length > 20 ? '…' : '')]
    : hovering.length > 1
      ? [t('Hover') + ' ' + hovering.slice(0,3).map(i => '#' + (i+1)).join(', ') + (hovering.length > 3 ? '…' : '')]
    : hover == null ? [] : [t('Hover') + ' #' + (hover + 1), String(keys[hover]), value];
  const text = detail.filter(Boolean).join(' · ');
  return <footer className="map-status" data-map-status="">
    <span>{t('Observations')} {keys.length.toLocaleString()}</span>
    {selected.size > 0 && <span>{t('Selected')} {selected.size.toLocaleString()}</span>}
    {text ? <span data-map-hover="" title={text}>{text}</span>
      : <span className="pan-tip">{idleDetail??t(mapPan.tip)}</span>}
  </footer>;
}
