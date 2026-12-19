import React, { memo, useLayoutEffect, useRef, useState } from 'react';

import { SelectionButton } from './SelectionTool.jsx';
import { SqlEditor } from './SqlEditor.jsx';
import { templates } from './SqlRows.mjs';
import { version } from './sql-client.cjs';

const limit = 100;
// A completed analysis can change columns without changing selection or
// dataset epoch. Keep requests unique across all table remounts.
let sequence = 0;
const format = (value) => value.toLocaleString('en-US');

// Display plot variables and a label beside the key. Keep source column
// indices for both cell access and server-side sorting. Infer a fallback
// label once per dataset so paging past nulls cannot reorder the grid.
function columnOrder({ columns, items, sourceColumns = columns.length }, x, y) {
  let label = columns.indexOf('Dprtmnt');
  if (label < 0) {
    label = columns
      .slice(0, sourceColumns)
      .findIndex((_, i) =>
        items.some(({ key, values }) => typeof values[i] === 'string' && values[i] !== key)
      );
  }
  const metrics = columns.slice(sourceColumns).map((_, i) => sourceColumns + i);
  const first = [...metrics, columns.indexOf(x), columns.indexOf(y), label].filter((i) => i >= 0);
  return [...new Set([...first, ...columns.keys()])];
}

// A brush changes flags but normally leaves the visible attribute values intact.
const Cells = memo(
  function Cells({ values, order, sourceColumns }) {
    return order.map((index) => {
      const value = values[index];
      const diagnostic = index >= sourceColumns;
      const label = diagnostic && typeof value === 'number' ? Number(value.toPrecision(6)) : value;
      return (
        <td
          key={index}
          data-metric={diagnostic ? index - sourceColumns : undefined}
          className={value == null ? 'missing' : typeof value}
          title={String(value ?? 'Missing')}
        >
          {label == null ? '—' : String(label)}
        </td>
      );
    });
  },
  (a, b) => a.order === b.order && a.values.every((v, i) => v === b.values[i])
);

export function Grid({ stats, client }) {
  return <Workspace key={stats.epoch} stats={stats} client={client} />;
}

function Workspace({ stats, client }) {
  const [open, setOpen] = useState(null);
  const [signal, setSignal] = useState(null);
  useLayoutEffect(() => {
    if (!client.apply) return;
    function launch(id) {
      if (['data','calculate','join','spatial','sql'].includes(id)) {
        setSignal(null);
        setOpen(id);
      } else if (['tool','indicator','subset','invert','clear'].includes(id)) {
        setOpen(null);
        setSignal({id});
      }
    }
    const listen = e => launch(e.detail);
    window.addEventListener('geoda-selection', listen);
    const unsubscribe = window.geoTable?.onTool?.(launch);
    return () => {
      window.removeEventListener('geoda-selection', listen);
      unsubscribe?.();
    };
  }, []);
  const [sql, setSql] = useState(templates.all[1]);
  const firstPage = React.useMemo(() => ({ start: 0, sort: null, desc: false }), [stats.analysisId]);
  const [page, setPage] = useState(null);
  const state = page?.firstPage === firstPage ? page.query : firstPage;
  const setState = (query) => setPage({ firstPage, query });
  if (open)
    return (
      <SqlEditor
        key={open + version(stats.epoch, stats.project?.layers || [])}
        stats={stats}
        client={client}
        sql={sql}
        change={setSql}
        initialTool={open}
        close={() => setOpen(null)}
      />
    );
  return (
    <PageGrid
      key={stats.analysisId}
      stats={stats}
      client={client}
      signal={signal}
      consume={setSignal}
      query={state}
      setQuery={setState}
      edit={client.sql ? setOpen : null}
    />
  );
}

function PageGrid({ stats, client, query, setQuery, edit, signal, consume }) {
  const { epoch, rev, rows, selected, name, x, y } = stats;
  const { start, sort, desc } = query;
  const [page, setPage] = useState(null);
  const displayed = useRef(null);
  const anchor = useRef(null);
  const viewport = useRef(null);

  useLayoutEffect(() => {
    anchor.current = null;
    viewport.current.scrollTop = 0;
  }, [query]);

  // Only the current page, in the requested order and revision, can issue row
  // commands. Keep the last page visible during continuous brush previews.
  useLayoutEffect(() => {
    const request = ++sequence;
    const cached = displayed.current?.query === query ? displayed.current : null;
    const unsubscribe = client.onPage((next) => {
      if (next.epoch !== epoch || next.rev !== rev || next.request !== request || next.start !== start)
        return;
      let updated;
      if (cached) {
        if (next.flags?.length !== cached.items.length) return;
        const items = cached.items.map((item, i) => ({ ...item, selected: next.flags[i] }));
        updated = { ...cached, rev, request, items };
      } else {
        updated = { ...next, query };
      }
      displayed.current = updated;
      setPage(updated);
    });
    if (cached)
      client.send({ op: 'flags', epoch, request, start, keys: cached.items.map((item) => item.key) });
    else client.send({ op: 'page', epoch, request, limit, ...query });
    return unsubscribe;
  }, [epoch, rev, query, x, y]);

  const ready = page?.rev === rev && page.query === query;
  const columns = page?.columns ?? [];
  const sourceColumns = page?.sourceColumns ?? columns.length;
  const orderIds = React.useMemo(() => (page ? columnOrder(page, x, y) : []), [page?.columns, x, y]);
  const items = page?.items ?? [];
  const onPage = items.filter((item) => item.selected).length;

  function order(column) {
    if (column === sort && desc) column = null;
    setQuery({ start: 0, sort: column, desc: column !== null && column === sort });
  }
  function changePage(offset) {
    setQuery({ ...query, start: offset });
  }
  function choose(event, index) {
    if (!ready) return;
    const multiple = event.ctrlKey || event.metaKey;
    const range = event.shiftKey && anchor.current !== null;
    if (!range) anchor.current = index;
    const mode = event.altKey ? 'subtract' : multiple ? (event.shiftKey ? 'add' : 'toggle') : 'replace';
    const keys = items
      .slice(Math.min(index, anchor.current), Math.max(index, anchor.current) + 1)
      .map((item) => item.key);
    client.send({ op: 'rows', epoch, base: page.rev, mode, keys });
  }
  function navigate(event, index) {
    const row = event.currentTarget;
    if (event.key === 'ArrowDown') row.nextElementSibling?.focus();
    else if (event.key === 'ArrowUp') row.previousElementSibling?.focus();
    else if (event.key === 'Enter' || event.key === ' ') choose(event, index);
    else return;
    event.preventDefault();
  }
  function showSelected() {
    viewport.current.querySelector('tr[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  }

  return (
    <>
      <header className="grid-heading">
        <h1 title={name}>{name}</h1>
        {edit && (
          <div className="grid-tools" role="group" aria-label="Table tools">
            {client.apply && (
              <>
                <button
                  id="data-toggle"
                  title="Data Manager"
                  aria-label="Data Manager"
                  onClick={() => edit('data')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <ellipse cx="10" cy="5" rx="7" ry="3" />
                    <path d="M3 5v10a7 3 0 0 0 14 0V5 M3 10a7 3 0 0 0 14 0" />
                  </svg>
                  <span>Data</span>
                </button>
                <SelectionButton {...{stats, client, viewport, signal, consume}} />
                <button
                  id="calculator-toggle"
                  title="Calculator"
                  aria-label="Calculator"
                  onClick={() => edit('calculate')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <rect x="3" y="2" width="14" height="16" rx="2" />
                    <path d="M6 6h8 M6 10h1m3 0h.1m3 0h1M6 14h1m3 0h.1m3 0h1" />
                  </svg>
                  <span>Calculator</span>
                </button>
                <button
                  id="join-toggle"
                  title="Spatial Join"
                  aria-label="Spatial Join"
                  onClick={() => edit('join')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="7" cy="10" r="6" />
                    <circle cx="13" cy="10" r="6" />
                  </svg>
                  <span>Spatial Join</span>
                </button>
                <button
                  id="spatial-toggle"
                  title="Spatial Tools"
                  aria-label="Spatial Tools"
                  onClick={() => edit('spatial')}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M2 7 10 3 18 7 10 11Z M2 11 10 15 18 11 M2 15 10 19 18 15" />
                  </svg>
                  <span>Spatial Tools</span>
                </button>
              </>
            )}
            <button id="sql-toggle" title="SQL Editor" onClick={() => edit('sql')}>
              SQL
            </button>
          </div>
        )}
        <div role="status">
          <strong>{format(selected)}</strong> of {format(rows)} selected
        </div>
        <button
          onClick={showSelected}
          disabled={!ready || !onPage}
          title="Scroll to the first selected row on this page"
        >
          {ready ? format(onPage) + ' on page' : 'Updating…'}
        </button>
      </header>
      <section ref={viewport} aria-label="Attribute table">
        <table aria-busy={!ready} aria-label={name}>
          <thead>
            <tr>
              <th scope="col">
                <button id="reset-sort" title="Restore source order" onClick={() => order(null)}>
                  Key ↺
                </button>
              </th>
              {orderIds.map((index) => {
                const field = columns[index];
                return (
                  <th
                    key={field}
                    scope="col"
                    style={index >= sourceColumns ? { color: '#0d665f' } : undefined}
                    aria-sort={sort !== index ? 'none' : desc ? 'descending' : 'ascending'}
                  >
                    <button
                      data-column={field}
                      onClick={() => order(index)}
                      title={(index >= sourceColumns ? 'LISA result · Sort by ' : 'Sort by ') + field}
                    >
                      {field === x || field === y ? <small>{field === x ? 'X' : 'Y'}</small> : null}
                      <span>{field}</span>
                      <i aria-hidden="true">{sort === index ? (desc ? '↓' : '↑') : '↕'}</i>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            data-request={page?.request}
            data-analysis={stats.analysisId}
            data-rev={page?.rev}
            data-epoch={page?.epoch}
            data-start={page?.start}
          >
            {items.map(({ key, values, selected }, index) => (
              <tr
                key={key}
                data-key={key}
                aria-selected={selected}
                tabIndex={index === 0 ? 0 : -1}
                onClick={(event) => choose(event, index)}
                onKeyDown={(event) => navigate(event, index)}
              >
                <th scope="row" title={key}>
                  {key}
                </th>
                <Cells values={values} order={orderIds} sourceColumns={sourceColumns} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <footer>
        <div>
          <span className="hint">⌘ toggle · Shift range · ⌥ subtract</span>
          <span className="short-hint">⌘ · ⇧ · ⌥</span>
        </div>
        <nav aria-label="Pagination">
          <button onClick={() => changePage(0)} disabled={!start} aria-label="First page">
            «
          </button>
          <button
            id="prev-page"
            onClick={() => changePage(start - limit)}
            disabled={!start}
            aria-label="Previous page"
          >
            ‹
          </button>
          <span>
            {format(rows ? start + 1 : 0)}–{format(Math.min(start + limit, rows))} of {format(rows)}
          </span>
          <button
            id="next-page"
            onClick={() => changePage(start + limit)}
            disabled={start + limit >= rows}
            aria-label="Next page"
          >
            ›
          </button>
          <button
            onClick={() => changePage(Math.floor((rows - 1) / limit) * limit)}
            disabled={start + limit >= rows}
            aria-label="Last page"
          >
            »
          </button>
        </nav>
      </footer>
    </>
  );
}
