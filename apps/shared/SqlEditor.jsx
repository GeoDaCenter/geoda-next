import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { orderRows, rowSlots, sqlResult, templates } from './SqlRows.mjs';

import { Export17 } from './Export17.jsx';
import { DataTools } from './DataTools.jsx';
import { spatialFiles, vectorFiles } from './DataTools.mjs';

const pageSize = 100;
const count = (n) => n.toLocaleString('en-US');
const text = (value) => {
  if (value == null) return 'NULL';
  if (value instanceof Uint8Array) return count(value.byteLength) + ' bytes';
  if (typeof value === 'object')
    return JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? String(v) : v));
  return String(value);
};

const SqlCell = React.memo(function SqlCell({ value }) {
  const label = text(value);
  return (
    <td title={label.slice(0, 2048)} className={value == null ? 'missing' : typeof value}>
      {label.length > 512 ? label.slice(0, 512) + '…' : label}
    </td>
  );
});

export function SqlEditor({ stats, client, sql, change, close, initialTool, stackRequest, closeStack }) {
  const [tool, setTool] = useState(initialTool);
  const [fromSql, setFromSql] = useState(false);
  const { epoch, rev, selectedSlots, selected } = stats;
  const [response, setResponse] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [start, setStart] = useState(0);
  const [sort, setSort] = useState(null);
  const [desc, setDesc] = useState(false);
  const [folded, setFolded] = useState(false);
  const [layer, setLayer] = useState('');
  const generation = useRef(0);
  const viewport = useRef(null);
  const anchor = useRef(null);
  const files = useRef(null);
  const editor = useRef(null);
  const active = useMemo(() => new Set(selectedSlots || []), [selectedSlots, rev]);
  const ready = !busy && active.size === selected;
  const ordered = useMemo(() => (response ? orderRows(response, sort, desc) : []), [response, sort, desc]);
  const page = ordered.slice(start, start + pageSize);
  const columns = response?.columns || [];
  const linked = response?.linked > 0;
  const total = ordered.length;

  useLayoutEffect(() => {
    return () => {
      ++generation.current;
      Promise.resolve(client.sql({ epoch, op: 'close' })).catch(() => {});
    };
  }, [epoch]);

  useLayoutEffect(() => {
    anchor.current = null;
    if (viewport.current) viewport.current.scrollTop = 0;
  }, [ordered, start]);

  async function run(input, statement=sql) {
    if (busy) return;
    const id = ++generation.current;
    const valid = () => id === generation.current;
    setError('');
    setResponse(null);
    setMessage('');
    setBusy(true);
    setStart(0);
    setSort(null);
    setDesc(false);
    try {
      if (input?.length) {
        const script = input.find((f) => /\.sql$/i.test(f.name));
        if (script) {
          if (input.length !== 1) throw Error('Open one SQL file at a time.');
          if (script.size > 1_000_000) throw Error('Choose a SQL file up to 1 MB.');
          const command = await script.text();
          if (valid()) {
            change(command);
            setMessage('Loaded ' + script.name + '. Review before running.');
          }
          return;
        }
        const list = await spatialFiles(input);
        if (!valid()) return;
        const loaded = await client.sql({ epoch, op: 'import', files: list });
        if (!valid()) return;
        setLayer(loaded.layer);
        setMessage('Loaded ' + input[0].name + ' as ' + loaded.layer + '.');
        change(templates.join[1]);
      } else {
        const reply = await client.sql({ epoch, op: 'query', sql:statement });
        if (!valid()) return;
        if (reply.epoch != null && reply.epoch !== epoch)
          throw Error('Dataset changed. Run the query again.');
        setResponse({ ...sqlResult(reply, stats.rows), statement });
      }
    } catch (e) {
      if (valid()) setError(e.message || String(e));
    } finally {
      if (valid()) setBusy(false);
    }
  }

  async function cancel() {
    const id = ++generation.current;
    setMessage('Canceling…');
    try {
      await client.sql({ epoch, op: 'cancel' });
      if (generation.current === id) {
        setMessage('Canceled. Reopen any imported layer.');
        setLayer('');
      }
    } catch (e) {
      if (generation.current === id) setError(e.message || String(e));
    } finally {
      if (generation.current === id) setBusy(false);
    }
  }

  function order(i) {
    setStart(0);
    setSort(sort === i && desc ? null : i);
    setDesc(sort === i && !desc);
  }
  function select(event, index) {
    if (!ready || !response.links[page[index]]) return;
    const multi = event.ctrlKey || event.metaKey;
    const mode = event.altKey ? 'subtract' : multi ? (event.shiftKey ? 'add' : 'toggle') : 'replace';
    if (!event.shiftKey || anchor.current == null) anchor.current = index;
    send(mode, rowSlots(response, page, anchor.current, index));
  }
  function send(mode, slots) {
    if (!ready || !slots.length) return;
    const id = generation.current;
    Promise.resolve(client.selectSlots({ epoch, base: rev, mode, slots })).catch((e) => {
      if (id === generation.current) setError(e.message || String(e));
    });
  }
  function navigate(event, index) {
    if (event.key === 'ArrowDown') event.currentTarget.nextElementSibling?.focus();
    else if (event.key === 'ArrowUp') event.currentTarget.previousElementSibling?.focus();
    else if (event.key === 'Enter' || event.key === ' ') select(event, index);
    else return;
    event.preventDefault();
  }

  if(stackRequest)return <Export17 key={JSON.stringify(stackRequest)} initial={{...stackRequest,backLabel:'Merge'}}
    stats={stats} client={client} close={closeStack}/>;

  if (tool !== 'sql')
    return (
      <DataTools
        initial={tool}
        stats={stats}
        client={client}
        statement={response?.statement}
        backToSql={fromSql}
        close={fromSql ? () => setTool('sql') : close}
        changed={(overlay) => {
          setResponse(null);
          setMessage('');
          setError('');
          setLayer(overlay ? 'overlay' : '');
        }}
        openSql={(query, executeNow=false) => {
          change(query);
          setResponse(null);
          setFolded(false);
          setError('');
          setMessage('');
          setTool('sql');
          if (executeNow) {
            setFolded(true);
            run(null,query);
          }
        }}
      />
    );
  const canSave = total > 0 && response?.statement === sql;
  function tools(name) {
    setFromSql(true);
    setTool(name);
  }

  const summary = response
    ? !total
      ? 'No rows'
      : linked
      ? count(response.linked) + ' linked · ' + count(selected) + ' source selected'
      : 'Unlinked · return __geoda_id or LIST(__geoda_id) AS __geoda_ids'
    : message || 'Keep __geoda_id to link results. Open a layer to join as overlay.';

  return (
    <div className="sql-workspace">
      <header>
        <button id="sql-close" title="Back to attribute table" onClick={close}>
          ‹ Table
        </button>
        <h1 title={stats.name + (layer ? ' + ' + layer : '')}>SQL Editor</h1>
        {client.apply && (
          <>
            <button id="sql-tools" title="Data Manager" disabled={busy} onClick={() => tools('data')}>
              Data
            </button>
            <button
              id="sql-layer"
              title={
                canSave ? 'Create a layer from the full query' : 'Run a query returning rows first'
              }
              disabled={!canSave || busy}
              onClick={() => tools('layer')}
            >
              + Layer
            </button>
          </>
        )}
        <button
          id="sql-fold"
          title={folded ? 'Show editor' : 'Hide editor'}
          aria-expanded={!folded}
          onClick={() => setFolded(!folded)}
        >
          {folded ? 'Edit SQL' : 'Hide'}
        </button>
        {busy ? (
          <button id="sql-cancel" onClick={cancel}>
            Cancel
          </button>
        ) : (
          <button id="sql-run" title="Run SQL (⌘/Ctrl + Enter)" disabled={!sql.trim()} onClick={() => run()}>
            ▶ Run
          </button>
        )}
      </header>
      {!folded && (
        <div className="sql-compose">
          <div className="sql-actions">
            <select
              id="sql-template"
              disabled={busy}
              aria-label="SQL templates"
              value=""
              onChange={(e) => {
                change(templates[e.target.value][1]);
                editor.current.focus();
              }}
            >
              <option disabled value="">
                Examples…
              </option>
              {Object.entries(templates).map(([k, [name]]) => (
                <option value={k} key={k}>
                  {name}
                </option>
              ))}
            </select>
            <button
              id="sql-open"
              disabled={busy}
              title="Load spatial data as overlay or open a SQL script"
              onClick={() => files.current.click()}
            >
              Open file…
            </button>
            <input
              id="sql-files"
              hidden
              ref={files}
              type="file"
              multiple
              accept={'.sql,' + vectorFiles}
              onChange={(e) => {
                const input = [...e.target.files];
                e.target.value = '';
                if (input.length) run(input);
              }}
            />
            <span title={stats.name}>geoda{layer ? ' + ' + layer : ''}</span>
          </div>
          <textarea
            aria-label="SQL statement"
            id="sql-editor"
            spellCheck={false}
            value={sql}
            autoFocus
            readOnly={busy}
            ref={editor}
            onChange={(event) => change(event.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && sql.trim()) {
                e.preventDefault();
                run();
              }
            }}
          />
        </div>
      )}
      <div
        id="sql-status"
        data-linked={linked}
        data-total={total}
        role={error ? 'alert' : 'status'}
        title={error || summary}
      >
        {error || (busy ? message || 'Running…' : (response?.truncated ? 'Truncated · ' : '') + summary)}
      </div>
      <section ref={viewport} aria-label="SQL results">
        <table aria-label="SQL result table" aria-busy={busy || (linked && !ready)}>
          <thead>
            <tr>
              {columns.map((column, i) => (
                <th key={i} scope="col" aria-sort={sort !== i ? 'none' : desc ? 'descending' : 'ascending'}>
                  <button data-sql-column={column} title={'Sort by ' + column} onClick={() => order(i)}>
                    <span>{column}</span>
                    <i aria-hidden="true">{sort === i ? (desc ? '↓' : '↑') : '↕'}</i>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody data-sql="" data-epoch={epoch} data-rev={rev} data-start={start}>
            {page.map((id, index) => {
              const slots = response.links[id];
              const picked = slots?.some((s) => active.has(s)) || false;
              return (
                <tr
                  key={id}
                  data-key={slots?.length === 1 ? response.keys[slots[0]] : undefined}
                  data-members={slots?.length || 0}
                  tabIndex={index === 0 ? 0 : -1}
                  aria-selected={picked}
                  aria-disabled={!slots || !ready}
                  onClick={(e) => select(e, index)}
                  onKeyDown={(e) => navigate(e, index)}
                >
                  {response.rows[id].map((value, i) => (
                    <SqlCell key={i} value={value} />
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <footer>
        {linked ? (
          <button
            id="sql-select"
            title="Select linked features across all returned pages"
            disabled={!ready}
            onClick={() => send('replace', rowSlots(response, ordered, 0, total - 1))}
          >
            Select results
          </button>
        ) : (
          <span title={stats.name}>
            {count(selected)} / {count(stats.rows)} selected
          </span>
        )}
        <nav aria-label="SQL result pagination">
          <button id="sql-first" aria-label="First result page" disabled={!start} onClick={() => setStart(0)}>
            «
          </button>
          <button
            id="sql-prev"
            aria-label="Previous result page"
            disabled={!start}
            onClick={() => setStart(start - pageSize)}
          >
            ‹
          </button>
          <span>
            {count(total ? start + 1 : 0)}–{count(start + page.length)} of {count(total)}
            {response?.truncated ? '+' : ''}
          </span>
          <button
            id="sql-next"
            aria-label="Next result page"
            disabled={start + pageSize >= total}
            onClick={() => setStart(start + pageSize)}
          >
            ›
          </button>
          <button
            id="sql-last"
            aria-label="Last result page"
            disabled={start + pageSize >= total}
            onClick={() => setStart(Math.floor((total - 1) / pageSize) * pageSize)}
          >
            »
          </button>
        </nav>
      </footer>
    </div>
  );
}
