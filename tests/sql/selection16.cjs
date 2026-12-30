// node tests/sql/selection16.cjs <results> after arrow13.cjs.
// GEODA_REFRESH_REFERENCE=1 compiles the original range/undefined/indicator
// loops in a temporary driver; no GeoDa GUI, library or project writes.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.mts');
const shared=path.resolve(process.env.GEODA_SELECTION_STAGE||'.','apps/shared');
const {createTools}=require(path.join(shared,'data-tools.ts'));
const {createSession}=require(path.join(shared,'sql-client.ts'));
const out=process.argv[2];

function legacy(rows) {
  const repo=path.resolve(process.env.GEODA_SOURCE || '../geoda');
  const src='DialogTools/RangeSelectionDlg.cpp';
  const raw=fs.readFileSync(path.join(repo,src));
  execFileSync('git',['diff','--exit-code','HEAD','--',src],{cwd:repo});
  const source=raw.toString().replaceAll('\r','');
  function block(text,start,end) {
    const a=text.indexOf(start),b=text.indexOf(end,a+1);
    assert(a>=0 && b>a,'Source changed at '+start);
    return text.slice(a,b);
  }
  const range=block(source,'void RangeSelectionDlg::OnSelRangeClick','void RangeSelectionDlg::OnSelUndefClick');
  const missing=block(source,'void RangeSelectionDlg::OnSelUndefClick','void RangeSelectionDlg::OnRandomSelClick');
  const assign=block(source,'void RangeSelectionDlg::OnApplySaveClick','void RangeSelectionDlg::OnCloseClick');
  const driver=`
#include <vector>
#include <iostream>
struct Radio { bool value; bool GetValue(){return value;} };
struct Text { bool IsEmpty(){return false;} };
int main(){
 int n; std::cin>>n;
 struct Table {int n;int GetNumberRows(){return n;}} table{n};
 Table* table_int=&table;
 std::vector<double> x(n),y(n);
 std::vector<bool> h(n),undefined(n);
 for(int i=0;i<n;i++)std::cin>>x[i]>>y[i];
 auto print=[&](){for(int i=0;i<n;i++)if(h[i])std::cout<<i<<" ";std::cout<<"\\n";};
 auto select=[&](std::vector<double>& vec,double min_dval,double max_dval,int op){
    Radio r1{op==0},r2{op==1};
    auto m_radio_newselect=&r1,m_radio_subselect=&r2;
    ${block(range,'bool no_hl','double min_dval')}
    ${block(range.split('GdaConst::double_type')[1],'for (int i=0','selection_lbl =')}
    ${block(range,'bool update_flag','if (update_flag)')}
    print();
 };
 select(x,25,45,0);select(y,0,20000,1);select(x,60,100,2);
 std::vector<double> t(n);
 bool sel_checked=true,unsel_checked=true;
 Text sel_c_str,unsel_c_str;
 int obs=n;
 double sel_c=2.5,unsel_c=-1;
 ${block(assign.split('GdaConst::double_type')[1],'if (sel_checked)','table_int->SetColData')}
 for(double v:t)std::cout<<v<<" ";
 std::cout<<"\\n";
 bool selection_changed=false;
 for(int i=0;i<n;i++)undefined[i]=(i%9==0);
 ${block(missing,'for (int i=0','if (selection_changed)')}
 print();
}`;
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'geoda-range-'));
  try {
    const binary=path.join(tmp,'driver');
    execFileSync('c++',['-x','c++','-std=c++17','-o',binary,'-'],{input:driver});
    const text=execFileSync(binary,[],{encoding:'utf8',input:
      rows.length+'\n'+rows.map(p=>p.Litercy+' '+p.Crm_prs).join('\n')+'\n'});
    return {sha256:createHash('sha256').update(raw).digest('hex'),
      revision:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),
      cases:text.trim().split('\n').map(line=>line.trim().split(' ').map(Number))};
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}

(async()=>{
  const {combineSelection:combine}=await import(path.join(shared,'selectionReport.ts'));
  const e=await createEngine();
  const tools=createTools(e);
  const props=JSON.parse(fs.readFileSync('assets/demo/Guerry.geojson')).features.map(f=>f.properties);
  const keys=props.map(p=>p.CODE_DE);
  const scope={version:'one',epoch:1};
  const session=createSession({current:()=>scope,snapshot:async()=>({keys,layers:[]}),
    start:()=>({stop(){},request:async({op,request})=>op==='register'?true:tools(request)})});
  const call=(op,params={})=>session.invoke({epoch:1,op:'tools',request:{op,...params}});
  const select=async(column,min,max,missing=false)=>(await call('selection',{column,min,max,missing})).slots;
  const expected=match=>props.flatMap((p,i)=>match(p,i)?[i]:[]);
  const n=keys.length;
  try {
    await e.register('geoda',fs.readFileSync(path.join(out,'Guerry.arrow')));
    // Reverse the relational scan order. The project snapshot retains original order.
    await e.query('CREATE OR REPLACE TABLE geoda AS SELECT * FROM geoda ORDER BY __geoda_id DESC');
    const bounds=await call('bounds',{column:'Litercy'});
    assert.deepEqual(bounds,{rows:n,missing:0,min:Math.min(...props.map(p=>p.Litercy)),max:Math.max(...props.map(p=>p.Litercy))});
    const first=combine(n,[],await select('Litercy',25,45),'new');
    const sub=combine(n,first,await select('Crm_prs',0,20000),'sub');
    const append=combine(n,sub,await select('Litercy',60,100),'append');
    const inRange=p=>p.Litercy>=25 && p.Litercy<=45;
    assert.deepEqual(first,expected(inRange));
    assert.deepEqual(sub,expected(p=>inRange(p) && p.Crm_prs<=20000));
    assert.deepEqual(append,expected(p=>(inRange(p) && p.Crm_prs<=20000) || p.Litercy>=60));
    assert.deepEqual(combine(n,[],first,'sub'),first);
    assert.deepEqual(combine(n,append,[],'invert'),expected((_,i)=>!append.includes(i)));
    assert.deepEqual(combine(n,append,[],'clear'),[]);
    assert.deepEqual(await select('Litercy',37,37),expected(p=>p.Litercy===37));
    assert.deepEqual(await select('Litercy','22.5',''),expected(p=>p.Litercy>=22.5));
    const indicator=await call('indicator',{slots:append,field:'Flag',selected:2.5,unselected:-1});
    const index=new Map(indicator.keys.map((k,i)=>[k,indicator.values[i]]));
    const values=keys.map(k=>index.get(k));
    assert.deepEqual(values,keys.map((_,i)=>append.includes(i)?2.5:-1));
    const subset=await call('subset',{slots:sub,name:'Subselection'});
    assert(subset.linked);
    assert.deepEqual(JSON.parse(subset.geojson).features.map(f=>f.id),sub.map(i=>keys[i]));
    const bad=[
      ['selection',{column:'Litercy; DROP TABLE geoda;'}],
      ['selection',{column:'Litercy',max:"0 OR TRUE"}],
      ['selection',{column:'Litercy',min:3,max:1}],
      ['selection',{column:'Region'}],
      ['subset',{slots:[],name:'none'}],
      ['subset',{slots:[0,0],name:'dup'}],
      ['indicator',{slots:[n],field:'notHere',selected:1}],
      ['indicator',{slots:[],field:'Litercy',selected:1}],
    ];
    for (const [op,params] of bad) await assert.rejects(call(op,params));
    const modified=props.filter((p,i)=>i%9===0).map(p=>"'"+p.CODE_DE+"'").join(',');
    await e.query('UPDATE geoda SET Litercy=NULL WHERE __geoda_id IN ('+modified+')');
    const missing=combine(n,append,await select('Litercy',0,0,true),'missing');
    assert.deepEqual(missing,expected((_,i)=>i%9===0));
    assert.equal((await call('bounds',{column:'Litercy'})).missing,missing.length);
    const cases=[first,sub,append,values,missing];
    const reference=require('../reference/selection16-legacy.json');
    if (process.env.GEODA_REFRESH_REFERENCE==='1') assert.deepEqual(legacy(props),reference);
    assert.deepEqual(cases,reference.cases);

    scope.version='two';
    const rows=100007;
    const tricky="X'); DROP TABLE geoda; --";
    keys.length=0;
    for (let i=0;i<rows;i++) keys.push(i===0?tricky:String(i));
    await e.query(`CREATE OR REPLACE TABLE geoda AS SELECT
      IF(i=0,'X''); DROP TABLE geoda; --',i::VARCHAR) AS __geoda_id,i AS measure,
      ST_Point(2,48) AS geometry FROM range(${rows}) t(i) ORDER BY i DESC`);
    const all=await select('measure',0,rows-1);
    assert.equal(all.length,rows);
    assert(all.every((v,i)=>i===v));
    const large=await call('indicator',{field:'all',slots:all,selected:5,unselected:null});
    assert.equal(large.values.length,rows);
    assert(large.values.every(x=>x===5));
    const pick=await call('subset',{slots:[rows-1,0],name:'Quote'});
    assert.deepEqual(JSON.parse(pick.geojson).features.map(f=>f.id),[String(rows-1),tricky]);
    assert.deepEqual((await tools({op:'catalog'})).tables.map(t=>[t.name,t.rows]),[['geoda',rows]]);
    fs.writeFileSync(path.join(out,'selection16.json'),
      JSON.stringify({passed:true,bounds,cases,reference,rows,negative:bad.length},null,2)+'\n');
    console.log('PASS Guerry Selection Tool, 100007 keys, '+bad.length+' invalid inputs'+(reference?', original C++ loops':''));
  } finally {
    session.close();
    await e.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
