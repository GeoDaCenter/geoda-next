import React from 'react';

type Alpha = [number, number];
type Props = {
  profile?: boolean;
  value: Readonly<Alpha>;
  change: (value: Alpha) => void;
  t: (label: string) => string;
};

export function SelectionTransparency({value, change, t, profile = false}: Props) {
  const slider = (i: 0 | 1, label: string) => {
    const id = (profile ? 'pref-' : '') + (i === 0 ? 'map-selected-alpha' : 'map-unselected-alpha');
    // Match the classic control. Right means opaque, the readout is transparency.
    const text = (1 - value[i] / 255).toFixed(2);
    return <label>
      {t(label)}
      <input type="range" id={id} min={0} max={255} step={1} value={value[i]}
        aria-valuetext={text} onChange={e => {
          const pair: Alpha = [...value];
          pair[i] = e.currentTarget.valueAsNumber;
          change(pair);
        }}/>
      <output htmlFor={id}>{text}</output>
    </label>;
  };
  if (profile) return <fieldset className="profile-transparency">
    <legend>{t('Map selection transparency')}</legend>
    {slider(0, 'Selected features')}
    {slider(1, 'Unselected features')}
    <small>{t('Maps without their own selection settings use these values.')}</small>
  </fieldset>;
  return <details className="selection-transparency">
    <summary>{t('Selection transparency')}</summary>
    {slider(0, 'Selected features')}
    {slider(1, 'Unselected features')}
  </details>;
}
