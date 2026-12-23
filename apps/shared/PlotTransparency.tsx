import React, {useSyncExternalStore} from 'react';

const key = 'geoda-next.plot-alpha.v1';
export const defaultPlotAlpha = 50;

function read(): number {
  try {
    const item = localStorage.getItem(key);
    if (item && /^\d{1,3}$/.test(item) && Number(item) <= 255) return Number(item);
  } catch {}
  return defaultPlotAlpha;
}

export function savePlotAlpha(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 255) throw Error('Invalid opacity');
  try {
    if (value === defaultPlotAlpha) localStorage.removeItem(key);
    else localStorage.setItem(key, String(value));
  } catch {
    throw Error('Could not save this preference.');
  }
  window.dispatchEvent(new Event(key));
}

function subscribe(change: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === null || event.key === key) change();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(key, change);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(key, change);
  };
}

export function usePlotAlpha() {
  return useSyncExternalStore(subscribe, read, () => defaultPlotAlpha);
}

type Props = {
  id: string;
  value: number;
  change: (value: number) => void;
  t: (name: string) => string;
};

export function PlotTransparency({id, value, change, t}: Props) {
  const text = (1 - value / 255).toFixed(2);
  return <label>
    {t('Unselected observations')}
    <input id={id} type="range" min={0} max={255} step={1}
      aria-valuetext={text} value={value} onChange={e => change(e.currentTarget.valueAsNumber)}/>
    <output htmlFor={id}>{text}</output>
  </label>;
}
