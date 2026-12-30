import {scenarioName} from '../tests/integration/scenario-name.mts';
import assert from 'node:assert/strict';
import { nativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { witnesses } from './witness.mts';



import * as Visit from '../apps/shared/visit.ts';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
import * as electron from 'electron';
// End-to-end checks run in Electron main with the real toolbar, table and
// three Metal surfaces. Expectations are derived independently of Rust.
type Point=[number,number];
type Props={Litercy:number;Crm_prs:number;CODE_DE:string};
type Layouts=Record<'Map'|'Scatter'|'Histogram',{origin:Point;scale:Point;dpi:number}>;
type Frame={keys:string[];statistics:unknown;total:number;bins:number[];colors:number[][];drawn:number;layouts:Layouts};
type Row=Record<string,unknown>;
export type Host={
  studies:ReturnType<typeof import('../apps/desktop/studies.mts').studies>;
  studyResults:Row[];getTable():electron.BrowserWindow|undefined;getToolbar():electron.BrowserWindow;
  mapPanel(id:string):void;getState():import('../apps/desktop/main.mts').Active;click(id:string):unknown;
  send(cmd:Row):void;openFile(file:string,options?:unknown,add?:boolean):void;openSpatial(file:string):Promise<void>;
  previewCsv(file:string):Promise<void>;saveFile(file:string):void;saved:Row[];evidence:Row[];errors:Row[];
  cancelAnalysis():void;reports:Row[];spatialVisible():boolean;allVisible():boolean;brushReports:Row[];
  brush(kind:string):void;demo(name:string):string;
};
const delay = (ms:number) => new Promise((resolve) => setTimeout(resolve, ms));
export async function until<T,>(check:()=>T|Promise<T>, label:string):Promise<NonNullable<T>> {
  for (let i = 0; i < 200; i++) {
    const result = await check();
    if (result) return result;
    await delay(25);
  }
  throw Error('Timed out: ' + label);
}
const bin = (p:Props) => Math.min(7, Math.floor(((p.Litercy - 12) * 8) / 62));
const bins = (rows:Props[]) =>
  rows.reduce((a, p) => {
    a[bin(p)]!++;
    return a;
  }, Array<number>(8).fill(0));
function surface(kind:keyof Layouts, n:number, layouts:Layouts) {
  const image = nativeImage.createFromPath(path.join(process.env.GEODA_CAPTURE!, kind + '-' + n + '.png'));
  assert(!image.isEmpty(), kind);
  const pixels = image.toBitmap(),
    { width } = image.getSize();
  const { origin, scale, dpi } = layouts[kind];
  function rgb([u, v]:Point) {
    const x = Math.floor((origin[0] + u * scale[0]) * dpi),
      y = Math.floor((origin[1] + v * scale[1]) * dpi);
    const k = (y * width + x) * 4;
    assert(k>=0&&k+2<pixels.length);
    return [pixels[k + 2]!, pixels[k + 1]!, pixels[k]!] as const;
  }
  function orange(point:Point) {
    const [r, g, b] = rgb(point);
    return r > 220 && g < 140 && b < 70;
  }
  orange.rgb = rgb;
  return orange;
}
export async function link ({
  studies,
  studyResults,
  getTable,
  getToolbar,
  mapPanel,
  getState,
  click,
  send,
  openFile,
  openSpatial,
  previewCsv,
  saveFile,
  saved,
  evidence,
  errors,
  cancelAnalysis,
  reports,
  spatialVisible,
  allVisible,
  brushReports,
  brush,
  demo,
 }:Host) {
  const {features}:{features:(Parameters<typeof witnesses>[0][number]&{properties:Props})[]}=JSON.parse(fs.readFileSync(demo('Guerry.geojson'),'utf8'));
  function lastFrame(){
    const frame=evidence.at(-1);
    assert(frame&&Array.isArray(frame.keys)&&frame.layouts,'Missing GPU evidence');
    return frame as Frame;
  }
  const places = witnesses(features);
  const records:Record<string,{keys:string[]}&Row> = {};
  const toolbar = (code:string) => getToolbar().webContents.executeJavaScript(code);
  const record = async (label:string) => {
    const { keys, statistics, total, bins, colors } = lastFrame();
    const { theme, rev } = getState();
    if (!keys.length) {
      const map = surface('Map', 0, lastFrame().layouts);
      places.forEach((place, i) => assert.deepEqual(map.rgb(place), colors[i], label + ' class ' + i));
    }
    const legend = await until(async () => {
      const items = await toolbar(
        `Array.from(document.querySelectorAll('[data-legend-item]'),e=>[e.dataset.color,+e.dataset.count])`
      );
      return JSON.stringify(items) === JSON.stringify(Array.from(theme.legend as {color:string;count:number}[],(l) => [l.color, l.count])) && items;
    }, label + ' legend');
    records[label] = { keys: keys.slice().sort(), statistics, total, bins, colors, theme, legend, rev };
  };
  const props = features.map((f) => f.properties);
  const max = Math.max(...bins(props));
  assert.equal(props.length, 85);
  const js = (script:string) => getTable()!.webContents.executeJavaScript(script);
  const snapshot = () =>
    js(`(()=>{
    const b=document.querySelector('tbody');
    if(!b||b.closest('table').ariaBusy==='true')return null;
    const rows=Array.from(b.rows);
    return {rev:b.dataset.rev,epoch:b.dataset.epoch,first:rows[0]?.dataset.key,
      keys:rows.filter(r=>r.getAttribute('aria-selected')==='true').map(r=>r.dataset.key).sort(),count:rows.length};
  })()`);
  async function check(label:string, keys:string[], operation?:()=>unknown) {
    const before = getState().seq;
    if (operation) {
      await operation();
      await until(() => getState().seq > before, label + ' Rust');
    }
    const state = getState();
    const page = await until(async () => {
      const v = await snapshot();
      return v?.rev === state.rev && v.epoch === state.epoch && v;
    }, label + ' table');
    assert.equal(page.count, 85);
    assert.equal(state.selected, keys.length, label);
    const frame = lastFrame();
    assert.deepEqual(page.keys, keys, label + ' table keys');
    assert.deepEqual(frame.keys.slice().sort(), keys, label + ' mask');
    const counts = bins(props.filter((p) => keys.includes(p.CODE_DE)));
    assert.deepEqual(frame.bins, counts);
    assert.equal(frame.drawn, state.hasAnalysis ? 6 : 3);
    const map = surface('Map', keys.length, frame.layouts);
    const scatter = surface('Scatter', keys.length, frame.layouts);
    const hist = surface('Histogram', keys.length, frame.layouts);
    const paper=electron.nativeTheme.shouldUseDarkColors?[20,29,39]:[255,255,255];
    props.forEach((p, i) => {
      const expected = keys.includes(p.CODE_DE);
      const rgb=map.rgb(places[i]!),alpha = keys.length && !expected ? 80 / 255 : 1;
      assert(rgb.every((v,j)=>Math.abs(v-(frame.colors[i]![j]!*alpha+paper[j]!*(1-alpha)))<=1.5),
        label+' polygon '+p.CODE_DE+' '+rgb+' '+frame.colors[i]);
      const xy:Point = [(p.Litercy - 12) / 62, (37014 - p.Crm_prs) / 31131];
      // Selected points are drawn last. Unselected centers can be occluded.
      const occluded =
        !expected &&
        props.some(
          (q) =>
            keys.includes(q.CODE_DE) &&
            Math.hypot(
              ((p.Litercy - q.Litercy) * frame.layouts.Scatter.scale[0]) / 62,
              ((p.Crm_prs - q.Crm_prs) * frame.layouts.Scatter.scale[1]) / 31131
            ) < 7
        );
      if (!occluded) assert.equal(scatter(xy), expected, label + ' scatter ' + p.CODE_DE);
    });
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < max; j++) {
        assert.equal(hist([(i + 0.5) / 8, 1 - (j + 0.5) / max]), j < counts[i]!, label + ' bin ' + i);
      }
    assert(getTable()!.isVisible());
    await record(label);
    console.log('PASS', label, 'epoch', state.epoch, 'rev', state.rev, 'keys', keys.join(','));
  }
  const book=Visit.nativeVisit(process.env);
  await until(()=>toolbar("!!document.querySelector('[data-tool=TABLE]')"),'toolbar ready');
  if(book===31){
    if(getTable())throw Error('Unexpected table for spatial data');
    return require('../tests/integration/scenarios/'+scenarioName(book)+'.desktop.cjs')({getState,getTable,getToolbar,previewCsv,studies,until,evidence,errors,openFile});
  }
  await click('TABLE');
  await until(()=>getTable()&&!getTable()!.webContents.isLoading(),'explicit table open');
  await check('initial', []);
  await until(allVisible, 'three distinct native windows (strict mode requires an unlocked display)');
  const scatter = [
    '01',
    '15',
    '16',
    '17',
    '31',
    '32',
    '33',
    '38',
    '42',
    '45',
    '47',
    '59',
    '61',
    '64',
    '69',
    '71',
    '76',
    '79',
    '89',
  ];
  const hist = ['11', '12', '15', '31', '38', '40', '42', '47', '66', '71', '72', '85'];
  if(book) {
    const driver=require('../tests/integration/scenarios/'+scenarioName(book)+'.desktop.cjs');
    return driver({getState,getTable,getToolbar,previewCsv,studies,until,evidence,errors,openFile,mapPanel,
      ...([33,43,68,72].includes(book)?{brush,brushReports}:{})});
  }
  if (process.env.GEODA_SELECTION16==='1') {
    await usePlainPaper();
    return require('../tests/integration/desktop-selection.cjs')({
      features,check,js,getState,getTable,getToolbar,until,errors,evidence,saveFile,saved
    });
  }
  if (process.env.GEODA_LARGE15 === '1')
    return require('../tests/integration/desktop-large-layers.cjs')({js,getState,openFile,errors,saveFile,saved});
  if (process.env.GEODA_DATA15 === '1')
    return require('../tests/integration/desktop-spatial-operations.cjs')({
      features, check, js, getState, getTable, until, brush, scatter, errors, evidence, saveFile, saved,
    });
  if (process.env.GEODA_DATA14 === '1')
    return require('../tests/integration/desktop-data-manager.cjs')({
      check, js, getState, getTable, until, brush, scatter, hist, errors, evidence, saveFile, saved, send,
    });
  if (process.env.GEODA_SQL13 === '1')
    return require('../tests/integration/desktop-sql.cjs')({
      check, js, getState, openSpatial, getTable, until, brush, scatter, hist, errors, evidence,
    });
  if (process.env.GEODA_BRUSH12 === '1')
    return require('../tests/integration/desktop-brush.cjs')({
      check, brush, brushReports, evidence, errors, until, getState, snapshot, js, send, reports, spatialVisible, surface,
    });
  if (process.env.GEODA_CHAPTERS === '1')
    return require('../tests/integration/desktop-chapters.cjs')({
      studies,errors,getState,js,snapshot,evidence,until
    });
  if (process.env.GEODA_M9 === '1') {
    const {boxMapAction,exerciseMap}=require('../tests/integration/box-map.cjs');
    const {boxAction,exercise}=require('../tests/integration/box-lesson.cjs');
    const map = await exerciseMap((...args:unknown[])=>toolbar(
      '(' + boxMapAction.toString() + ')(...' + JSON.stringify(args) + ')'
    ), check, ()=>js(`document.querySelector('tbody tr[data-key="79"]').click()`));
    await click('box');
    const {win} = await until(() => [...studies.views.values()].find(v=>v.kind==='box'), 'box');
    await until(() => win.isVisible() && !win.webContents.isLoading() &&
      win.webContents.getURL().includes('study.html'), 'Box Plot');
    const drive = (...args:unknown[]) => win.webContents.executeJavaScript(
      '(' + boxAction.toString() + ')(...' + JSON.stringify(args) + ')'
    );
    const result = await exercise(drive, check,
      () => js(`document.querySelector('tbody tr[data-key="79"]').click()`));
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(process.env.GEODA_RESULTS!, 'native-box.json'),
      JSON.stringify({...result,map,records},null,2));
    return;
  }
  if (process.env.GEODA_M5 === '1')
    return require('../tests/integration/desktop-models.cjs')({
      studies,
      studyResults,
      getState,
      getToolbar,
      getTable,
      spatialVisible,
      send,
      openFile,
      errors,
      evidence,
      js,
      snapshot,
      until,
      check,
      brush,
      toolbar,
      click,
      surface,
    });
  if (process.env.GEODA_M4 === '1')
    return require('../tests/integration/desktop-spatial.cjs')({
      getState,
      getToolbar,
      getTable,
      previewCsv,
      send,
      openFile,
      saveFile,
      saved,
      errors,
      evidence,
      js,
      snapshot,
      until,
      check,
      brush,
      scatter,
      hist,
      toolbar,
      demo,
      records,
      click,
      places,
      surface,
      reports,
      spatialVisible,
      delay,
      cancelAnalysis,
    });
  const runLayerChecks = () =>
    require('../tests/integration/desktop-layers.cjs')({
      getState,
      previewCsv,
      send,
      openFile,
      saveFile,
      saved,
      errors,
      evidence,
      js,
      snapshot,
      until,
      check,
      brush,
      scatter,
      hist,
      toolbar,
      demo,
      records,
    });
  if (process.env.GEODA_M3 === 'return') return runLayerChecks();
  // Match browser.ts. Composite against plain paper in the active appearance.
  async function usePlainPaper() {
    const {epoch, project} = getState();
    if (!project.background) return;
    send({op:'layer', epoch, edit:{action:'background', index:0, value:false}});
    await until(() => !getState().project.background, 'plain map background');
  }
  await usePlainPaper();
  await check('map Paris', ['75'], () => brush('MAP'));
  const paris = getState();
  await check('device recovery', ['75'], () => brush('DEVICE'));
  assert.equal(getState().rev, paris.rev);
  assert.equal(getState().epoch, paris.epoch);
  await check('scatter', scatter, () => brush('SCATTER'));
  await check('histogram', hist, () => brush('BIN'));
  await js(`document.querySelector('[data-column="Litercy"]').click()`);
  await until(async () => (await snapshot())?.first === '19', 'ascending Litercy');
  await check('sorted view', hist);
  await check('table first row', ['19'], () => js('document.querySelector("tbody tr").click()'));
  await check('table Shift range', ['03', '18', '19'], () =>
    js(
      `document.querySelectorAll('tbody tr')[2].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}))`
    )
  );
  assert(Math.abs(getState().slope! - 9078.5) < 1e-9);
  const capture = await getTable()!.webContents.capturePage();
  fs.writeFileSync(path.join(process.env.GEODA_CAPTURE!, 'Table-3.png'), capture.toPNG());
  await check('undo', ['19'], () => click('UNDO'));
  await check('table toggle', ['03', '19'], () =>
    js(
      `document.querySelectorAll('tbody tr')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,metaKey:true}))`
    )
  );
  await check('table subtract', ['03'], () =>
    js(`document.querySelector('tbody tr').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}))`)
  );
  getTable()!.close();
  await until(() => !getTable(), 'close table');
  await click('TABLE');
  await until(() => getTable(), 'reopen table');
  await check('table reopened', ['03']);
  openFile(demo('4/7/4.pbf'));
  await until(() => errors.length, 'bad import');
  assert.equal(errors.shift()!.op, 'open');
  await check('rejected import retained dataset', ['03']);
  await check('clear', [], () => click('CLEAR'));
  openFile(demo('Points.geojson'));
  await until(() => getState().rows === 100000, 'import 100k');
  await until(async () => (await snapshot())?.first === 'row:1', 'first point');
  await js('document.querySelector("#next-page").click()');
  await until(async () => (await snapshot())?.first === 'row:101', 'page two');
  await js('document.querySelector("tbody tr").click()');
  await until(async () => (await snapshot())?.keys[0] === 'row:101', 'point selection');
  assert.deepEqual(lastFrame().keys, ['row:101']);
  await check('re-import Guerry', [], () => openFile(demo('Guerry.geojson')));
  assert.equal(getState().epoch, '3');
  send({ op: 'rows', epoch: '1', base: '0', mode: 'replace', keys: ['01'] });
  await until(() => errors.length, 'old epoch');
  assert.equal(errors.shift()!.error, 'StaleEpoch');
  await check('stale input ignored', []);
  await check('shp', [], () => openFile(demo('guerry/Guerry.shp')));
  await usePlainPaper();
  await check('shp map', ['75'], () => brush('MAP'));
  await check('shp scatter', scatter, () => brush('SCATTER'));
  await check('shp histogram', hist, () => brush('BIN'));
  await check('shp table', ['01'], () => js('document.querySelector("tbody tr").click()'));
  await check('shp clear', [], () => click('CLEAR'));
  let overview:electron.BrowserWindow|undefined;
  for (const [item, value] of [
    ['field', 'Crm_prs'],
    ['k', 4],
    ['method', 'equal'],
    ['method', 'jenks'],
    ['x', 'Wealth'],
    ['y', 'Infants'],
  ] as const) {
    const seq = getState().seq;
    if (item === 'x') {
      mapPanel('overviewVariables');
      overview = await until(() => electron.BrowserWindow.getAllWindows().find(win =>
        win.webContents.getURL().endsWith('?dialog=overview') && !win.webContents.isLoading()
      ), 'overview window');
      await until(() => overview!.webContents.executeJavaScript("!!document.querySelector('dialog[open] #theme-x')"), 'overview axes');
    }
    await (overview ?? getToolbar()).webContents.executeJavaScript(
      `(()=>{const el=document.getElementById('theme-${item}');el.value='${value}';el.dispatchEvent(new Event('change',{bubbles:true}))})()`
    );
    await until(() => getState().seq > seq && getState().theme[item] === value, 'apply ' + value);
    await record('theme ' + value);
  }
  overview!.close();
  assert.deepEqual(getState().theme.breaks, [13945, 19602, 26747]);
  const seq = getState().seq;
  brush('SCATTER');
  await until(() => getState().seq > seq, 'new axes');
  await until(async () => (await snapshot())?.rev === getState().rev, 'recomputed selection table');
  await record('new axes');
  assert.deepEqual((await snapshot()).keys, records['new axes']!.keys);
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(process.env.GEODA_CAPTURE!, 'desktop.json'), JSON.stringify(records, null, 2));
  if (process.env.GEODA_M3 === 'start') await runLayerChecks();
  console.log('PASS 12 directed links, GPU pixels, sorted table, undo, paging, reload, stale input');
};
