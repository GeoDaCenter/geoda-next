import React, { memo, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

const client = window.geoTable;
const limit = 100;
const format = (value) => value.toLocaleString('en-US');

// Display plot variables and a label beside the key. Keep source column
// indices for both cell access and server-side sorting. Infer a fallback
// label once per dataset so paging past nulls cannot reorder the grid.
function columnOrder({ columns, items }, x, y) {
  let label = columns.indexOf('Dprtmnt');
  if (label < 0) {
    label = columns.findIndex((_, i) =>
      items.some(({ key, values }) => typeof values[i] === 'string' && values[i] !== key)
    );
  }
  const first = [columns.indexOf(x), columns.indexOf(y), label].filter((i) => i >= 0);
  return [...new Set([...first, ...columns.keys()])];
}

// A brush changes flags but normally leaves the visible attribute values intact.
const Cells = memo(
  function Cells({ values, order }) {
    return order.map((index) => {
      const value = values[index];
      return (
        <td
          key={index}
          className={value == null ? 'missing' : typeof value}
          title={String(value ?? 'Missing')}
        >
          {value == null ? '—' : String(value)}
        </td>
      );
    });
  },
  (a, b) => a.order === b.order && a.values.every((v, i) => v === b.values[i])
);

function Grid({ stats }) {
  const { epoch, rev, rows, selected, name, x, y } = stats;
  const [query, setQuery] = useState({ start: 0, sort: null, desc: false });
  const { start, sort, desc } = query;
  const [page, setPage] = useState(null);
  const sequence = useRef(0);
  const displayed = useRef(null);
  const anchor = useRef(null);
  const viewport = useRef(null);

  useLayoutEffect(() => {
    document.title = 'Table · ' + name;
  }, [name]);

  useLayoutEffect(() => {
    anchor.current = null;
    viewport.current.scrollTop = 0;
  }, [query]);

  // Only the current page, in the requested order and revision, can issue row
  // commands. Keep the last page visible during continuous brush previews.
  useLayoutEffect(() => {
    const request = ++sequence.current;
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
        updated = { ...next, query, order: displayed.current?.order ?? columnOrder(next, x, y) };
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
      <header>
        <h1 title={name}>{name}</h1>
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
              {page?.order.map((index) => {
                const field = columns[index];
                return (
                  <th
                    key={field}
                    scope="col"
                    aria-sort={sort !== index ? 'none' : desc ? 'descending' : 'ascending'}
                  >
                    <button data-column={field} onClick={() => order(index)} title={'Sort by ' + field}>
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
                <Cells values={values} order={page.order} />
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

function Table() {
  const [stats, setStats] = useState(null);
  useLayoutEffect(
    () =>
      client.onStats((next) => {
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
  return stats ? <Grid key={stats.epoch} stats={stats} /> : <header>Loading table…</header>;
}

// Subscribe before the main process sends the initial did-finish-load snapshot.
const root = createRoot(document.querySelector('main'));
flushSync(() => root.render(<Table />));
