import {languages,languageKey} from '../apps/shared/languages.ts';
import {plotText} from '../apps/shared/translations.ts';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import tools from '../apps/shared/analysis-tools.json' with {type:'json'};
import menus from '../apps/shared/commands.json' with {type:'json'};
import extraProfiles from '../apps/shared/extensions.json' with {type:'json'};
import profileData from '../apps/shared/advanced.json' with {type:'json'};
import Textbook from './textbook.mts';
import ClassroomData from '../apps/shared/classroom.en.json' with {type:'json'};
import TextbookData from '../apps/shared/textbook.en.json' with {type:'json'};
import PracticeData from '../apps/shared/practice.json' with {type:'json'};
import * as ClassroomFiles from './classroom-files.mts';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
// Produce a self-contained, offline chapter index for either client.
// Only the freshly verified export includes measured answers.

type Chapter=Record<string,unknown>&{id:string;scope:string;volume:number;chapter:number;source:string;title:string;goal:string;data:string;
  steps:string[];expected:object;observed:object;trials?:object[];book?:ReturnType<typeof Textbook>[string]|undefined};
type Output={values:number[];metrics:Record<string,number>;cost?:number;within?:number;withinSS?:number;cutoff?:number};
type Input=Output&{sample?:string|undefined;options:object;x:string[];method:string};
type Measured={method:string;sample:string;fields:string[];params:Record<string,string>;output:Output;group:{keys:unknown[]}};
type Profile={id:string;menu:string};
const profiles:Record<string,Profile>=profileData,more:Record<string,Profile>=extraProfiles;
const commands:Record<string,Record<string,string>>=menus;
const limits:Record<string,string> = {
  rate: '下表是原始率。进阶练习中空间平滑使用 Queen 邻接，包含中心地区。',
  change: '两个时期共用一个地图色阶，Change 视图显示增减方向。仅比较配对截面。',
  knn: '包围框中心的球面近邻，距离并列时按行号排序。',
  lagmean: '以 Queen 邻接行标准化。可查看每行结果，不改写原始表格。',
  bivariate: '比较两个方向的斜率，未做置换推断。',
  correlogram: '按球面距离分三组，末组没有上界。按组选择的是与首行构成该距离段的邻居。',
  geary: '样本标准分之差的平方均值。仅报告局部统计量。',
  localproduct: 'X 的标准分乘 Y 标准分的 Queen 空间滞后。仅报告局部统计量。',
  joins: '所选阈值及以上记为 1。使用 Queen 邻接，未做随机化检验。',
  dbscan: 'DBSCAN* 只对核心点分组，最少点数包括自身。Spirals 是合成平面坐标，请勿作地理解释。',
  correction: '按有效检验数作 Bonferroni 校正。校正阈值低于置换分辨率时，不能据此排除关联。',
  scale: '两个数值变量，按样本标准差标准化。',
  pca: '两个标准化变量的相关矩阵，坐标为前两个主成分得分。',
  mds: '标准化欧氏距离的经典 MDS，核对距离重构误差。未做迭代 SMACOF。',
  sne: '下表是给定带宽及其两倍的首行近邻概率练习。进阶任务比较 t-SNE 的近邻保留率。',
  medoids: '从 K Means 的既定分组中选代表点，没有迭代重分配。',
  ncut: '下表评估 K Means 分组的切边与归一化割。进阶任务使用谱嵌入重新分组。',
  connected: '检查各组的 Queen 连通分量，不修改分组。',
  constrained: '按相邻地区属性差做约束单链接，只涵盖一种空间约束聚类。',
  relocate: '下表评价一次可行的边界移动。进阶任务比较固定区数的 AZP 和按约束搜索区数的 max-p。',
  agreement: '比较 Ward 和 K Means 分区，不要求组编号一致。'
};

const extensions:Record<string,[string,string]>={
  medoids:['K Medoids','运行 BUILD 与 FastPAM。设 3 组并选择 Euclidean。点击 Medoids 核对代表行，再用 Manhattan、4 组并关闭 Fast Swap。'],

  sne:['t-SNE','用默认参数运行，点击 Play 查看迭代过程。将 Perplexity 改为 10、Learning Rate 改为 12、Iteration Switch Momentum 改为 100、Seed 改为 42，重新运行并比较近邻保留率。'],
  ncut:['Spectral','先用 K-NN 和 8 个近邻分成 3 组，再用 Gaussian、Sigma 0.75、Seed 2026 分成 4 组。比较地图和归一化割。'],
  relocate:['AZP','先用 Queen 分为 4 区，再将 Method 改为 AZP-Tabu，设 6 区、Seed 77、Re-runs 4、ConvTabu 25。检查连通性和组内平方和。']
};
function classroomSteps(c:Chapter):Chapter {
  if (c.id === '1.05') return {...c, scope:'ui', steps:[
    '在 Guerry 中把 Map 变量改为 Donatns。Method 选 Box Map，Hinge 选 1.5。',
    '点 Upper outlier 图例，对照高亮行和箱线图。从表格改选 79，观察图例计数。',
    '点 Clear，把 Hinge 改为 3，再选 Upper outlier 并比较行键。'
  ], limit:'核对两个上界和六类计数。下表给出 1.5 倍时的上端离群值。'};
  if (c.scope==='ui') {
    if(['1.01','1.07','1.08'].includes(c.id)) return {...c,steps:[...c.steps,
      '在地图或散点图拖出选框。松开后从框内按住拖动，观察表格和直方图连续更新。',
      '拖动中按 Esc 还原。在框外重画，按 Shift 追加。右键仅收起框，按 Esc 清除选择。']};
    return c;
  }
  const [method,tool]=Object.entries(tools).find(([,t])=>t.id===c.id)!;
  const sample={'SIDS NC':'SIDS North Carolina',Spirals:'Spirals (synthetic)',Chicago:'Chicago Community Areas'}[c.data]||c.data;
  const settings=[tool.x.join('、'),...Object.entries(tool.options).map(([k,v])=>k+' = '+v)].filter(Boolean).join('，');
  const extension=extensions[method];
  return {...c, title:extension?c.title+' · '+extension[0]:c.title, scope:'ui', steps:[
    '从 Sample Data 打开 '+sample+'，进入 '+tool.menu+' → '+commands[tool.menu]![method]+'。',
    '按顺序设置 '+settings+'，点击 Run。',
    ...c.steps,
    '点击结果分组，对照地图与表格，再从表格反向选择一行。',
    ...(method==='correction'?['在 Space → Inference Settings 选择 Litercy、Queen、Seed 12345 和显著性水平 0.05。比较 999 与 9999 次置换的最小 p 和 FDR cutoff。点击 All unadjusted 和 FDR，核对地图和表格。']:[]),
    ...(method==='sne'?['打开 Sample Data → US Homicides · 1980 & 1990。以 hr、ue、rd 运行 t-SNE，设 Perplexity 10、Learning Rate 200、500 轮和 Seed 42。框选邻域，松开后拖动框内任意一点，对比表格高亮。一个县的两期记录在地图上重叠，请用表格中的县年键区分。']:[]),
    ...(method==='relocate'?['在 Chicago 选 Initial Regions 为 ogc_fid，4 个区用 1–4 号行作种子。再打开 US Homicides · Counties，选 hr90、ue90、rd90，设 8 区与 Queen，不指定种子列。']:[]),
    ...(method==='relocate'?[
      '重新打开 Chicago Community Areas，进入 Clusters → AZP。使用默认变量和 Queen，设 4 区、Min Region Size 5、Max Region Size 26。上下限列均用 medinc，最小合计 200000，最大合计 1830000。运行后展开 Check constraints，点区号查成员。',
      '进入 Clusters → max-p。无需指定区数。先用默认 6 个社区的下限，再试 AZP-Tabu、Re-runs 7、ConvTabu 10、最少 4 个社区、medinc 合计至少 350000。最后选 Rook、AZP-SA，设 Re-runs 5、Max Iteration 3、最少 5 个社区和 medinc 合计至少 250000。比较区域数和组内平方和。medinc 为示例约束列，各区收入中位数之和不代表总收入。'
    ]:[]),
    ...(method==='ncut'?['打开 Natural Earth · Populated Places。用 longitude、latitude，K-NN 设 16，3 组，Re-runs 20。改用 Gaussian、Sigma 0.75，比较空间分区。南极站只在地图显示时截到 Web Mercator 边界。']:[]),
    ...(method==='rate'?['进阶练习　Map → Rates-Calculated Map。使用 sid74 和 bir74，依次试验 Excess Risk、Empirical Bayes、Spatial Rate、Spatial Empirical Bayes。保持 4 类，率的乘数为 1000。再换成 sid79 和 bir79。']:[]),
    ...(extension?['进阶练习　重新打开 Chicago Community Areas，进入 Clusters → '+extension[0]+'，选择 unemprt、lt_high、medinc。'+extension[1], '点击图中的一个地区，再从 Table 选择另一行。用 Save Results CSV 核对行键。']:[])
  ], limit:limits[method]};
}

// Keep numeric answers out of the study UI and its driver. Only the workbook
// reads the frozen original and, after verification, the two measured hosts.
function advancedExercises(chapters:Chapter[], measured:Measured[]|null|undefined, extended:boolean) {
  const reference = <T=Input[],>(name:string):{cases:T} => require('../tests/reference/' + name + '-legacy.json');
  const format = (n:number|undefined) => {assert(typeof n==='number');return Number(n.toPrecision(8)).toString()};
  const counts = (labels:number[]) => Array.from({length:Math.max(...labels)}, (_,i) =>
    labels.filter(label=>label===i+1).length).join(' / ');
  const summary = (name:string,c:Output) => {
    if (name==='tsne') return 'KL '+format(c.metrics.kl)+' · 5 近邻保留率 '+format(c.metrics.overlap!*100)+'%';
    if (name==='azp'||name==='maxp') return counts(c.values)+' · 组内平方和 '+format(c.withinSS??c.metrics.withinSS);
    if (name==='spectral') return counts(c.values)+' · 嵌入平方和 '+format(c.within??c.metrics.within);
    if (name==='pam') return counts(c.values)+' · 总相异度 '+format(c.cost??c.metrics.cost);
    if (name==='inference') return 'FDR '+format(c.cutoff??c.metrics.fdr)+' · 显著 '+c.values.filter(v=>v===1).length+' 行';
    return 'Ashe · '+format(c.values[0]);
  };
  const regional=!measured||measured.some(c=>c.method==='maxp');
  function add(id:string,name:string,c:Input) {
    const chapter=chapters.find(ch=>ch.id===id);
    assert(chapter);
    const opts = Object.entries(c.options);
    const title = commands[profiles[name]?.menu??more[name]?.menu??'Rates']![name];
    const trial:Record<string,unknown> = {
      title:c.sample?title+' · '+c.sample:title, variables:c.x.join(' · '),
      params:opts.map(([k,v])=>k+' = '+v).join('  ·  '),
      original:summary(name,c)
    };
    if (measured) {
      const matches=measured.filter(r=>r.method===name&&(!c.sample||r.sample===c.sample)&&
        (name!=='azp'||Object.entries({...profileData.azp.options,...c.options}).every(([key,v])=>r.params[key]===String(v)))&&r.fields.join()===c.x.join()&&
        opts.every(([k,v])=>r.params[k]===String(v)));
      assert.equal(matches.length,1,name+' scenario');
      trial.observed=summary(name,matches[0]!.output);
      trial.highlight=matches[0]!.group.keys.length;
    }
    (chapter.trials??=[]).push(trial);
  }
  for(const [name,profile] of Object.entries(profiles))
    for(const c of reference(name).cases) add(profile.id,name,c);
  for(const [name,cases] of Object.entries(reference<Record<string,Input[]>>('rates').cases))
    for(const c of cases) add('1.06',name,c);
  if (extended) {
    for (const c of reference('lessons11').cases) add(more[c.method]!.id,c.method,c);
    for (const [name,sample] of [['azp'],['spectral','Places'],['tsne','CountyPanel']] as const)
      for (const c of reference(name+'11').cases) add(profiles[name]!.id,name,{sample,...c});
  }
  if(regional) for(const name of ['azp','maxp'])
    for(const c of reference(name+'12').cases) add('2.11',name,c);
  assert.equal(chapters.flatMap(c=>c.trials||[]).length,regional?39:extended?31:18);
}

function build(report?:{cases:Chapter[];passed:boolean;dualUI?:boolean}|null, measured?:Measured[]|null) {
  const cases:Chapter[] = JSON.parse(fs.readFileSync('tests/lessons/catalog.json','utf8'));
  const lessons = report?.cases ?? cases;
  assert.equal(cases.length, 33);
  if (report) {
    assert.equal(report.passed, true);
    assert.equal(lessons.length, cases.length);
  }
  for (const [i, c] of cases.entries()) {
    const volume = i < 21 ? 1 : 2,
      chapter = i < 21 ? i + 1 : i - 20;
    assert.equal(c.volume, volume);
    assert.equal(c.chapter, chapter);
    assert.equal(c.id, volume + '.' + String(chapter).padStart(2, '0'));
    assert(c.source.startsWith('https://lanselin.github.io/introbook_vol' + volume + '/'));
    assert(c.steps.length > 0 && ['ui', 'core', 'lab'].includes(c.scope));
    assert(Object.keys(c.expected).length > 0 && c.title && c.goal && c.data);
    if (report) {
      for (const key of Object.keys(c)) assert.deepEqual(lessons[i]![key], c[key], c.id + ' ' + key);
      assert.deepEqual(Object.keys(lessons[i]!.observed).sort(), Object.keys(c.expected).sort());
    }
  }
  const displayed = !report || report.dualUI ? lessons.map(classroomSteps) : lessons;
  if (!report || measured) advancedExercises(displayed, measured, !report || !!measured?.some(c=>c.method==='pam'));
  if(!report){
    const index=Textbook();
    for(const c of displayed)c.book=index[c.volume+'/'+c.chapter];
  }
  const english:{files:Record<string,string>;chapters:Record<string,{metrics:object;steps:string|string[]}>;lessons:Record<string,string[]>}={...ClassroomData,...TextbookData};
  for(const [name] of PracticeData)assert(typeof name==='string'&&english.files[name]?.trim(),String(name));
  english.chapters={...english.chapters};
  for(const c of displayed){
    const chapter=english.chapters[c.id]!;
    assert.deepEqual(Object.keys(chapter.metrics),Object.keys(c.expected),c.id);
    const [method,setup]=Object.entries(tools).find(([,t])=>t.id===c.id)??[];
    const route=setup?[setup.menu+' → '+commands[setup.menu]![method!],
      [...setup.x,...Object.entries(setup.options).map(([k,v])=>k+' = '+v)].join(', ')]:[];
    english.chapters[c.id]={...chapter,steps:[...route,chapter.steps as string]};
    for(const task of c.book?.exercises||[]){
      const copy=english.lessons[task.title];
      assert(copy&&copy.length===(task.caveat?4:3)&&copy.every(s=>s.trim()&&!/\p{Script=Han}/u.test(s)),task.title);
    }
  }
  const files=report?{}:ClassroomFiles.practice(displayed);
  // Ship only the controls needed by this standalone offline page.
  const controls=Object.fromEntries(Object.keys(languages).map(code=>{
    const t=plotText(code);
    return [code,Object.fromEntries(Object.values(ClassroomData.strings).map(label=>[label,t(label)]))];
  }));
  const page = fs.readFileSync('apps/shared/classroom.html', 'utf8').replaceAll('\r\n', '\n');
  const script = page.match(/<script>([\s\S]*?)<\/script>/)![1]!;
  const hash = crypto.createHash('sha256').update(script).digest('base64');
  return page
    .replace('SCRIPT_HASH', hash)
    .replace('COURSE_EN',()=>JSON.stringify({...english,languages,languageKey,controls}).replaceAll('<','\\u003c'))
    .replace('COURSE_FILES',()=>JSON.stringify(files))
    .replace('COURSE_DATA', () => JSON.stringify(displayed).replaceAll('<', '\\u003c'));
}

if (import.meta.main) {
  const [file, data, extra] = process.argv.slice(2);
  assert(file);
  const stages=['advanced','rates'];
  if (process.argv.includes('--m12')) stages.push('regions');
  if (process.argv.includes('--m11')||process.argv.includes('--m12')) stages.push('fdr','medoids','counties','places','panel');
  const measured=extra?stages.flatMap(stage=>
    JSON.parse(fs.readFileSync(path.join(extra,'native-'+stage+'.json'),'utf8')).results):null;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, build(data ? JSON.parse(fs.readFileSync(data,'utf8')) : null,measured));
  if(!data&&path.resolve(file)===path.resolve('dist/classroom.html'))
    ClassroomFiles.publish(path.dirname(file));
}
export default build;
