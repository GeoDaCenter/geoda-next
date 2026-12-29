type ClusterProps = React.ComponentProps<typeof ClusterView>;
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ClusterView } from '../../apps/shared/Models.tsx';

type RenderClusterSample = ClusterProps['data'] & {
  columns: {x: number[]; y: number[]};
};


// Project the same two feature columns into a local degree box for a display-only
// stress layer. The clustering input remains the original unscaled CSV.
export async function renderCluster(result: ClusterProps["result"], sample: RenderClusterSample) {
  const start = performance.now();
  const data = {
    ...sample,
    geometry: sample.columns.x.map((x: number, i: number) => ({
      type: 'Point' as const,
      coordinates: [x / 2 ** 24, sample.columns.y[i] / 2 ** 24],
    })),
  };
  const app = document.getElementById('app')!;
  const root = createRoot(app!);
  let selection: number[] = [];
  const render = () =>
    flushSync(() =>
      root.render(
        <ClusterView
          result={result}
          data={data}
          selected={new Set(selection)}
          onSelect={(slots) => {
            selection = slots;
          }}
        />
      )
    );
  render();
  const map = app.querySelector<HTMLCanvasElement>('canvas#model-chart');
  const paths = app.querySelectorAll('.md-tree path');
  if (!map || paths.length !== 318 || app.querySelectorAll('*').length > 1000)
    throw Error('Dense Ward DOM is not bounded');
  const selectedCount = Number(paths[paths.length - 1].textContent.split(' ')[0]);
  paths[paths.length - 1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
  if (!selection.length || new Set(selection).size !== selectedCount)
    throw Error('Ward branch lost row keys');
  render();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const ctx = map.getContext('2d')!;
  const pixels = ctx.getImageData(0, 0, map.width, map.height).data;
  if (
    !pixels.some(
      (r, i) => i % 4 === 0 && r >= 250 && pixels[i + 1] >= 96 && pixels[i + 1] <= 112 && pixels[i + 2] < 42
    )
  )
    throw Error('Ward highlight missing from cluster map');
  const evidence = {
    paths: paths.length,
    slots: Number(map.dataset.slots),
    selected: selection.length,
    map: map.localName,
    ms: performance.now() - start,
  };
  root.unmount();
  return evidence;
}
