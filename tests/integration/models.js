import gmmModels from '../../apps/shared/gmm.json';
import { mount } from '../../apps/web/app.jsx';
import { witnesses } from '../../tools/witness.cjs';
import drive from './drive-models.cjs';
import { checkControls } from './plot-controls.js';
const post = (value) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
let step = 'open';
const fail = (e) => post({ error: step + ' ' + String(e.stack || e) });
const frame = () => new Promise((r) => requestAnimationFrame(r));
const q = (sel) => document.querySelector(sel);
const check = (value, label) => {
  if (!value) throw Error(label);
};
async function wait(fn, label) {
  for (let n = 0; n < 400; n++) {
    const error = q('.alert,[role=alert]');
    if (error) throw Error(error.textContent);
    if (await fn()) return;
    await frame();
  }
  throw Error('Timed out ' + label);
}
async function run(ctx) {
  const response = await (await fetch('./Chicago.geojson')).blob();
  const { features } = JSON.parse(await response.text());
  const places = witnesses(features);
  const teaching = { menu: {}, lessons: {} };
  const menus = Array.from(document.querySelectorAll('[data-menu]'));
  for (const trigger of menus) {
    const title = trigger.firstChild.textContent.trim();
    trigger.click();
    await wait(() => trigger.getAttribute('aria-expanded') === 'true', title);
    const menu = trigger.parentElement;
    menu.querySelector('details summary')?.click();
    await frame();
    for (const el of menu.querySelectorAll('button[data-command]')) {
      if (!el.getClientRects().length || el.disabled) continue;
      const parent = el.closest('details')?.querySelector('summary');
      teaching.menu[el.dataset.command] = [
        title,
        ...(parent ? [parent.textContent.trim()] : []),
        el.innerText.trim(),
      ];
    }
    trigger.click();
    await frame();
  }
  const explore = q('[data-menu="Explore"]');
  const key = (value) =>
    document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
    );
  explore.focus();
  key('ArrowDown');
  await wait(() => document.activeElement.dataset.command === 'HISTOGRAM', 'keyboard Histogram');
  key('ArrowDown');
  await wait(() => document.activeElement.dataset.command === 'box', 'keyboard Box Plot');
  key('Escape');
  await wait(
    () => document.activeElement === explore && explore.getAttribute('aria-expanded') === 'false',
    'keyboard dismissal'
  );
  teaching.keyboard = true;
  q('[data-menu="Sample Data"]').click();
  await wait(() => q('[data-command=Chicago]'), 'Sample Data');
  const guide = q('a.gda-classroom');
  check(guide?.getClientRects().length && guide.pathname === '/classroom.html', 'classroom guide');
  q('[data-command=Chicago]').click();
  await wait(() => ctx.state().scene.keys.length === 77, 'open sample');
  await ctx.settled();
  await ctx.analyze({ method: 'queen', field: 'medinc', seed: 12345, alpha: 0.05, permutations: 999 });
  await ctx.settled();
  check(ctx.boxes.length === 6, 'LISA workspace');
  const report = { plots: {}, links: {}, existingViews: 7, teaching };
  ctx.observeStudy((spec, result) => {
    report[spec.options?.robust ? spec.model + '_' + spec.options.robust : spec.model] = result;
  });
  check(ctx.state().scene.keys.join() === features.map((f) => f.id).join(), 'Chicago rows');
  async function verify(slots, kind) {
    await wait(() => Array.from(ctx.state().selected).join() === slots.join(), kind + ' slots ' + slots);
    await ctx.settled();
    await wait(() => drive(kind, 'verify', slots.length), 'study highlight');
    const keys = slots.map((i) => features[i].id).sort();
    const actual = Array.from(
      document.querySelectorAll('.table-host tbody tr[aria-selected=true]'),
      (r) => r.dataset.key
    ).sort();
    check(keys.join() === actual.join(), 'wrong table keys');
    const image = await ctx.read(),
      canvas = ctx.canvas.getBoundingClientRect();
    for (const view of [0, 4, 5]) {
      const map = ctx.boxes[view].getBoundingClientRect();
      for (const [i, [u, v]] of places.entries()) {
        const x =
          Math.round((map.x - canvas.x) * devicePixelRatio) +
          Math.floor(u * Math.round(map.width * devicePixelRatio));
        const y =
          Math.round((map.y - canvas.y) * devicePixelRatio) +
          Math.floor(v * Math.round(map.height * devicePixelRatio));
        const offset = 4 * (y * image.width + x);
        const [r, g, b] = image.pixels.subarray(offset, offset + 3);
        check((r > 220 && g < 140 && b < 70) === slots.includes(i), 'GPU map '+view+' key '+features[i].id+' RGB '+[r,g,b]);
      }
    }
    return keys;
  }
  for (const kind of [
    'regression',
    'kmeans',
    'ward',
    'box',
    'pcp',
    'matrix',
    'conditional',
    '3d',
    'lowess',
  ]) {
    step = kind;
    const menu = teaching.menu[kind === 'conditional' ? 'conditional-scatter' : kind][0];
    q('[data-menu="' + menu + '"]').click();
    await wait(() => q('[data-command="' + kind + '"]'), 'menu');
    q('[data-command="' + kind + '"]').click();
    if (kind === 'conditional') {
      await frame();
      q('[data-command="conditional-scatter"]').click();
    }
    const models =
      kind === 'regression' ? ['ols', 'lag', 'slx', 'tsls', 'gm_lag', ...Object.keys(gmmModels), 'tsls_white', 'gm_lag_white', 'tsls_hac', 'gm_lag_hac', 'error'] : ['ward', 'kmeans'].includes(kind) ? [kind] : [];
    for (const model of models) {
      // Keep the original classroom witness independent of the new estimators.
      const extra = kind === 'regression' && !['ols', 'lag', 'error'].includes(model);
      const lessons = extra ? (report.phase2 ??= {}) : teaching.lessons;
      lessons[model] = await drive(kind, 'run', model);
      if (kind === 'regression' && !extra && model !== 'error') {
        await drive(kind, 'select');
        report.links[model] = await verify([0], kind);
        q('#CLEAR').click();
        await verify([], kind);
      }
    }
    const answer = await drive(kind, 'select', 'ols', kind==='3d'?{slot:31,properties:features[31].properties}:null);
    const slots =
      kind === 'regression'
        ? [0]
        : models.length
        ? report[kind].labels.flatMap((v, i) => (v === 1 ? [i] : []))
        : [answer.slot];
    if (!models.length) report.plots[kind] = { initial: answer.gpu };
    if (answer?.teaching) teaching.lessons[kind] = answer.teaching;
    if (answer?.values) report[kind] = answer.values;
    report.links[kind] = await verify(slots, kind);
    if (!models.length) report.plots[kind].selected = await drive(kind, 'pixels');
    const root = q('[data-study]');
    await checkControls(root, kind);
    const back = slots.includes(76) ? 75 : 76;
    q('.table-host tbody tr[data-key="' + features[back].id + '"]').click();
    await verify([back], kind);
    if (!models.length) report.plots[kind].reverse = await drive(kind, 'pixels');
    q('#CLEAR').click();
    await verify([], kind);
    if (!models.length) report.plots[kind].clear = await drive(kind, 'pixels');
    report.translations??={};
    report.translations[kind]=await drive(kind,'translate');
    q('.handle button[title="Close window"]').click();
    await wait(() => !q('[data-study]'), 'close');
  }
  report.returnLinks = true;
  report.controls = true;
  report.worker = ctx.workerInfo();
  step = 'advanced regression';
  const {samples, verify: verifyFit} = require('./advanced-regression.cjs');
  report.advanced = {};
  let observed;
  ctx.observeStudy((_, result) => { observed = result; });
  for (const [sample, methods] of Object.entries(samples)) {
    const file = sample==='guerry'?'Guerry.geojson':'phase5-' + sample + '.geojson';
    await ctx.load([new File([await (await fetch('/'+file)).blob()],file)]);
    await ctx.settled();
    q('[data-menu="' + teaching.menu.regression[0] + '"]').click();
    await wait(() => q('[data-command=regression]'), 'regression menu');
    q('[data-command=regression]').click();
    for (const method of methods) {
      step = sample + '/' + method;
      observed = null;
      await drive('regression','advanced',method,sample);
      report.advanced[step] = verifyFit(step,observed);
    }
    q('.handle button[title="Close window"]').click();
    await wait(() => !q('[data-study]'), 'close');
  }
  await post({ reports: report });
}
mount((ctx) => run(ctx).catch(fail)).catch(fail);
