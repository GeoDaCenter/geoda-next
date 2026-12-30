import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {fresh,request,seed,existing,nextTitle,palette,saveRequest} from '../../apps/shared/category-draft.ts';

const theme={x:'housing',y:'sanitation',columns:['housing','sanitation','infra'],field:'sanitation',
  k:5,method:'custom:Custom1',breaks:[.4,.6,.8,.9]};
const profile={title:'Custom1',breaks:theme.breaks,
  colors:palette('sequential',5),labels:['< 0.4','Category 002','Middle','Above','Special 2025.000'],boundary:'mixed'};
theme.profiles=[profile];
theme.legend=profile.labels.map((label,i)=>({label,color:profile.colors[i],count:[0,75,95,12,2][i]}));

test('New, edit and reuse custom classifications without rescaling thresholds',()=>{
  const draft=fresh(theme,'new');
  assert.equal(draft.title,'Custom Breaks');
  assert.equal(nextTitle([{title:'CUSTOM BREAKS'}]),'Custom Breaks 2');
  assert.deepEqual(request(draft),{field:'sanitation',method:'geoquantile',k:5});
  const seeded=seed(draft,{theme:{breaks:[.54,.6,.7]},range:[.417,.926]});
  assert.deepEqual(request(seeded).definition.breaks,[.54,.6,.7]);
  assert.deepEqual(request(fresh(theme,'edit')).definition,profile);
  const infra=request(existing(profile,'infra'));
  assert.deepEqual(infra,{field:'infra',method:'custom:Custom1',k:5,definition:profile});
  for(const bad of ['', '1e-','-0.3','0.4','Infinity','NaN'])
    assert.throws(()=>request({...seeded,breaks:['0.4',bad,'0.8']}));
  const save=saveRequest(theme,'CATEGORIES');
  assert.deepEqual(save,{model:'save_categories',categories:{name:'CATEGORIES',
    method:theme.method,k:5,breaks:theme.breaks,field:theme.field}});
});

test('Categorical, diverging and sequential palettes assign one visible color per swatch',()=>{
  for (const scheme of ['sequential','diverging','thematic'])for(let k=2;k<=10;k++){
    const colors=palette(scheme,k);
    assert.equal(new Set(colors).size,k);
    for(const c of colors)assert.match(c,/^#[0-9a-f]{6}$/);
  }
});

test('Server-render the actual editor, menus, labels and Save Categories without a browser',()=>{
  const bundle=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    const React=require('react');
    const {renderToStaticMarkup}=require('react-dom/server');
    const {ThemeControls,Legend}=require('./apps/shared/Theme.tsx');
    const {Categories}=require('./apps/shared/CategoryEditor.tsx');
    const theme=${JSON.stringify(theme)};
    const show=(View,props)=>renderToStaticMarkup(React.createElement(View,props));
    const variants=['edit','new','save',{method:'unique',k:5},{method:'stddev',k:6}];
    console.log(JSON.stringify([
      show(ThemeControls,{theme,onEdit:()=>{}}),
      show(Legend,{theme,selected:[0,0,0,0,2],onSelect:()=>{}}),
      ...variants.map(facet=>show(Categories,{state:{theme,name:'Ceara',facet}}))
    ]));
  `},bundle:true,write:false,platform:'node',format:'cjs'});
  const [controls,legend,edit,create,save,unique,sd]=JSON.parse(execFileSync(process.execPath,['-'],{
    input:bundle.outputFiles[0].text
  }));
  for(const label of ['Quantile Map','Natural Breaks Map','Percentile Map','Box Map','Standard Deviation Map',
    'Custom1','Category Editor'])assert(controls.includes(label),label);
  assert.match(legend,/Category 002/);
  assert.match(legend,/Special 2025\.000/);
  assert.match(legend,/data-selected="2"/);
  assert.match(edit,/value="Custom1"/);
  assert.match(edit,/value="0\.4"/);
  assert.match(edit,/value="Special 2025\.000"/);
  assert.match(create,/value="Custom Breaks \(sanitation\)"/);
  assert.match(create,/id="category-initial"/);
  assert.match(save,/value="CATEGORIES"/);
  assert.match(unique,/<h2>Unique Values Map<\/h2>/);
  assert.match(sd,/<h2>Standard Deviation Map<\/h2>/);
  assert.doesNotMatch(sd,/id="category-k"/);
});
