import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';
import {spatialOperationAction,exerciseSpatialOperations} from './drive-spatial-operations.cjs';
import {driveFieldCalculator} from './field-calculator.cjs';
import {exerciseTableColumns} from './table-columns.cjs';
import {chooseTextbookSample} from './textbook-samples.cjs';
import {selectionAction,exerciseSelection} from './drive-selection.cjs';
import {selectionDate} from './carjackings.cjs';
import {createLarge,exerciseLarge} from './large-layers.cjs';
import {dataManagerAction,exerciseDataManager} from './drive-data-manager.cjs';
import {action as sqlAction,exercise as sqlExercise} from './drive-sql.cjs';
import {replayBrush} from './web-brush.ts';
import {boxMapAction, exerciseMap} from './box-map.cjs';
import { boxAction, exercise } from './box-lesson.cjs';
import { roundtrip } from './roundtrip.ts';
// Test-only entry point. Never bundled into dist/web.
import { mount } from '../../apps/web/app.tsx';
import { witnesses } from '../../tools/witness.mts';

const report = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
let step = 'startup';
const fail = (e: unknown) => report({ error: step + ' ' + String(e instanceof Error ? e.stack ?? e.message : e) });
window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));
function check(test: unknown, why: string) {
  if (!test) throw Error(why);
}
const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
async function until(fn: () => unknown, expectAlert = false) {
  for (let i = 0; i < 150; i++) {
    const alert = document.querySelector('.alert');
    if (alert && !expectAlert) throw Error(alert.textContent);
    if (fn()) return;
    await frame();
  }
  throw Error('loading ' + step);
}
async function run(ctx: BrowserContext) {
  const { state, read, boxes, canvas, workerInfo, settled, load } = ctx;
  check(workerInfo().dedicated && workerInfo().wasm, 'missing dedicated Wasm Worker');
  const { features } = await (await fetch('./Guerry.geojson')).json();
  const places = witnesses(features);
  const records: Record<string, {keys:string[]; bins:number[]; statistics:unknown; total:number[]; colors:number[][]; theme:unknown; legend:unknown; rev:string}> = {};
  const q = (s: string) => document.querySelector<HTMLElement>(s)!;
  function brush(view: number) {
    const el = boxes[view],
      r = el.getBoundingClientRect();
    let a = [0.26, 0.22],
      b = [view === 2 ? 0.34 : 0.59, 0.66];
    if (view === 0) {
      const [x, y, w, h] = state().scene.extent;
      const paris = [((2.35 * Math.PI) / 180 - x) / w, (-Math.asinh(Math.tan((48.855 * Math.PI) / 180)) - y) / h];
      const [fw,fh]=el.fit!;
      a=b=[.5+(paris[0]-.5)*fw/r.width,.5+(paris[1]-.5)*fh/r.height];
    }
    const pointer = (type: string, at: number[]) =>
      el.dispatchEvent(
        new PointerEvent('pointer' + type, {
          clientX: r.left + at[0] * r.width,
          clientY: r.top + at[1] * r.height,
          bubbles: true,
          pointerId: 7,
          button: 0,
        })
      );
    pointer('down', a);
    pointer('move', b);
    pointer('up', b);
  }
  const row = (i: number, mods?: MouseEventInit) =>
    (q('tbody') as HTMLTableElement).rows[i].dispatchEvent(new MouseEvent('click', { bubbles: true, ...mods }));
  async function test(label: string, action?: () => void) {
    step = label;
    const prior = state();
    if (action) {
      action();
      await until(() => state() !== prior);
    }
    await until(
      () =>
        q('tbody')?.dataset.rev === state().rev &&
        q('tbody').dataset.epoch === state().epoch &&
        q('table').ariaBusy === 'false'
    );
    await frame();
    const { scene, selected, bins, statistics, rev } = state();
    const { theme, total } = scene;
    const colors = Array.from(scene.colors as ArrayLike<number>, (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255]);
    const keys = Array.from(selected as ArrayLike<number>, (i) => scene.keys[i]).sort();
    const rowKeys = Array.from(
      (q('tbody') as HTMLTableSectionElement).querySelectorAll<HTMLElement>('[aria-selected=true]'),
      (r) => r.dataset.key
    ).sort();
    check(JSON.stringify(keys) === JSON.stringify(rowKeys), 'table disagreement');
    check((q('tbody') as HTMLTableElement).rows.length === 85, 'missing table rows');
    const legend = Array.from(document.querySelectorAll<HTMLElement>('[data-legend-item]'), (e) => [
      e.dataset.color,
      +e.dataset.count!,
    ]);
    const img = await read(),
      box = canvas.getBoundingClientRect(),
      dpi = devicePixelRatio;
    const panels = boxes.map((el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return [
        Math.round((r.x - box.x) * dpi),
        Math.round((r.y - box.y) * dpi),
        Math.round(r.width * dpi),
        Math.round(r.height * dpi),
      ];
    });
    // The basemap spans the viewport. Guerry keeps its projected aspect ratio.
    const [fw,fh]=boxes[0].fit!.map((x: number)=>x*dpi);
    const [mx,my,mw,mh]=panels[0];
    panels[0]=[mx+Math.round((mw-fw)/2),my+Math.round((mh-fh)/2),Math.round(fw),Math.round(fh)];
    function rgb(i: number, u: number, v: number) {
      const [x, y, w, h] = panels[i];
      const clamp = (t: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(t * n)));
      const off = 4 * ((y + clamp(v, h)) * img.width + x + clamp(u, w));
      return img.pixels.subarray(off, off + 3);
    }
    const paper=document.documentElement.dataset.appearance==='dark'?[20,29,39]:[255,255,255];
    const orange = ([r, g, b]: Uint8Array) => r > 220 && g < 140 && b < 70;
    for (let i = 0; i < 85; i++) {
      const hit = selected.includes(i),
        key = scene.keys[i];
      const p = rgb(0, ...places[i] as [number,number]);
      const alpha = selected.length && !hit ? 80 / 255 : 1;
      check(p.every((v: number,j: number)=>Math.abs(v-(colors[i][j]*alpha+paper[j]*(1-alpha)))<=1.5),
        'wrong map class or selection fade '+key+' '+p+' '+colors[i]);
      const x = scene.rows[i * 4 + 2],
        y = scene.rows[i * 4 + 3];
      const occluded =
        !hit &&
        selected.some(
          (j: number) =>
            Math.hypot(
              (x - scene.rows[j * 4 + 2]) * panels[1][2],
              (y - scene.rows[j * 4 + 3]) * panels[1][3]
            ) <
            7 * dpi
        );
      if (!occluded) check(orange(rgb(1, x, y)) === hit, 'scatter ' + key);
    }
    const max = Math.max(...total);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < max; j++)
        check(orange(rgb(2, (i + 0.5) / 8, 1 - (j + 0.5) / max)) === j < bins[i], 'histogram ' + i);
    records[label] = { keys, statistics, total, bins, colors, theme, legend, rev };
  }
  if (GEODA_LAYER_ROUNDTRIP) return roundtrip(ctx,{check,until,q,frame,test,brush,records,report});
  // Each import restores its own background. The pixel checks above use
  // plain paper for their alpha calculation. layers.ts tests compositing.
  async function usePlainPaper() {
    if (!state().scene.project?.background) return;
    await ctx.editLayer({action:'background',value:false});
    await settled();
    check(!state().scene.project.background, 'Thematic pixel test requires plain paper');
  }
  await usePlainPaper();
  await test('initial');
  if (GEODA_SELECTION_TOOLS) {
    const links: Record<string,{keys: string[]; bins: number[]}>={};
    if(q('.table-host').hidden)q('[data-tool=TABLE]').click();
    await until(()=>!q('.table-host').hidden);
    const calculator=await driveFieldCalculator();
    const measured=await exerciseSelection({drive:selectionAction,features,async verify(label: string,keys: string[],op: () => unknown){
      if(op) {
        const before=state();
        await op();
        await until(()=>state()!==before);
      }
      await settled();
      await test(label);
      check(JSON.stringify(keys)===JSON.stringify(records[label].keys),'selection '+label);
      links[label as keyof typeof links]={keys,bins:Array.from(records[label].bins)};
    }});
    const raw=await (await fetch('./native16.gdan')).text();
    check(await ctx.saveProject()===raw,'different subset');
    await load([new File([raw],'native16.gdan')]);
    await settled();
    check(await ctx.saveProject()===raw,'restore different subset');
    const catalog=await chooseTextbookSample('Carjackings');
    await until(()=>state().scene.keys.length===1412);
    await settled();
    await until(()=>q('#calculator-toggle') && q('tbody')?.dataset.epoch===state().epoch);
    async function tableMenu(id: string) {
      q('[data-menu="Table"]').click();
      await until(()=>q('[data-command="table-'+id+'"]'));
      q('[data-command="table-'+id+'"]').click();
    }
    await tableMenu('calculate');
    await selectionDate('Month');
    await tableMenu('tool');
    await selectionAction('range',{mode:'new',column:'Month',min:'11',max:'11'});
    await until(()=>state().selected.length===207);
    await settled();
    const {selected,scene,bins}=state();
    const grid=await exerciseTableColumns();
    return report({passed:true,report:measured,links,byteIdentical:true,ui17:{passed:true,catalog,calculator,grid},
      november:{keys:Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort(),bins:Array.from(bins)}});
  }
  if (GEODA_LARGE_LAYER) {
    const result=await exerciseLarge(sqlAction,createLarge);
    await settled();
    const source=await (await fetch('./large15.gdan')).blob();
    const raw=await source.text();
    check(source.size>64*1024*1024,'project size');
    const local=await ctx.saveProject();
    check(local===raw,'large project bytes differ');
    await load([new File([source],'large15.gdan')]);
    await settled();
    const {scene,selected}=state();
    check(scene.rowCount===120000 && selected.length===1 && selected[0]===0,'restore selection');
    check(await ctx.saveProject()===raw,'restore bytes differ');
    return report({passed:true,...result,rows:scene.rowCount,selected:selected.length,
      bytes:source.size,last:scene.keys.at(-1),byteIdentical:true});
  }
  if (GEODA_SPATIAL_OPERATIONS) {
    const links: Record<string,{keys: string[]; bins: number[]}>={};
    const measured=await exerciseSpatialOperations({
      drive:spatialOperationAction, features, capture:async()=>{},
      async verify(label: string, expected: unknown, operation: () => unknown) {
        if (operation) {
          const seq=state();
          if (typeof operation==='string') brush(['MAP','SCATTER','BIN'].indexOf(operation));
          else await operation();
          await until(()=>state()!==seq);
        }
        await settled();
        await test(label);
        const {keys,bins}=records[label];
        if (expected) check(JSON.stringify(keys)===JSON.stringify(expected),'bad keys '+label);
        links[label as keyof typeof links]={keys,bins:Array.from(bins)};
      }
    });
    const raw=await (await fetch('./native15.gdan')).text();
    const local=await ctx.saveProject();
    await load([new File([raw],'native15.gdan')]);
    await settled();
    check((await ctx.saveProject())===raw,'restore different');
    await test('restored');
    const project=state().scene.project.layers;
    await ctx.editLayer({action:'activate',index:1});
    await settled();
    const regions=await spatialOperationAction('read');
    check(JSON.stringify(regions)===JSON.stringify(measured.renamed),'restored regions');
    return report({passed:true,report:measured,links,project,byteIdentical:local===raw,
      restored:records.restored.keys,regions,worker:workerInfo()});
  }
  if (GEODA_DATA_MANAGER) {
    const links: Record<string,{keys: string[]; bins: number[]}>={};
    const measured=await exerciseDataManager({
      drive:dataManagerAction,sql:sqlAction,capture:async()=>{},
      file:new File([await (await fetch('./regions.fgb')).blob()],'regions.fgb'),
      async verify(label: string, expected: unknown, operation: () => unknown) {
        if (operation) {
          const seq=state();
          if (typeof operation==='string') brush(['MAP','SCATTER','BIN'].indexOf(operation));
          else await operation();
          await until(()=>state()!==seq);
        }
        await settled();
        await test(label);
        const {keys,bins}=records[label];
        if (expected) check(JSON.stringify(keys)===JSON.stringify(expected),'bad keys '+label);
        links[label as keyof typeof links]={keys,bins:Array.from(bins)};
      }
    });
    const raw=await (await fetch('./native14.gdan')).text();
    const local=await ctx.saveProject();
    check(local===raw,'different native and web projects');
    await load([new File([raw],'native14.gdan')]);
    await settled();
    check((await ctx.saveProject())===raw,'restore different');
    await test('restored');
    await ctx.editLayer({action:'activate',index:0});
    await settled();
    await test('original');
    return report({passed:true,report:measured,links,project:state().scene.project.layers,byteIdentical:true,
      restored:records.restored.keys,original:records.original.keys,worker:workerInfo()});
  }
  if (GEODA_SQL) {
    const links: Record<string,{keys: string[]; bins: number[]}>={};
    const file=async (name: string)=>new File([await (await fetch('./'+name)).blob()],name);
    const measured=await sqlExercise({
      files:{scatter:[],hist:[]},drive:sqlAction,capture:undefined,
      async verify(label: string, expected: LegacyRecord, operation: () => unknown) {
        if (operation) {
          if (typeof operation==='string') brush(['MAP','SCATTER','BIN'].indexOf(operation));
          else await operation();
        }
        if(expected.length) await until(()=>JSON.stringify(Array.from(state().selected as ArrayLike<number>,i=>state().scene.keys[i]).sort())===JSON.stringify(expected));
        await settled();
        await test(label);
        const {keys,bins}=records[label];
        links[label as keyof typeof links]={keys,bins:Array.from(bins)};
      },
      upload:async (name: string)=>sqlAction('file',name,await file(name)),
      async load(name: string,add: boolean|'overlay') {
        const epoch=state().epoch;
        await load([await file(name)],undefined,add);
        if(state().epoch===epoch)throw Error(q('.alert')?.textContent || 'GDAL epoch '+name);
        await settled();
      }
    });
    return report({passed:true,report:measured,links,worker:workerInfo()});
  }
  if (GEODA_BRUSH_GESTURES) return report(await replayBrush(ctx,test,check,records));
  if (GEODA_BOX_LESSON) {
    const verify = async (name: string, keys: string[], action: () => unknown) => {
      await action();
      await until(() => Array.from(state().selected as ArrayLike<number>, i => state().scene.keys[i]).sort().join() === keys.join());
      await settled();
      await test(name);
    };
    const map = await exerciseMap(boxMapAction, verify,
      () => q('.table-host tbody tr[data-key="79"]').click());
    q('[data-menu=Explore]').click();
    await until(() => q('[data-command=box]'));
    q('[data-command=box]').click();
    const result = await exercise(boxAction, verify,
      () => q('.table-host tbody tr[data-key="79"]').click());
    return report({...result, map, records, worker:workerInfo()});
  }
  await test('map Paris', () => brush(0));
  if(GEODA_MAP_PIXELS){
    check(records['map Paris'].keys.length===1,'Expected Paris');
    const {pixels}=await import('./layers.ts');
    return report({records,pixels:await pixels()});
  }
  await test('scatter', () => brush(1));
  await test('histogram', () => brush(2));
  q('[data-column=Litercy]').click();
  await until(() => q('tbody tr')?.dataset.key === '19');
  await test('sorted view');
  await test('table first row', () => row(0));
  await test('table Shift range', () => row(2, { shiftKey: true }));
  await test('undo', () => q('#UNDO').click());
  await test('table toggle', () => row(1, { metaKey: true }));
  await test('table subtract', () => row(0, { altKey: true }));
  await test('clear', () => q('#CLEAR').click());
  const transfer = new DataTransfer();
  for (const ext of ['shp', 'dbf', 'prj', 'cpg', 'shx']) {
    const name = 'Guerry.' + ext;
    transfer.items.add(new File([await (await fetch('./guerry/' + name)).blob()], name));
  }
  await test('shp', () => {
    const file = q('input[type=file]')!;
    (file as HTMLInputElement).files = transfer.files;
    file.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await usePlainPaper();
  await test('shp map', () => brush(0));
  await test('shp scatter', () => brush(1));
  await test('shp histogram', () => brush(2));
  await test('shp table', () => row(0));
  await test('shp clear', () => q('#CLEAR').click());
  for (const [field, v] of [
    ['field', 'Crm_prs'],
    ['k', 4],
    ['method', 'equal'],
    ['method', 'jenks'],
    ['x', 'Wealth'],
    ['y', 'Infants'],
  ]) {
    await test('theme ' + v, () => {
      const el = q('#theme-' + field)!;
      (el as HTMLInputElement).value = String(v);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  await test('new axes', () => brush(1));
  step = 'device recovery';
  const before = state(),
    device = ctx.renderer,
    pixels = await read();
  device.loseDevice();
  for (let i = 0; i < 180 && (!ctx.renderer || ctx.renderer === device); i++) await frame();
  check(ctx.renderer && ctx.renderer !== device, 'GPU replacement failed');
  await settled();
  await frame();
  const restored = await read();
  check(
    state() === before &&
      pixels.width === restored.width &&
      pixels.height === restored.height &&
      pixels.pixels.every((v: number, i: number) => v === restored.pixels[i]),
    'restored frame mismatch'
  );

  step = 'failed import';
  await load([new File(['{'], 'bad.geojson')]);
  await until(() => q('.alert'), true);
  check(state() === before, 'failed import did not preserve selection');
  q('.alert button').click();
  await until(() => !q('.alert'), true);
  step = 'Worker recovery';
  const workerRecovery = [];
  for (let run = 1; run <= 3; run++) {
    await frame();
    await frame();
    await settled();
    const last = state();
    const b = boxes[1].getBoundingClientRect();
    function point(type: string, fraction: number) {
      boxes[1].dispatchEvent(
        new PointerEvent('pointer' + type, {
          clientX: b.left + b.width * fraction,
          clientY: b.top + b.height * fraction,
          button: 0,
          bubbles: true,
          pointerId: 9,
        })
      );
    }
    point('down', 0.05);
    point('move', 0.94);
    await settled();
    check(state().selected.length !== last.selected.length, 'missing preview before termination ' + run + ' ' + state().selected.length + ' ' + q('.alert')?.textContent);
    point('move', 0.25);
    const start = performance.now();
    ctx.terminateWorker();
    await settled();
    const now = state();
    check(
      workerInfo().restarts === run &&
        now.epoch !== last.epoch &&
        now.selected.join(',') === before.selected.join(',') &&
        !now.undo &&
        JSON.stringify(now.scene.theme) === JSON.stringify(before.scene.theme) &&
        JSON.stringify(now.statistics) === JSON.stringify(before.statistics) &&
        (q('tbody') as HTMLTableSectionElement).querySelectorAll<HTMLElement>('[aria-selected=true]').length === now.selected.length &&
        q('.alert')?.textContent.includes('Worker restarted'),
      'lost state after Worker failure'
    );
    workerRecovery.push({
      ms: performance.now() - start,
      from: last.epoch,
      to: now.epoch,
      revision: last.rev,
    });
    q('.alert button').click();
    await frame();
  }
  step = 'stale page on data change';
  q('[data-column=Litercy]').click();
  await load([new File([await (await fetch('./Guerry.geojson')).blob()], 'Reload.geojson')]);
  await settled();
  check(
    state().epoch !== before.epoch &&
      !state().selected.length &&
      q('tbody tr').dataset.key === features[0].properties.CODE_DE,
    'stale sorted page after load'
  );
  const adapter = await navigator.gpu.requestAdapter();
  await report({
    records,
    worker: workerInfo(),
    recovered: true,
    workerRecovery,
    browser: navigator.userAgent,
    adapter: adapter!.info.vendor,
    architecture: adapter!.info.architecture,
    dpr: devicePixelRatio,
  });
}
let launched = false;
mount((ctx) => {
  launched = true;
  run(ctx).catch(fail);
}).catch(fail);
setTimeout(() => {
  if (!launched) fail(document.body.innerText.slice(0, 300));
}, 7000);
