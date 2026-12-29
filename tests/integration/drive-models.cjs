// Shared DOM actions for both hosts. This function is also evaluated inside
// isolated Electron windows, so keep it self-contained.
module.exports = async function drive(kind, action, model = 'ols', target) {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const root = () => document.querySelector('[data-study="' + kind + '"]');
  const q = (sel) => root()?.querySelector(sel);
  async function wait(fn, label) {
    for (let i = 0; i < 420; i++) {
      const error = document.querySelector('[role="alert"]');
      if (error) throw Error(error.innerText);
      if (fn()) return;
      await frame();
    }
    throw Error('timeout ' + kind + ' ' + label + ' ' + document.body.innerText.slice(-220));
  }
  async function set(sel, v) {
    const el = q(sel);
    if (!el) throw Error('Missing input ' + sel);
    if (Array.isArray(v)) {
      el.querySelector('[data-clear-variables]').click();
      await frame();
      for(const name of v){
        Array.from(el.querySelectorAll('[data-candidate]')).find(input=>input.value===name).click();
        await frame();
      }
      return;
    } else el.value = v;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await frame();
  }
  const reg = kind === 'regression',
    cluster = kind === 'kmeans' || kind === 'ward';
  if(reg){
    await wait(()=>q('[data-reg-advanced],#model-method'),'regression controls');
    q('[data-reg-advanced]')?.click();
  }
  if (action === 'translate') {
    const node = q(reg || cluster ? '#model-chart' : 'canvas[data-layer=fallback]');
    const svg = node instanceof SVGSVGElement;
    const pos = () => (svg ? node.viewBox.baseVal : node.getBoundingClientRect());
    const { width: w, height: h } = pos();
    const box = () => {
      if (!svg) return node.dataset.brush?.split(',').map(Number);
      const mark = node.querySelector('[data-brush]');
      if (mark) return ['x', 'y', 'width', 'height'].map((k) => +mark.getAttribute(k));
    };
    async function pointer(phase, x, y) {
      const r = node.getBoundingClientRect();
      const p = svg
        ? new DOMPoint(x * w, y * h).matrixTransform(node.getScreenCTM())
        : { x: r.x + x * w, y: r.y + y * h };
      node.dispatchEvent(
        new PointerEvent('pointer' + phase, {
          bubbles: true,
          button: 0,
          pointerId: 35,
          clientX: p.x,
          clientY: p.y,
        })
      );
      await frame();
    }
    // Full coverage and a translation entirely outside avoid differences in
    // window aspect ratio, labels, projections and the number of PCP axes.
    await pointer('down', 0, 0);
    await pointer('move', 1, 1);
    await wait(() => root().dataset.count === '77', 'full live brush');
    await pointer('up', 1, 1);
    await wait(() => box() && Math.abs(box()[2] - w) < 0.1, 'held rectangle');
    await pointer('down', 0.4, 0.4);
    await pointer('move', 1.5, 0.4);
    await wait(() => box()?.[0] > w && root().dataset.count === '0', 'translation preview');
    await pointer('cancel', 1.5, 0.4);
    await wait(
      () => Math.abs(box()?.[0]) < 0.1 && root().dataset.count === '77',
      'restore retained rectangle'
    );
    node.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    await wait(() => !box() && root().dataset.count === '0', 'clear retained rectangle');
    return [77, 0, 77, 0];
  }
  if (action === 'verify') {
    const requested = Number(model);
    if (!reg && !cluster) return Number(q('canvas')?.dataset.selected) === requested;
    return (
      q('#model-output') && root().querySelectorAll('#model-rows tr[aria-selected=true]').length === requested
    );
  }
  await wait(() => root(), 'opening');
  if (action === 'select' || action === 'configure') {
    const fields = ['lt_high', 'med_rent', 'medinc', 'noveh'];
    if(kind==='box') {
      await wait(()=>q('.d19-modal select'), 'box variable');
      const field=q('.d19-modal select');
      field.value=target?.dense?field.options[0].value:'medinc';
      q('.d19-modal button[type=submit]').click();
    } else if(kind==='matrix') {
      await wait(()=>q('[data-matrix-control=Variables]'), 'matrix variables');
      const list=q('[data-matrix-control=Variables]');
      const names=target?.dense?Array.from(list.options,o=>o.value).slice(0,4):fields;
      for(const name of names) {
        list.value=name;
        list.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
        await frame();
      }
      await wait(()=>q('[data-matrix-control=Include]').options.length===names.length, 'matrix columns');
      q('[data-matrix-done]').click();
    } else if(kind==='pcp') {
      await wait(()=>q('[data-pcp-list="0"]'), 'parallel variables');
      const list=q('[data-pcp-list="0"]');
      Array.from(list.options).forEach((o,i)=>{o.selected=target?.dense?i<4:fields.includes(o.value)});
      list.dispatchEvent(new Event('change',{bubbles:true}));
      await frame();
      q('[data-transfer="Include selected"]').click();
      await frame();
    }
  }
  if (['select','configure'].includes(action) && ['3d','bubble','pcp','conditional'].includes(kind)) {
    await wait(() => q('[data-variables40][open] [data-variable-ok]'), 'variables');
    q('[data-variable-ok]').click();
    await wait(() => !q('[data-variables40]'), 'accept variables');
  }
  if(action==='configure')return;
  async function gpuPixels() {
    const plot = () => q('[data-explore] canvas');
    await wait(() => ['webgpu', 'canvas2d'].includes(plot()?.dataset.renderer), 'GPU device');
    const target = plot();
    if (target.dataset.renderer !== 'webgpu' || !target.geodaPixels)
      throw Error(kind + ' WebGPU required: ' + (target.dataset.gpuError || target.dataset.renderer));
    return target.geodaPixels();
  }
  if (action === 'pixels') return gpuPixels();
  if (action === 'advanced') {
    await wait(() => q('#model-method'), 'dialog');
    const guerry = target === 'guerry';
    const nonlinear = ['exponential', 'power'].includes(model);
    const joint={
      joint_gm_error_mixed:'gm_error',joint_gm_endog_error_hom_mixed_iv:'gm_endog_error_hom',
      joint_gm_combo_het_all:'gm_combo_het',joint_gm_error_het_wrapper:'gmm_error',
      joint_gm_error_hom_hom_sc:'gm_error_hom',joint_gm_error_het_slx:'gm_error_het',
    }[model];
    const method = joint || (nonlinear ? 'nslx' : ({ols_endog_regimes_auto:'ols_endog_regimes',wide:'panel_fe',olswhite:'ols',lag_mixedFalse:'lag',stge_kb_y:'stge_kb',scores:'panel_pool',
      panel_lag_fe_time_wx:'panel_lag_fe'})[model] || model.replace(/_full$/, ''));
    await set('#model-method', method);
    await set('#model-y', guerry ? 'Crm_prs' : ({probit:'binary', exponential:'ne', power:'npow'})[model] || 'y');
    await set('#model-x', guerry ? ['Litercy','Wealth'] : ['a','b']);
    if (model==='wide'){
      q('#model-wide').click(); await frame();
      await set('#model-wide-y-0','ne');
      await set('#model-wide-x-0-0','end');
      await set('#model-wide-x-0-1','z');
    } else if (method.startsWith('panel_')) {
      await set('#model-unit','unit');
      await set('#model-time','year');
      if (model.endsWith('_time_wx')){
        q('#model-period').click(); await frame();
        q('#model-panel-wx').click(); await frame();
        await set('#model-impacts','full');
      }
      if (model==='scores') {q('#model-panel-lm').click(); await frame();}
      if (method === 'panel_gm_error_re') {
        const full = q('#model-full-weights');
        if (full.checked !== model.endsWith('_full')) full.click();
        await frame();
      }
    } else if (nonlinear) {
      await set('#model-coord-0','east');
      await set('#model-coord-1','north');
      await set('#model-decay',model);
      const n = q('#model-neighbors');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,'5');
      n.dispatchEvent(new Event('input',{bubbles:true}));
      await frame();
      const flag = Array.from(root().querySelectorAll('label.md-flag')).find(v=>v.textContent.trim()==='b').querySelector('input');
      if (flag.checked) flag.click();
      await frame();
    } else if (method==='sdm') {
      await set('#model-impacts','full');
    } else if (method==='sur') {
      await set('#model-eq-0','ne'); await set('#model-eq-0-x',['a','z']);
    } else if (model==='olswhite') {
      q('#model-inference').click(); await frame();
      await set('#model-robust','white'); q('#model-spatial-tests').click(); await frame();
    } else if (method==='stge_kb') {
      const n=q('#model-threshold');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,'0.05');
      n.dispatchEvent(new Event('input',{bubbles:true})); await frame();
    } else if (method.endsWith('_endog_regimes')) {
      const automatic=q('#model-auto-regions');
      if (automatic.checked!==model.endsWith('_auto')) {automatic.click();await frame();}
      if (method==='tsls_endog_regimes') {
        await set('#model-yend',['end']);
        await set('#model-q',['z']);
      }
    } else if (!['probit','skater_reg'].includes(method)) {
      q('#model-regimes').closest('details').open = true;
      await set('#model-regimes',guerry ? 'Region' : 'g');
      const mixed=q('#model-mixed');
      const wantJoint=!!joint || model==='lag_mixedFalse';
      if(mixed && mixed.checked!==wantJoint){ mixed.click(); await frame(); }
      if (joint) {
        if (joint==='gm_endog_error_hom'){
          await set('#model-yend',['end']);
          await set('#model-q',['q','z']);
        }
        if (model.endsWith('_hom_sc')) await set('#model-gmm-a1','hom_sc');
        if (model.endsWith('_slx')) await set('#model-gmm-wx','1');
        const shared=model.endsWith('_mixed')?['CONSTANT','b']:model.endsWith('_mixed_iv')?['b']:[];
        for (const term of shared) {
          Array.from(root().querySelectorAll('details label.md-flag')).find(v=>v.textContent.trim()===term).querySelector('input').click();
          await frame();
        }
      }
      if (model==='lag_mixedFalse') {
        for (const term of ['CONSTANT','b']){
          Array.from(root().querySelectorAll('details label.md-flag')).find(v=>v.textContent.trim()===term).querySelector('input').click();
          await frame();
        }
      }
    }
    if (q('#model-weights')) await set('#model-weights', method==='ols'&&model!=='olswhite'?'none':'rook');
    q('#model-run').click();
    await wait(() => q('#model-output')?.dataset.model === method &&
      !q('#model-output').textContent.includes('Inputs changed'), 'advanced ' + model);
    const text = q('#model-output').textContent;
    const mark = ({wide:'Prediction 2',sdm:'Spatial impacts',olswhite:'LM (WX)',sur:'Cross-equation error correlations',stge_kb_y:'Selected model',
      skater_reg:'Regional cuts',panel_lag_fe_time_wx:'Spatial impacts',scores:'Panel robust LM'})[model] || (nonlinear ? model : method==='probit' ? 'Generalized residual' :
      method.startsWith('panel_') ? '36 units × 3 periods' : 'Chow (joint)');
    if (method.endsWith('_endog_regimes') && (!text.includes('Regional cuts') ||
        !text.includes(model.endsWith('_auto')?'Automatic selection':'Fixed selection') ||
        !text.includes('Regression region'))) throw Error('Missing region details '+model);
    if (joint && (!text.includes('Joint regimes by g') || !text.includes('Shared λ') ||
        !text.includes('Filtered error') || (model.endsWith('_mixed_iv') && !text.includes('spreg_chow'))))
      throw Error('Missing joint GMM details '+model);
    if (!text.includes(mark)) throw Error('Missing ' + mark);
    if (method === 'panel_lag_re' && !text.includes('Transformed residual')) throw Error('Missing transformed outputs');
    if (method === 'panel_gm_error_re' && (!text.includes('Filtered error') ||
        !text.includes(model.endsWith('_full') ? 'Full moment weights' : 'Simplified moment weights') ||
        q('#model-coefficients tbody tr:last-child').cells[2].innerText !== '—')) throw Error('Incorrect KKP report');
    if (method.endsWith('error_pool') &&
        (!text.includes('Filtered error') || text.includes('Within prediction') ||
          text.includes('GMM updates') !== (method==='panel_gm_error_pool'))) throw Error('Wrong pooled panel report');
    // Read the actual exported blob without writing a user download.
    const click=HTMLAnchorElement.prototype.click;
    const create=URL.createObjectURL;
    let url,blob;
    try {
      URL.createObjectURL=value=>{blob=value;return create.call(URL,value)};
      HTMLAnchorElement.prototype.click=function(){url=this.href};
      q('#model-json').click();
    } finally {HTMLAnchorElement.prototype.click=click; URL.createObjectURL=create;}
    if(!url?.startsWith('blob:'))throw Error('Missing result download');
    if(blob?.type!=='application/json')throw Error('Wrong export type');
    const payload=JSON.parse(await blob.text());
    if(payload.version!==1 || payload.spec.model!==method || payload.result.model!==method ||
       payload.keys.length*(payload.spec.options?.wide?.periods.length||1)!==payload.result.n ||
       payload.result.beta.length!==payload.result.names.length ||
       payload.result.residuals.length!==payload.result.n)throw Error('Incomplete result export '+model);
    return true;
  }
  if (action === 'run') {
    await wait(() => q('#model-method'), 'dialog');
    const initialK = q('#model-k')?.value;
    const robust = model.match(/_(white|hac)$/)?.[1];
    if (robust) model = model.slice(0, -robust.length - 1);
    await set('#model-method', model);
    if (reg) await set('#model-y', 'medinc');
    await set('#model-x', ['unemprt']);
    await set('#model-x', ['unemprt', 'lt_high']);
    if (model === 'tsls' || model.startsWith('gm_endog_error')) {
      await set('#model-yend', ['noveh']);
      await set('#model-q', ['med_rent']);
    }
    if (robust) {
      await set('#model-robust', robust);
      if (robust === 'white') {
        if(!q('#model-ak').checked)q('#model-ak').click();
        if(!q('#model-adjust').checked)q('#model-adjust').click();
        await frame();
      } else {
        await set('#model-kernel-x', 'unemprt');
        await set('#model-kernel-y', 'lt_high');
        const width = q('#model-bandwidth');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(width, '6.5');
        width.dispatchEvent(new Event('input', {bubbles:true}));
        await frame();
      }
    }
    if (reg && q('#model-weights')) await set('#model-weights', 'queen');
    if (cluster) {
      if(kind==='kmeans'){
        const seed=q('#model-seed');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(seed,'12345');
        seed.dispatchEvent(new Event('input',{bubbles:true}));
        await frame();
      }
      const el = q('#model-k');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '3');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await frame();
    }
    q('#model-run').click();
    await wait(() => q('#model-output')?.dataset.model === model, 'model output');
    if (!q('#model-output').innerText.includes('77 observations')) throw Error('incomplete report');
    if (cluster && q('#model-output').innerText.includes('Separate regimes')) throw Error('Cluster groups were treated as regression regimes');
    if (model.startsWith('gm_') && model !== 'gm_lag') {
      const last = q('#model-coefficients tbody tr:last-child');
      const estimated = /_(hom|het)$/.test(model);
      if (last.cells[0].innerText !== 'lambda' || (last.cells[2].innerText === '—') === estimated)
        throw Error('Incorrect lambda inference');
      if (!q('#model-rows').innerText.includes('Filtered error')) throw Error('Missing filtered errors');
    }
    const all = (sel, fn) => Array.from(root().querySelectorAll(sel), fn);
    const text = (el) => el.innerText.trim();
    if(q('[data-parameters]')){
      q('#model-output').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
      await wait(()=>q('.lisa-actions:not([hidden]) [data-submenu="View"]'),'report menu');
      q('[data-submenu="View"]').click();
      await frame();
    }
    const jump = q('.md-jump button:nth-last-child(2)');
    jump.click();
    await frame();
    const shown = q('#model-rows').getBoundingClientRect(),
      panel = q('.md-report').getBoundingClientRect();
    if (shown.top < panel.top || shown.top >= panel.bottom) throw Error('Unreachable row results');
    q('.md-jump button:last-child').click();
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    if(q('[data-parameters][aria-expanded=false]'))q('[data-parameters]').click();
    await frame();
    return {
      initialK,
      controls: all('.md-options label:not(.vp-row),.md-options .vp-heading strong', (el) => el.firstChild.textContent.trim()||el.textContent.trim()),
      buttons: all('#model-reset,#model-run,#model-export', text),
      method: q('#model-method').selectedOptions[0].textContent,
      weights: q('#model-weights')?.selectedOptions[0].textContent,
      heading: text(q('#model-output h2')),
      sections: all('#model-output h3', text),
      ...(kind==='ward'&&q('[data-tree-view] svg')?{tree:q('[data-hierarchy-tab="tree"]').textContent.trim()}:{}),
      metrics: Object.fromEntries(
        all('.md-metrics div', (el) => [text(el.firstChild), Number(text(el.lastChild))])
      ),
      diagnostics: all('#model-diagnostics tbody tr', (el) => text(el.firstChild)),
      coefficients: all('#model-coefficients tbody tr', (el) => [
        text(el.firstChild),
        Number(text(el.children[1])),
      ]),
      membership: all('#cluster-legend button', text),
      rows: all('#model-rows tbody tr', (el) => text(el.firstChild)),
    };
  }
  if (reg) {
    q('#model-chart circle[data-slot="0"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return [0];
  }
  if (cluster) {
    // Numeric labels may differ while the partition stays identical.
    q('#cluster-legend button[data-label="'+target.label+'"]').click();
    return;
  }
  await wait(() => q('canvas')?.dataset.anchor, 'plot layout');
  if (kind === 'box') await set('[data-field="0"]', 'medinc');
  if (kind === 'lowess') {
    await set('[data-field="0"]', 'unemprt');
    await set('[data-field="1"]', 'medinc');
    await wait(
      () =>
        q('canvas')?.dataset.anchor &&
        JSON.parse(root().dataset.numbers || 'null')?.names.join() === 'unemprt,medinc',
      'LOWESS calculation'
    );
  }
  await frame();
  await frame();
  const canvas = q('canvas'),
    r = canvas.getBoundingClientRect();
  let { x, y, slot } = JSON.parse(canvas.dataset.anchor);
  if(kind==='3d'){
    // Painter order changes with rotation. Project the reference observation
    // using its actual field values and the displayed camera, then click it.
    Array.from(root().querySelectorAll('button')).find(button=>button.textContent==='Brush').click();
    await frame();
    const {basis,W,H,length,pan,ranges}=JSON.parse(canvas.dataset.axes);
    const point=['X','Y','Z'].map((axis,i)=>{
      const [lo,hi]=ranges[i];
      return (target.properties[q('select[aria-label='+axis+']').value]-lo)/(hi-lo)-.5;
    });
    const [u,v,depth]=basis.map(row=>row.reduce((sum,value,i)=>sum+value*point[i],0));
    const scale=length*1.5/(1.5-depth);
    x=W*(.5+pan[0])+scale*u;
    y=H*(.5+pan[1])-scale*v;
    slot=target.slot;
    if(!Number.isFinite(x+y))throw Error('Missing 3D coordinates');
  }
  if (!Number.isInteger(slot) || Number(canvas.dataset.visible) !== 77)
    throw Error('Plot has missing cases ' + kind);
  const gpu = await gpuPixels();
  for (const event of ['down', 'up']) {
    canvas.dispatchEvent(
      new PointerEvent('pointer' + event, {
        bubbles: true,
        pointerId: 17,
        button: 0,
        clientX: r.left + x,
        clientY: r.top + y,
      })
    );
  }
  const numbers = JSON.parse(root().dataset.numbers || 'null');
  // Compact plot windows expose the same teaching controls in the
  // result bar and the Data and classification pages of the menu.
  const compact=q('[data-result-bar] h3');
  const controls=()=>{
    const labels=sel=>Array.from(root().querySelectorAll(sel),el=>el.getAttribute('aria-label'));
    if(!compact)return labels('.xp-controls select');
    if(kind==='matrix')return [q('[data-submenu="Data"]').textContent.trim()];
    if(kind==='box')return [q('select[data-field="0"]'),q('select[aria-label="Hinge"]')].map(el=>el.getAttribute('aria-label'));
    return labels('.study-tools select:not([data-conditional-format])').filter(label=>!['Time period','Time','Selection Shape','Rendering quality','Set Display Precision'].includes(label));
  };
  if (kind === 'box' || kind === 'lowess') {
    const target = kind === 'box' ? 'medinc' : 'unemprt,medinc';
    if (numbers?.names.join() !== target) throw Error(kind + ' wrong data ' + numbers?.names);
  }
  return {
    slot,
    gpu,
    values: numbers?.values,
    teaching: {
      heading: compact?compact.textContent.split(' · ')[0].trim():q('.xp-title').textContent.trim(),
      controls: controls(),
      ...(kind==='matrix'?{axes:JSON.parse(canvas.dataset.axes).names}:{}),
      marks: Number(canvas.dataset.visible),
      type: q('[aria-label="Plot"]')?.selectedOptions[0].textContent,
    },
  };
};
