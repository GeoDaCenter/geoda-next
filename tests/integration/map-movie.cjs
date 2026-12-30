// Volume I §5.5, Figures 5.11–5.12. Rank is one-based, source slot is zero-based.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c';
async function main(){
  const {movieFrame,manualFrame,nextFrame}=await import('../../apps/shared/statistical-maps.ts');
  const app=localAnalysis(process.argv[2],'Ceara',{fixture,revision:'I §5.5 • Map Movie'});
  const data=JSON.parse(fs.readFileSync('assets/demo/Ceara.geojson')).features;
  const field=(i,f)=>data[i].properties[f];
  const recipe={};
  for(const f of ['sanitation','housing'])for(const descending of [false,true]){
    const name=f+(descending?'Desc':'Asc');
    recipe[name]={model:'statmap',method:'movie',x:[f,'infra'],options:{descending}};
  }
  const result=app.check('movie125',recipe),orders={};
  const n=data.length;
  let views=0,transitions=0;
  for(const [name,{order,left,right}] of Object.entries(result)){
    const {x:[f],options:{descending}}=recipe[name];
    const sorted=data.map((_,i)=>i).sort((a,b)=>(descending?-1:1)*(field(a,f)-field(b,f))||a-b);
    assert.deepEqual(order,sorted);
    app.same(left.values,data.map(d=>d.properties[f]));
    app.same(right.values,data.map(d=>d.properties.infra));
    for(let k=0;k<=n;k++){
      assert.deepEqual(movieFrame(order,k,true),sorted.slice(0,k));
      assert.deepEqual(movieFrame(order,k,false),k?[sorted[k-1]]:[]);
      views+=2;
    }
    orders[name]=order;
  }
  // Manual arrows traverse the unselected rank as in DataMovieDlg.
  // Timer playback visits all n observations, including the last one.
  for(let k=0;k<=n;k++){
    assert.equal(manualFrame(k,n,false),k===n?0:k+1);
    assert.equal(manualFrame(k,n,true),k?k-1:n);
    transitions+=2;
    for(const loop of [false,true]){
      assert.equal(nextFrame(k,n,false,loop),k===n?(loop?1:null):k+1);
      assert.equal(nextFrame(k,n,true,loop),k===1?(loop?n:null):k?k-1:n);
      transitions+=2;
    }
  }
  const invalid=[-1,n+1,1.5,NaN];
  for(const k of invalid){
    assert.throws(()=>movieFrame(orders.sanitationAsc,k,true),/Invalid/);
    assert.throws(()=>manualFrame(k,n,true),/Invalid/);
  }
  const order=orders.sanitationAsc;
  assert.equal(field(order[20],'sanitation').toFixed(3),'0.536');
  assert.equal(String(data[order[20]].id),'2301208');
  const ids=order.slice(0,21).map(i=>String(data[i].id)).sort();
  assert.deepEqual(ids,data.filter(d=>d.properties.sanitation<=.536001).map(d=>String(d.id)).sort());
  app.write('movie125',{fixture,orders,ids,views,transitions,rejected:invalid.length*2});
}
main().catch(e=>{console.error(e);process.exitCode=1});
