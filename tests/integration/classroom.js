// Drive both the bundled, offline exercises and the measured answer key.
const post = (value) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
function check(ok, key) {
  if (!ok) throw Error(key);
}
async function inspect(name, measured) {
  const frame = document.createElement('iframe');
  const loaded = new Promise((resolve) => {
    frame.onload = resolve;
  });
  frame.src = '/' + name + '.html';
  document.body.replaceChildren(frame);
  await loaded;
  const doc = frame.contentDocument;
  const q = (sel) => doc.querySelector(sel);
  const cases = JSON.parse(q('#cases').textContent);
  const ids = [];
  for (const c of cases) {
    check(q('#title').textContent === c.title && q('#scope').dataset.scope === c.scope, c.id);
    check(q('#list [aria-current]').hash === '#' + c.id && q('#source').href === c.source, c.id + ' links');
    check(q('#steps').children.length === c.steps.length, c.id + ' steps');
    q('summary').click();
    const table = q('tbody');
    check(q('details').open && table.rows.length === Object.keys(c.expected).length, c.id + ' metrics');
    for (const row of table.rows) {
      const key = row.cells[0].textContent;
      check(row.cells.length === (measured ? 3 : 2) && key in c.expected, key);
      if (measured) check(row.cells[2].textContent.length > 0 && key in c.observed, key + ' observed');
    }
    ids.push(c.id);
    const filter = q('#filter');
    filter.value = c.scope;
    filter.dispatchEvent(new Event('change'));
    check(
      q('#list').children.length === cases.filter((x) => x.volume === c.volume && x.scope === c.scope).length,
      'filter'
    );
    if (ids.length === cases.length) break;
    const next = new Promise((resolve) =>
      frame.contentWindow.addEventListener('hashchange', resolve, { once: true })
    );
    q('#next').click();
    await next;
  }
  check(q('#next').disabled && new Set(ids).size === 33, 'incomplete chapters');
  return ids;
}
async function run() {
  const bundled = await inspect('guide', false);
  const measured = await inspect('checked', true);
  check(JSON.stringify(bundled) === JSON.stringify(measured), 'chapter order');
  await post({ passed: true, bundled, measured });
}
run().catch((e) => post({ error: String(e.stack || e) }));
