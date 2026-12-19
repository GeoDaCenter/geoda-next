import test from 'node:test';
import assert from 'node:assert/strict';
import {mapCommand,mapState,mapTools} from '../../apps/shared/mapCommands.mjs';
import {palette,presets} from '../../apps/shared/palette106.mjs';

const state={project:{camera:[.5,.5,1],layers:[{active:true,epsg:4326,opacity:1}]},
  theme:{method:'unique',k:2,field:'test',breaks:[1],legend:['#000000','#111111','#aaaaaa'].map(color=>({color})),
    mapStyle:{colors:['#000000','#111111','#aaaaaa'],order:[1,2,0]}}};
const cmd=(name,args)=>mapCommand('geoda_map_'+name,args,state);
test('Map tools validate edits before submitting any mutation',()=>{
  assert.equal(new Set(mapTools.map(t=>t.name)).size,5);
  for(const pair of [
    ['view',{camera:[0,0,1]}],['view',{camera:[.5,.5,25]}],['view',{tool:'pan',fit:true}],
    ['layer',{index:1,visible:true}],['layer',{index:0,opacity:-1}],
    ['basemap',{source:'maplibre'}],['basemap',{source:'dark'}],
    ['basemap',{source:'atlas',url:'https://invalid/'}],['basemap',{source:'earth',transparency:101}],
    ['palette',{colors:['#nope','#ffffff']}],['palette',{colors:['#123456','#111111','#dddddd']}],
    ['palette',{preset:'lagoon',colors:['#112233','#445566']}],['state',{script:'x'}]
  ])assert.throws(()=>cmd(...pair));
  assert.equal(cmd('basemap',{source:'dark',online:true}).value.transparency,35);
  assert.equal(cmd('layer',{index:0,visible:false}).value,false);
});
test('Every preset matches class count and custom colors preserve missing values and visual order',()=>{
  assert.equal(Object.keys(presets).length,24);
  assert.deepEqual(mapTools.find(t=>t.name==='geoda_map_palette').inputSchema.properties.preset.enum,Object.keys(presets));
  for(const name of Object.keys(presets))for(let k=2;k<=10;k++){
    const ramp=palette(name,k);
    assert.equal(ramp.length,k);
    assert.equal(new Set(ramp).size,k,name);
    assert(ramp.every(hex=>/^#[0-9a-f]{6}$/i.test(hex)));
  }
  const colors=['#aabbcc','#445566'];
  assert.deepEqual(cmd('palette',{colors}).value.style.colors,['#445566','#aabbcc','#aaaaaa']);
  assert.deepEqual(mapState(state).colors,['#111111','#000000']);
});
