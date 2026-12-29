import type {Export17Stats} from './Export17.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { orderRows, rowSlots, sqlResult, templates } from './SqlRows.mjs';

import { Export17 } from './Export17.tsx';
import { DataTools } from './DataTools.tsx';
import { spatialFiles, vectorFiles } from './DataTools.mjs';

type SqlEditorStats = import('./DataTools.tsx').DataToolsStats &
  Export17Stats & {
    epoch: number | string;
    rev: number | string;
    selectedSlots: number[] | Uint32Array;
    selected: number;
    rows: number;
    name: string;
  };

type SqlEditorClient = import('./DataTools.tsx').DataToolsClient & {
  sql: (
    request: import('./tableTypes.ts').TableSqlRequest
  ) => Promise<{layer: string; epoch: number | string}>;
  selectSlots: import('./tableTypes.ts').SelectTableSlots;
  apply: import('./tableTypes.ts').ApplyTableEdit;
};

type SqlEditorResponse = {
  links: Record<string, number[]>;
  columns: string[];
  keys: string[];
  rows: Record<string, number[]>;
  linked: number;
  statement: string;
  truncated: number;
};

type SqlEditorInputItem = File;


const pageSize = 100;
const count = (n: number) => n.toLocaleString('en-US');
const text = (value: unknown) => {
  if (value == null) return 'NULL';
  if (value instanceof Uint8Array) return count(value.byteLength) + ' bytes';
  if (typeof value === 'object')
    return JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? String(v) : v));
  return String(value);
};

const SqlCell = React.memo(function SqlCell({ value }: {value:unknown}) {
  const label = text(value);
  return (
    <td title={label.slice(0, 2048)} className={value == null ? 'missing' : typeof value}>
      {label.length > 512 ? label.slice(0, 512) + '…' : label}
    </td>
  );
});

export function SqlEditor({ stats, client, sql, change, close, initialTool, stackRequest, closeStack }: {
  stats: SqlEditorStats;
  client: SqlEditorClient;
  sql: string;
  change: (name: string) => void;
  close: () => void;
  initialTool: string|import('./Grid.tsx').GridSource;
  stackRequest?: LegacyRecord;
  closeStack: () => void;
}) {
  const [tool, setTool] = useState(initialTool);
  const [fromSql, setFromSql] = useState(false);
  const { epoch, rev, selectedSlots, selected } = stats;
  const [response, setResponse] = useState<SqlEditorResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [start, setStart] = useState(0);
  const [sort, setSort] = useState<number | null>(null);
  const [desc, setDesc] = useState(false);
  const [folded, setFolded] = useState(false);
  const [layer, setLayer] = useState('');
  const generation = useRef(0);
  const viewport = useRef<HTMLElement>(null);
  const anchor = useRef<number>(null);
  const files = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const active = useMemo(() => new Set(selectedSlots || []), [selectedSlots, rev]);
  const ready = !busy && active.size === selected;
  const ordered = useMemo(() => (response ? orderRows(response, sort, desc) : []), [response, sort, desc]);
  const page = ordered.slice(start, start + pageSize);
  const columns = response?.columns || [];
  const linked = (response?.linked??0) > 0;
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

  async function run(input?: SqlEditorInputItem[] | null, statement=sql) {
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
        const script = input.find((f: SqlEditorInputItem) => /\.sql$/i.test(f.name));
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
        setLayer(loaded.layer as string);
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
      if (valid()) setError(errorMessage(e) || String(e));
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
      if (generation.current === id) setError(errorMessage(e) || String(e));
    } finally {
      if (generation.current === id) setBusy(false);
    }
  }

  function order(i: number) {
    setStart(0);
    setSort(sort === i && desc ? null : i);
    setDesc(sort === i && !desc);
  }
  function select(event: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>, index: number) {
    if (!ready || !response || !response.links[page[index]]) return;
    const multi = event.ctrlKey || event.metaKey;
    const mode = event.altKey ? 'subtract' : multi ? (event.shiftKey ? 'add' : 'toggle') : 'replace';
    if (!event.shiftKey || anchor.current == null) anchor.current = index;
    send(mode, rowSlots(response, page, anchor.current, index));
  }
  function send(mode: string, slots: number[]) {
    if (!ready || !slots.length) return;
    const id = generation.current;
    Promise.resolve(client.selectSlots({ epoch, base: rev, mode, slots })).catch((e) => {
      if (id === generation.current) setError(e.message || String(e));
    });
  }
  function navigate(event: React.KeyboardEvent, index: number) {
    if (event.key === 'ArrowDown') ((event.currentTarget as HTMLElement).nextElementSibling as HTMLElement | null)?.focus();
    else if (event.key === 'ArrowUp') ((event.currentTarget as HTMLElement).previousElementSibling as HTMLElement | null)?.focus();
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
        changed={(overlay: boolean) => {
          setResponse(null);
          setMessage('');
          setError('');
          setLayer(overlay ? 'overlay' : '');
        }}
        openSql={(query: string, executeNow=false) => {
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
  function tools(name: string) {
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
        {typeof client.apply==="function" && (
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
                change(templates[e.target.value as keyof typeof templates][1]);
                editor.current?.focus();
              }}
            >
              <option disabled value="">
                Examples…
              </option>
              {Object.entries<string[]>(templates).map(([k, [name]]) => (
                <option value={k} key={k}>
                  {name}
                </option>
              ))}
            </select>
            <button
              id="sql-open"
              disabled={busy}
              title="Load spatial data as overlay or open a SQL script"
              onClick={() => files.current?.click()}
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
                const input = [...(e.target.files??[])];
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
              {columns.map((column: string, i: number) => (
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
            {page.map((id: string, index: number) => {
              const slots = response!.links[id];
              const picked = slots?.some((s: number) => active.has(s)) || false;
              return (
                <tr
                  key={id}
                  data-key={slots?.length === 1 ? response!.keys[slots[0]] : undefined}
                  data-members={slots?.length || 0}
                  tabIndex={index === 0 ? 0 : -1}
                  aria-selected={picked}
                  aria-disabled={!slots || !ready}
                  onClick={(e) => select(e, index)}
                  onKeyDown={(e) => navigate(e, index)}
                >
                  {response!.rows[id].map((value: number, i: number) => (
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
