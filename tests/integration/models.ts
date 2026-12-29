import type {BrowserContext} from '../../apps/web/app.tsx';
import type {PartitionResult} from '../../apps/shared/modelResults.ts';
import type {LegacyRecord} from '../../apps/shared/types.ts';
import gmmModels from '../../apps/shared/gmm.json';
import { mount } from '../../apps/web/app.tsx';
import { witnesses } from '../../tools/witness.cjs';
import drive from './drive-models.cjs';
import { checkControls } from './plot-controls.ts';


type ModelsSpec = LegacyRecord & {
  options: LegacyRecord & {robust: number};
  model: string;
};


const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
let step = 'open';
const fail = (e: Error) => post({ error: step + ' ' + String(e.stack || e) });
const frame = () => new Promise((r) => requestAnimationFrame(r));
const q = (sel: string) => document.querySelector<HTMLElement>(sel)!;
const check = (value: unknown, label: string) => {
  if (!value) throw Error(label);
};
async function wait(fn: () => unknown, label: string) {
  for (let n = 0; n < 400; n++) {
    const error = q('.alert,[role=alert]');
    if (error) throw Error(error.textContent);
    if (await fn()) return;
    await frame();
  }
  throw Error('Timed out ' + label);
}
async function run(ctx: BrowserContext) {
  const response = await (await fetch('./Chicago.geojson')).blob();
  const { features } = JSON.parse(await response.text());
  const places = witnesses(features);
  const teaching: {menu: Record<string,string[]>; lessons:Record<string,unknown>; keyboard?:boolean} = { menu: {}, lessons: {} };
  const menus = Array.from(document.querySelectorAll<HTMLElement>('[data-menu]'));
  for (const trigger of menus) {
    const title = trigger.firstChild!.textContent!.trim();
    // Window has no commands until a study is open.
    if (trigger.dataset.menu === 'Window') {
      check((trigger as HTMLButtonElement).disabled, 'Window disabled before opening studies');
      continue;
    }
    trigger.click();
    await wait(() => trigger.getAttribute('aria-expanded') === 'true', title);
    const menu = trigger.parentElement;
    menu!.querySelector<HTMLElement>('details summary')?.click();
    await frame();
    for (const el of menu!.querySelectorAll<HTMLButtonElement>('button[data-command]')) {
      if (!el.getClientRects().length || el.disabled) continue;
      const parent = el.closest('details')?.querySelector<HTMLElement>('summary');
      teaching.menu[el.dataset.command!] = [
        title,
        ...(parent ? [parent.textContent.trim()] : []),
        el.innerText.trim(),
      ];
    }
    trigger.click();
    await frame();
  }
  const explore = q('[data-menu="Explore"]')!;
  const key = (value: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
    );
  explore.focus();
  key('ArrowDown');
  await wait(() => (document.activeElement as HTMLElement).dataset.command === 'HISTOGRAM', 'keyboard Histogram');
  key('ArrowDown');
  await wait(() => (document.activeElement as HTMLElement).dataset.command === 'box', 'keyboard Box Plot');
  key('Escape');
  await wait(
    () => document.activeElement === explore && explore.getAttribute('aria-expanded') === 'false',
    'keyboard dismissal'
  );
  teaching.keyboard = true;
  q('[data-menu="Sample Data"]').click();
  await wait(() => q('[data-command=Chicago]'), 'Sample Data');
  const guide = q('a.gda-classroom');
  check(guide?.getClientRects().length && (guide as HTMLAnchorElement).pathname === '/classroom.html', 'classroom guide');
  q('[data-command=Chicago]').click();
  await wait(() => ctx.state().scene.keys.length === 77, 'open sample');
  await ctx.settled();
  if(ctx.state().scene.project.background)await ctx.editLayer({action:'background',value:false});
  await ctx.analyze({ method: 'queen', field: 'medinc', seed: 12345, alpha: 0.05, permutations: 999 });
  await ctx.settled();
  check(ctx.boxes.length === 6, 'LISA workspace');
  const report: {plots: Record<string, LegacyRecord>; links: Record<string, unknown[]>; existingViews: number; teaching: typeof teaching; translations?: Record<string, number>; advanced?: Record<string, number>; phase2?: LegacyRecord; [key: string]: unknown} = { plots: {}, links: {}, existingViews: 7, teaching };
  ctx.observeStudy((request, result) => {
    const spec=request as ModelsSpec;
    report[spec.options?.robust ? spec.model + '_' + spec.options.robust : spec.model] = result;
  });
  check(ctx.state().scene.keys.join() === features.map((f: LegacyRecord) => f.id).join(), 'Chicago rows');
  // Use the unbrushed pixels as a reference, including antialiased borders.
  const baseline = await ctx.read();
  async function verify(slots: number[], kind: string) {
    await wait(() => Array.from(ctx.state().selected).join() === slots.join(), kind + ' slots ' + slots);
    await ctx.settled();
    await wait(() => drive(kind, 'verify', String(slots.length)), 'study highlight');
    const keys = slots.map((i) => features[i].id).sort();
    const actual = Array.from(
      document.querySelectorAll<HTMLElement>('.table-host tbody tr[aria-selected=true]'),
      (r) => r.dataset.key
    ).sort();
    check(keys.join() === actual.join(), 'wrong table keys');
    const image = await ctx.read(),
      canvas = ctx.canvas.getBoundingClientRect();
    check(image.width===baseline.width&&image.height===baseline.height,"map dimensions changed");
    const paper=document.documentElement.dataset.appearance==='dark'?[20,29,39]:[255,255,255];
    for (const view of [0, 4, 5]) {
      const [width,height]=ctx.boxes[view].fit!.map((n:number)=>n*devicePixelRatio);
      const map = ctx.boxes[view].getBoundingClientRect();
      for (const [i, [u, v]] of places.entries()) {
        const x =
          Math.round((map.x - canvas.x) * devicePixelRatio) +
          Math.round((map.width*devicePixelRatio-width)/2) + Math.floor(u*width);
        const y =
          Math.round((map.y - canvas.y) * devicePixelRatio) +
          Math.round((map.height*devicePixelRatio-height)/2) + Math.floor(v*height);
        const offset = 4 * (y * image.width + x);
        const [r, g, b] = image.pixels.subarray(offset, offset + 3);
        const color=baseline.pixels.subarray(offset,offset+3);
        check(color.some((v:number,j:number)=>v!==paper[j]),'empty witness '+view+' key '+features[i].id);
        const alpha=!slots.length||slots.includes(i)?1:view===0?80/255:0.28;
        check([r,g,b].every((c,j)=>Math.abs(c-(color[j]*alpha+paper[j]*(1-alpha)))<=2),
          'GPU map '+view+' key '+features[i].id+' RGB '+[r,g,b]+' class '+color+' alpha '+alpha);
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
      const lessons = extra ? (report.phase2 ??= {}) : teaching.lessons as Record<string, number>;
      lessons[model] = await drive(kind, 'run', model);
      if (kind === 'regression' && !extra && model !== 'error') {
        await drive(kind, 'select');
        report.links[model] = await verify([0], kind);
        q('#CLEAR').click();
        await verify([], kind);
      }
    }
    const labels = kind==='kmeans'||kind==='ward' ? (report[kind] as PartitionResult).labels : null;
    const answer = await drive(kind, 'select', 'ols', kind==='3d'?{slot:31,properties:features[31].properties}:
      labels?{label:labels[0]}:null);
    const slots =
      kind === 'regression'
        ? [0]
        : labels
        ? labels.flatMap((v, i) => (v === labels[0] ? [i] : []))
        : [answer.slot];
    if (!models.length) report.plots[kind] = { initial: answer.gpu };
    if (answer?.teaching) teaching.lessons[kind] = answer.teaching;
    if (answer?.values) report[kind] = answer.values;
    report.links[kind] = await verify(slots, kind);
    if (!models.length) report.plots[kind].selected = await drive(kind, 'pixels');
    const root = q('[data-study]')!;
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
  ctx.observeStudy((_: unknown, result: LegacyRecord) => { observed = result; });
  for (const [sample, methods] of Object.entries<string[]>(samples)) {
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
