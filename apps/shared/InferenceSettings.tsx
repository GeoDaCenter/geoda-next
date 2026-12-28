import React, {useId, useState} from 'react';

const methods = {
  bonferroni: 'Bonferroni Bound',
  fdr: 'False Discovery Rate',
  alpha: 'Input significance',
} as const;

type Correction = keyof typeof methods;
export type InferenceChange = {threshold: number; correction: Correction};
type InferenceResult = {
  permutations: number;
  inference: Record<Correction, number> & {tested: number; joinPopulation?: number};
};

type Props = {
  result: InferenceResult;
  correction: Correction;
  t: (key: string) => string;
  apply: (change: InferenceChange) => void;
  close: () => void;
} & (
  | {linked: true}
  | {linked: false; ranked: () => void; busy: boolean; error: string}
);

export function InferenceSettings(props: Props) {
  const {t, result: {inference, permutations}, apply, close, linked} = props;
  const [method, choose] = useState<Correction>(props.correction ?? 'alpha');
  const [input, change] = useState(String(inference.alpha));
  const group = useId();
  // Rust computes the bounds at the last applied alpha. An edited draft
  // belongs only to the manual option until the user submits it.
  const manual = method === 'alpha';
  const threshold = manual ? Number(input) : inference.alpha;
  const valid = threshold > 0 && threshold <= 1;
  const busy = linked === false && props.busy;
  const title = t('Inference Settings');

  return (
    <form className="lisa-popup" role="dialog" aria-label={title}
      data-linked-inference={linked ? '' : undefined}
      style={{position:'absolute', inset:0, height:'fit-content', margin:'auto', width:'min(415px,96%)'}}
      onSubmit={event => {
        event.preventDefault();
        if (valid && !busy) apply({threshold, correction: method});
      }}
      onContextMenu={event => event.stopPropagation()}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape' && !busy) close();
      }}>
      <div className="xp-row"><h3>{title} ({permutations} {t('permutations')})</h3></div>
      {linked === false && props.error && <div role="alert">{props.error}</div>}
      {(Object.keys(methods) as Correction[]).map(key => (
        <div className="xp-row" key={key}>
          <label style={{flex:1}}>
            <input type="radio" name={group} checked={key === method} value={key}
              id={linked || key === 'alpha' ? undefined : 'lisa26-' + key}
              disabled={busy} onChange={() => choose(key)} />
            {t(methods[key])}
          </label>
          {key === 'alpha' ? (
            <input aria-label={t(methods.alpha)} id={linked ? undefined : 'lisa26-alpha'}
              type="number" min="0" max="1" step="any" required
              disabled={busy || !manual} value={manual ? input : inference.alpha}
              onChange={event => change(event.target.value)} />
          ) : (
            <output data-bound={key}>{Number(inference[key].toPrecision(6))}</output>
          )}
        </div>
      ))}
      {inference.joinPopulation !== undefined && (
        <small data-join-population={inference.joinPopulation}>
          {t('Correction population')} {inference.joinPopulation} · {t('Zero joins count toward the correction, but are never significant.')}
        </small>
      )}
      {inference.tested === 0
        ? <small role="status" data-no-joins="">{t('No neighboring pairs. There are no pseudo p-values to rank.')}</small>
        : <small>{inference.tested} {t('valid local tests')} · {t('Minimum possible pseudo p-value')} {Number((1 / (permutations + 1)).toPrecision(6))}</small>}
      <div className="xp-row">
        {linked === false && <button type="button" id="lisa46-ranked" disabled={busy || !inference.tested}
          onClick={props.ranked}>{t('Ranked Tests…')}</button>}
        <button className="lisa-main" type="submit" id={linked ? undefined : 'lisa26-apply'}
          disabled={busy || !valid}>{t('OK')}</button>
        <button type="button" id={linked ? undefined : 'lisa26-done'}
          disabled={busy} onClick={close}>{t('Close')}</button>
      </div>
    </form>
  );
}
