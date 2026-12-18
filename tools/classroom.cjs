// Produce a self-contained, offline chapter index for either client.
// Only the freshly verified export includes measured answers.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const tools = require('../apps/shared/analysis-tools.json');
const commands = require('../apps/shared/commands.json');
const limits = {
  rate: '全样本原始率，按分位数分类。未做经验贝叶斯平滑。',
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
  sne: '首行为中心，比较给定带宽及其两倍的近邻概率。没有执行 t-SNE 优化。',
  medoids: '从 K Means 的既定分组中选代表点，没有迭代重分配。',
  ncut: '评估 K Means 分组的切边与归一化割，未计算谱嵌入。',
  connected: '检查各组的 Queen 连通分量，不修改分组。',
  constrained: '按相邻地区属性差做约束单链接，只涵盖一种空间约束聚类。',
  relocate: '只评价一次可行的边界移动，未执行完整 AZP 搜索。',
  agreement: '比较 Ward 和 K Means 分区，不要求组编号一致。'
};

function classroomSteps(c) {
  if (c.id === '1.05') return {...c, scope:'ui', steps:[
    '在 Guerry 中把 Map 变量改为 Donatns。Method 选 Box Map，Hinge 选 1.5。',
    '点 Upper outlier 图例，对照高亮行和箱线图。从表格改选 79，观察图例计数。',
    '点 Clear，把 Hinge 改为 3，再选 Upper outlier 并比较行键。'
  ], limit:'核对两个上界和六类计数。下表给出 1.5 倍时的上端离群值。'};
  if (c.scope==='ui') return c;
  const [method,tool]=Object.entries(tools).find(([,t])=>t.id===c.id);
  const sample={'SIDS NC':'SIDS North Carolina',Spirals:'Spirals (synthetic)',Chicago:'Chicago Community Areas'}[c.data]||c.data;
  const settings=[tool.x.join('、'),...Object.entries(tool.options).map(([k,v])=>k+' = '+v)].filter(Boolean).join('，');
  return {...c, scope:'ui', steps:[
    '从 Sample Data 打开 '+sample+'，进入 '+tool.menu+' → '+commands[tool.menu][method]+'。',
    '按顺序设置 '+settings+'，点击 Run。',
    ...c.steps,
    '点击结果分组，对照地图与表格，再从表格反向选择一行。'
  ], limit:limits[method]};
}

function build(report) {
  const cases = JSON.parse(fs.readFileSync('tests/lessons/catalog.json'));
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
      for (const key of Object.keys(c)) assert.deepEqual(lessons[i][key], c[key], c.id + ' ' + key);
      assert.deepEqual(Object.keys(lessons[i].observed).sort(), Object.keys(c.expected).sort());
    }
  }
  const displayed = !report || report.dualUI ? lessons.map(classroomSteps) : lessons;
  const page = fs.readFileSync('apps/shared/classroom.html', 'utf8').replaceAll('\r\n', '\n');
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = crypto.createHash('sha256').update(script).digest('base64');
  return page
    .replace('SCRIPT_HASH', hash)
    .replace('COURSE_DATA', () => JSON.stringify(displayed).replaceAll('<', '\\u003c'));
}

if (require.main === module) {
  const [file, data] = process.argv.slice(2);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, build(data ? JSON.parse(fs.readFileSync(data)) : null));
}
module.exports = build;
