import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,arm,inside,outline} from '../../apps/shared/rectangle.ts';
import {popupTemplate,shapes} from '../../apps/shared/brush-menu.ts';

test('§20.2 · Heat Map belongs to the point map menu',()=>{
  for(const [map,pointLayer] of [[false,true],[true,false],[true,true]]){
    const called=[];
    const item=popupTemplate({shape:'rectangle',map,pointLayer},id=>called.push(id)).find(o=>o.label==='Heat Map');
    item?.click();
    assert.deepEqual(called,map&&pointLayer?['heat30']:[]);
  }
});

const cases=JSON.parse(readFileSync(new URL('brush-gestures-cases.json',import.meta.url)));
const {features}=JSON.parse(readFileSync(new URL('../../assets/demo/Carjackings.geojson',import.meta.url)));

test('§2.5.4 · Independent projection and source IDs for each map and scatter gesture',()=>{
  assert.equal(features.length,1412);
  assert.equal(features.filter(f=>f.properties.Date.startsWith('11/')).length,207);
  for (const view of [0,1]) {
    const raw=features.map(({geometry,properties:p})=>view?[p.Longitude,-p.Latitude]:[
      geometry.coordinates[0],-Math.asinh(Math.tan(geometry.coordinates[1]*Math.PI/180))
    ]);
    const ranges=[0,1].map(i=>raw.map(p=>p[i])).map(x=>[Math.min(...x),Math.max(...x)]);
    const xy=raw.map(pt=>pt.map((v,i)=>[512,384][i]*(v-ranges[i][0])/(ranges[i][1]-ranges[i][0])));
    const batch=cases.filter(c=>c.view===view);
    assert.deepEqual(batch.map(t=>t.shape),Object.keys(shapes));
    for(const {shape,a,b,first,moved} of batch) {
      const [dx,dy]=[b[0]-a[0],b[1]-a[1]];
      for (const [x0,y0,expected] of [[0,0,first],[37,-11,moved]]) {
        const keys=features.filter((f,i)=>{
          const x=xy[i][0]-a[0]-x0,y=xy[i][1]-a[1]-y0;
          if(shape==='circle') return Math.hypot(x,y)<=Math.hypot(dx,dy);
          if(x*(x-dx)>0||y*(y-dy)>0)return false;
          return shape==='rectangle'||Math.abs(x*dy-y*dx)/Math.hypot(dx,dy)<=3;
        }).map(f=>f.id);
        assert.deepEqual(keys,expected);
      }
    }
  }
});

test('Dragging a circle or reversed line keeps both oriented endpoints and a single offset',()=>{
  for(const shape of ['circle','line']){
    const g=arm({pointerId:1,altKey:true},[112,64],null,shape);
    assert.equal(g.mode,'subtract');
    const drawn=advance(g,[80,96]);
    assert.deepEqual(drawn,[112,64,80,96]);
    const h=arm({pointerId:2,shiftKey:true},[96,80],drawn,shape);
    assert(h.moving);
    assert.equal(h.mode,'replace');
    for(let i=0;i<80;i++) advance(h,[96-i,80+i]);
    assert.deepEqual(advance(h,[128,64]),[144,48,112,80]);
    assert.deepEqual(advance(h,[96,80]),drawn);
    assert.equal(inside(drawn,[80,64],shape),shape==='circle');
  }
  assert.equal(inside([0,10,10,10],[4,15],'line'),true);
  assert.equal(inside([0,10,10,10],[4,16],'line'),false);
  assert.deepEqual(outline([20,30,17,34],'circle'),{left:'15px',top:'25px',width:'10px',height:'10px'});
  const line=outline([20,30,17,34],'line');
  assert.equal(line.width,'5px');
  assert.equal(line.transform,'rotate('+Math.atan2(4,-3)+'rad)');
});

test('Shared map and scatter context menus dispatch shape, selection and geometry actions',()=>{
  for (const map of [false,true]) {
    const fired=[];
    const [group,...items]=popupTemplate({shape:'circle',map,background:true},id=>fired.push(id));
    assert.equal(group.label,'Selection Shape');
    assert.deepEqual(group.submenu.filter(b=>b.checked).map(b=>b.label),['Circle']);
    for(const item of [...group.submenu,...items]){
      if(item.label==='Custom Breaks'){
        for(const action of item.submenu)action.click();
      }else item.click?.();
    }
    assert.deepEqual(fired,['rectangle','circle','line','undo','invert','clear','indicator',
      ...(map?['mapType','statusBar','layers','legendOptions','saveCategories','newCategories','editCategories','centers','thiessen','tree','baseOptions','copyImage','saveImage']:[])]);
  }
});