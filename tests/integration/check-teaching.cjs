// Compare *rendered* controls, menu hierarchy, visible numerical text and row
// order against an offline extract of the original C++ app and course examples.
// Never import Next's implementation menu labels as the expected values.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const legacy = require('../reference/legacy-ui.json');
const ref = require('../reference/chicago-legacy.json');
const folder = process.argv[2];
const input = (name) => JSON.parse(fs.readFileSync(path.join(folder, name + '.json')));
const desktop = input('native-models'),
  web = input('web-models'),
  modelReport = input('m5');
const rows = JSON.parse(fs.readFileSync('assets/demo/Chicago.geojson')).features.map((f) => String(f.id));
const sources = [
  'GeoDa rc/menus.xrc, rc/dialogs.xrc and rc/toolbar.xrc at ' + legacy.revision,
  'https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html',
  'https://lanselin.github.io/introbook_vol2/implementation-3.html',
  'https://lanselin.github.io/introbook_vol2/implementation-4.html',
];
const axes = ['Axis 1', 'Axis 2', 'Axis 3', 'Axis 4'];
const plots = {
  box: ['Variable', 'Hinge'],
  pcp: [...axes,'Color by','Classification Themes'],
  matrix: ['Data'],
  '3d': ['X', 'Y', 'Z'],
  conditional: ['X', 'Y', 'Columns', 'Rows', 'Plot','Horizontal Bins Breaks','Horizontal Bins Breaks classes',
    'Vertical Bins Breaks','Vertical Bins Breaks classes'],
  lowess: ['X', 'Y', 'Span', 'Delta', 'Iterations'],
};
const methods = {
  ols: 'Classic (OLS)',
  lag: 'Spatial Lag',
  error: 'Spatial Error',
  kmeans: 'K-Means',
  ward: 'Hierarchical · Ward',
};
const workflows = [...Object.keys(methods), ...Object.keys(plots)];
const equal = assert.deepStrictEqual;
equal(legacy.revision, ref.revision);
assert(modelReport.passed && modelReport.numericPass && modelReport.reverseLinks && modelReport.controlTests);
equal(modelReport.sha256, ref.sha256);
for (const [host, report] of Object.entries({ desktop, web })) {
  equal(report.links, modelReport.selectedKeys, host);
  assert(report.returnLinks && report.existingViews === 7);
}
function verify(t, report, native) {
  const { menu, lessons } = t;
  for (const [id, parts] of Object.entries(legacy.menu)) equal(menu[id], parts, id);
  equal(menu.lowess, ['Explore', 'LOWESS']);
  if (native) {
    equal(menu['sample-chicagocca'], ['File', 'Sample Data', 'Chicago Community Areas']);
    equal(menu['sample-chicago'], ['File', 'Sample Data', 'Chicago · Median income']);
    // Compare the two original popup routes in this older exercise.
    // The complete toolbar is independently checked by book31.
    equal(t.popups.filter(id=>['conditional','clusters'].includes(id)), ['conditional', 'clusters']);
    const tools = t.tools.filter(([id]) => legacy.tools.some(([key]) => key === id));
    equal(tools, legacy.tools);
  } else {
    equal(menu.ChicagoCCA, ['Sample Data', 'Chicago Community Areas']);
    equal(menu.Chicago, ['Sample Data', 'Chicago · Median income']);
    equal(t.keyboard, true);
  }
  equal(Object.keys(lessons).sort(), [...workflows].sort());
  for (const [id, controls] of Object.entries(plots)) {
    const plot = lessons[id];
    equal(plot.controls, controls, id);
    equal(
      plot.heading,
      id === 'box' ? legacy.menu.box[1]+' (Hinge=1.5)' : id === 'lowess'
        ? 'Scatter Plot · LOWESS'
        : id === 'conditional'
        ? 'Conditional Scatter Plot'
        : legacy.menu[id][1]
    );
    equal(plot.marks, 77);
  }
  equal(lessons.matrix.axes, ['lt_high', 'med_rent', 'medinc', 'noveh']);
  equal(lessons.conditional.type, 'Scatter Plot');
  for (const [model, name] of Object.entries(methods)) {
    const a = lessons[model],
      r = report[model];
    equal(a.method, name);
    equal(a.rows, rows);
    equal(a.buttons, ['Reset', 'Run', 'Save to File']);
    if (r.labels) {
      const ward = model === 'ward';
      equal(a.initialK, ward ? '2' : '');
      equal(a.controls, [
        'Method',
        'Select Cluster Variables',
        'Number of Clusters',
        ...(ward ? ['Compare pairwise dissimilarity by cut','Original GeoDa Ward tie order'] : ['Seed','Use Specified Seed','Save Cluster in Field']),
      ]);
      equal(
        a.membership,
        r.sizes.map((n, i) => 'Cluster ' + (i + 1) + ' · ' + n)
      );
      if(ward) equal(a.tree,'Dendrogram');
      equal(a.sections, [
        'Cluster Map',
        'Cluster centers · original units',
        'Cluster membership',
      ]);
      assert(Math.abs(a.metrics['Between / Total'] - r.ratio) < 1e-6);
      continue;
    }
    const classic = ['Models', 'Dependent Variable', 'Covariates', 'Weights File'];
    equal(a.controls, [
      ...classic.slice(0,3),
      ...(model==='ols'?[]:['Method','Absolute tolerance']),
      'Weights File','Weight scale','JSON options including','Analysis','Weights','Options (JSON)',
    ]);
    for (const label of [...classic, ...a.buttons, name.replace(' (OLS)', '')])
      assert(legacy.regression.includes(label), label);
    equal(a.sections, [...(model==='lag'?['Spatial impacts · simple']:[]),'Regression diagnostics', 'Residual plot', 'Pred. Val. and Res.']);
    equal(a.weights, 'Queen contiguity');
    equal(
      a.diagnostics,
      r.diagnostics.map((d) => d.name)
    );
    equal(
      a.coefficients.map(([name]) => name),
      r.names
    );
    for (const [i, [, value]] of a.coefficients.entries()) {
      const expected = r.beta[i];
      assert(Number.isFinite(value) && Math.abs(value - expected) <= Math.abs(expected) * 5.1e-6);
    }
    assert(Math.abs(a.metrics['R-squared'] - ref[model + '.summary'][0]) < 1e-6);
  }
}
verify(desktop.teaching, desktop, true);
verify(web.teaching, web, false);
equal(desktop.teaching.lessons, web.teaching.lessons);
const cases = {
  moved: (t) => (t.menu.box[0] = 'Analysis'),
  flattened: (t) => t.menu['conditional-scatter'].splice(1, 1),
  icon: (t) => (t.tools[0][2] = t.tools[1][2]),
  order: (t) => t.tools.reverse(),
  method: (t) => (t.lessons.error.method = 'Error'),
  default: (t) => (t.lessons.ward.initialK = '3'),
  variables: (t) => t.lessons.matrix.axes.reverse(),
  rows: (t) => t.lessons.ols.rows.reverse(),
  labels: (t) => t.lessons.ward.membership.reverse(),
  diagnostics: (t) => t.lessons.ols.diagnostics.pop(),
  number: (t) => (t.lessons.lag.coefficients.at(-1)[1] = 0),
};
for (const [name, mutate] of Object.entries(cases)) {
  const broken = structuredClone(desktop.teaching);
  mutate(broken);
  assert.throws(() => verify(broken, desktop, true), assert.AssertionError, name);
}
const result = {
  passed: true,
  sources,
  workflows,
  menu: legacy.menu,
  desktopIcons: legacy.tools.length,
  webKeyboard: web.teaching.keyboard,
  defaults: { ward: 2, kmeans: 'required' },
  negativeControls: Object.keys(cases),
  m5SHA256: crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(folder, 'm5.json')))
    .digest('hex'),
};
fs.writeFileSync(path.join(folder, 'teaching.json'), JSON.stringify(result, null, 2) + '\n');
console.log(
  'PASS textbook compatibility',
  workflows.length,
  'workflows,',
  Object.keys(legacy.menu).length,
  'original paths,',
  legacy.tools.length,
  'desktop icons,',
  Object.keys(cases).length,
  'negative controls'
);
