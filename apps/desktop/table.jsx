import React, { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Grid } from '../shared/Grid.jsx';
const client = window.geoTable;
function Table() {
  const [stats, setStats] = useState(null);
  useLayoutEffect(
    () =>
      client.onStats((next) => {
        document.title = 'Table · ' + next.name;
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
  return stats ? <Grid client={client} key={stats.epoch} stats={stats} /> : <header>Loading table…</header>;
}

// Subscribe before the main process sends the initial did-finish-load snapshot.
const root = createRoot(document.querySelector('main'));
flushSync(() => root.render(<Table />));
