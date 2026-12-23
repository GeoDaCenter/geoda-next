import React from 'react';

type Input = { source: 'fields' | 'mds' | 'points', transform: string };

const labels = {
  fields: 'Distance uses the input fields’ units. Use the same units for all fields.',
  metres: 'Distance in projected metres',
  mds: 'Distance in MDS score units',
  transformed: 'Distance in transformed coordinate units',
};

export function distanceUnits({source,transform}:Input):keyof typeof labels {
  if (transform !== 'raw' && transform !== 'demean') return 'transformed';
  return source === 'points' ? 'metres' : source;
}

export function DistanceHint({input, zero, t}: {input: Input, zero: boolean, t: (label: string) => string}) {
  const units = distanceUnits(input);
  return <small data-distance-units={units}>
    {t(labels[units])}
    {zero && <strong data-zero-distance=""> {t('At ε = 0, only identical input positions count as neighbors.')}</strong>}
  </small>;
}
