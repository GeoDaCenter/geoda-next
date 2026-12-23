const test=require('node:test');
const assert=require('node:assert/strict');
const {otherAreas,resolveScreen,localRect}=require('../../apps/shared/screen-rect.cjs');
const {restoreLayout}=require('../../apps/shared/view-state.cjs');
const {attachViews,detachViews}=require('../../apps/shared/project-db.cjs');

const screen=(x,y,width,height)=>({bounds:{x,y,width,height},workArea:{x,y:y+25,width,height:height-25}});
const home=screen(0,0,1440,1080),left=screen(-1920,-100,1920,1200);
const area=home.workArea;
const rect=(display,x,y)=>localRect({x:x+display.workArea.x,y:y+display.workArea.y,width:810,height:560},display,home);
const saved=[
  {kind:'HISTOGRAM',fields:['a'],options:{},rect:rect(home,10,100)},
  {kind:'HISTOGRAM',fields:['b'],options:{},rect:rect(left,10,100)},
  {kind:'cartogram',fields:['a','b'],options:{linkedMap:true},rect:rect(left,840,100),
    outlets:{outline:rect(home,10,100)}}
];
const decode=views=>detachViews(attachViews('{}',views)).views;

test('restore independent and linked views by logical screen origin',()=>{
  const loaded=decode(saved);
  assert.deepEqual(loaded[1].rect.screenOffset,[-1920,-100]);
  assert.equal(loaded[0].rect.screenOffset,undefined);
  const screens=[home,left];
  const fitted=restoreLayout(loaded,area,680,otherAreas(home,screens));
  assert.deepEqual(fitted,loaded);
  assert.equal(resolveScreen(fitted[2].rect,home,screens),left);
  assert.equal(resolveScreen(fitted[2].outlets.outline,home,screens),home);
  const switched=decode([{...saved[2],rect:saved[0].rect,outlets:{outline:saved[1].rect}}]);
  assert.equal(resolveScreen(switched[0].outlets.outline,home,screens),left);
  assert.equal(resolveScreen(switched[0].outlets.outline,home,[home]),home);
});
test('fold disconnected screens into two rows without overlapping linked results',()=>{
  const loaded=decode(saved);
  for(const normal of [660,680]){
    const layout=restoreLayout(loaded,{...area,top:88},normal);
    const frames=[...layout.map(v=>v.rect),layout[2].outlets.outline];
    assert.equal(new Set(frames.map(r=>r.y)).size,2);
    for(const r of frames){
      assert.ok(!r.screenOffset&&r.x>=0&&r.y>=88&&r.x+r.width<=area.width&&r.y+r.height<=area.height);
      for(const p of frames)if(r!==p)assert.ok(r.x+r.width<=p.x||p.x+p.width<=r.x||r.y+r.height<=p.y||p.y+p.height<=r.y);
    }
    const compact=restoreLayout(loaded,{width:820,height:650,top:88},normal);
    const small=[...compact.map(v=>v.rect),compact[2].outlets.outline];
    assert.equal(new Set(small.map(r=>r.y)).size,4);
    assert.ok(small.every(r=>r.y+r.height<=650&&r.x+r.width<=820));
  }
  assert.deepEqual(loaded,decode(saved));
});
test('allow only bounded logical offsets and ignore hardware identifiers',()=>{
  for(const screenOffset of [[1.1,0],[0,0],[1,2,3],[-65537,7],'primary',null]){
    const r={...saved[0].rect,screenOffset,displayId:12};
    const [v]=decode([{...saved[2],rect:r,outlets:{outline:{...r,closed:true}}}]);
    assert.deepEqual(v.rect,saved[0].rect);
    assert.deepEqual(v.outlets.outline,{...saved[0].rect,closed:true});
  }
});
