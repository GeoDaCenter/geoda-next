import { mount } from '../../apps/web/app.jsx';
import { inspect, exercise } from './chapters.cjs';
const post = (result) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(result) });
const q = (s) => document.querySelector(s);
const frame = () => new Promise((r) => requestAnimationFrame(r));
const check = (ok, label) => {
  if (!ok) throw Error(label);
};
async function until(fn, label) {
  const start = performance.now();
  do {
    if (q('.alert,[role=alert]')) throw Error(q('.alert,[role=alert]').textContent);
    if (fn()) return;
    await frame();
  } while (performance.now() - start < 8000);
  throw Error(label);
}
async function click(menu, kind) {
  q('[data-menu="' + menu + '"]').click();
  if (menu === 'Map') {
    await until(() => q('[data-command=maps]'), menu);
    const summary = q('[data-command=maps]');
    check(summary.innerText === 'Rates-Calculated Map', 'rates path');
    summary.click();
    kind = 'map-' + kind;
  }
  const sel = '[data-command="' + kind + '"]';
  await until(() => q(sel), menu + ' / ' + kind);
  const cmd = q(sel);
  cmd.scrollIntoView({ block: 'nearest' });
  const title = cmd.innerText;
  cmd.click();
  await frame();
  return title;
}
async function run(ctx) {
  const result = await exercise(
    {
      async load(name, rows) {
        if (name !== 'Guerry') await click('Sample Data', name);
        await until(() => ctx.state().scene.rowCount === rows, name);
        await ctx.settled();
      },
      async open(menu, kind) {
        const title = await click(menu, kind);
        return async (...args) => {
          const value = await inspect(kind, ...args);
          if (args[0] === 'run') check(title === value.title, 'menu path');
          return value;
        };
      },
      async check(count) {
        await ctx.settled();
        const { selected, scene, bins } = ctx.state();
        const keys = Array.from(selected, (i) => scene.keys[i]);
        check(ctx.drawn() === ctx.state() && keys.length === count, 'draw revision');
        const rows = Array.from(q('.table-host tbody').rows);
        const visible = rows
          .filter((el) => el.ariaSelected === 'true')
          .map((el) => el.dataset.key)
          .sort();
        const expected = keys.filter((k) => rows.some((el) => el.dataset.key === k)).sort();
        check(JSON.stringify(visible) === JSON.stringify(expected), 'visible table keys');
        return { keys, bins, visible };
      },
      async reverse(keys) {
        q('button[title=Minimize]').click();
        await frame();
        const rows = q('.table-host tbody').rows;
        const tr = rows[keys.length === 1 && keys[0] === rows[0].dataset.key ? 1 : 0];
        tr.click();
        await ctx.settled();
        q('button[title=Restore]').click();
        await frame();
        return tr.dataset.key;
      },
      async close(drive) {
        await drive('close');
        await until(() => !q('[data-study]'), 'close window');
      },
    },
    SENSITIVITY,
    ADVANCED_PLAN
  );
  await post({ ...result, worker: ctx.workerInfo() });
}
const fail = (e) => post({ error: String(e.stack || e) });
mount((ctx) => run(ctx).catch(fail)).catch(fail);
