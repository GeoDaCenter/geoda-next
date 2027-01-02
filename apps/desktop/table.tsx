import '../shared/displayPreference.ts';
import {usePlotText} from '../shared/locale.tsx';
import React, { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { StandaloneGrid } from '../shared/ShapeTools.tsx';
import { Grid } from '../shared/Grid.tsx';
import {readTablePreview} from '../shared/table-preview.ts';

type TableOptions = {
  pageFlags?: {keys: string[]; flags: boolean[]};
  epoch: number;
  rev: string;
};

type TableMessage = import('../shared/Grid.tsx').GridMessage;

export type TableSnapshot = import('../shared/Grid.tsx').GridStats &
  TableOptions & {
    analysisId: number;
    name: string;
    epoch: number;
    rev: string;
    seq: string;
  };

const client = window.geoTable;
client.onReview(readTablePreview);
// Consume the matching page flags delivered with this exact revision.
// A sort/page change still goes through the regular, validated IPC route.
function pageClient({ epoch, rev, pageFlags }: TableOptions) {
  if (!pageFlags) return client;
  let receive: (page: import('../shared/Grid.tsx').GridNext) => void;
  return {
    // Cached flags only replace the matching page request. Preserve every
    // other table action, including weights, menu commands and exports.
    ...client,
    onPage(callback: (page: import('../shared/Grid.tsx').GridNext) => void) {
      receive = callback;
      return client.onPage(callback);
    },
    send(message: TableMessage) {
      if (
        message.op === 'flags' &&
        message.epoch === epoch &&
        message.keys.length === pageFlags.keys.length &&
        message.keys.every((key: string, i: number) => key === pageFlags.keys[i])
      ) {
        const { start, request } = message;
        receive({ epoch, rev, start, request, flags: pageFlags.flags });
      } else client.send(message);
    },
  };
}

function Table() {
  const [stats, setStats] = useState<TableSnapshot | null>(null);
  const t=usePlotText();
  useLayoutEffect(()=>{
    if(stats)document.title=t('Table')+(stats.analysisId?' · LISA · ':' · ')+stats.name;
  },[t,stats?.name,stats?.analysisId]);
  useLayoutEffect(
    () =>
      client.onStats((next: TableSnapshot) => {
        setStats((prior) => {
          if (
            prior &&
            (BigInt(next.epoch) < BigInt(prior.epoch) ||
              (next.epoch === prior.epoch && BigInt(next.rev) < BigInt(prior.rev)))
          )
            return prior;
          return next;
        });
      }),
    []
  );
  // A merged gesture can return to the same row set without changing the
  // revision. Count that DOM delivery once per published sequence as well.
  useLayoutEffect(() => {
    if (client.verify && stats) {
      const main = document.querySelector('main')!;
      main.dataset.rev = stats.rev;
      main.dataset.seq = stats.seq;
    }
  }, [stats]);
  return stats ? <Grid client={pageClient(stats)} stats={stats} /> : <header>{t('Loading table…')}</header>;
}

// Subscribe before the main process sends the initial did-finish-load snapshot.
const root = createRoot(document.querySelector('main')!);
if(new URLSearchParams(location.search).get('dialog')==='grid'){
  document.body.classList.add('grid-window');
  client.gridInit().then(args=>args&&root.render(<StandaloneGrid {...args as React.ComponentProps<typeof StandaloneGrid>} client={client} close={client.closeGrid}/>));
}else flushSync(() => root.render(<Table />));
