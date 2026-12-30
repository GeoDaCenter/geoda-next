// I §2.4.1.3 Encode. The textbook describes the control, not an
// encoding-specific dataset. Exercise 184 real Ceará municipality names.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {localAnalysis}=require('./local-analysis.cjs');
const {bom,convert,decode,labels}=require('../../apps/shared/text-encoding.ts');
const {stamp,transcode}=require('../../apps/desktop/csv-transcoding.mts');
const out=process.argv[2];
const fixture='d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c';
const {send,rows,same,check,write}=localAnalysis(out,'Ceara',{fixture,revision:'GeoDa I §2.4.1.3 Encode'});
const names=rows.map(r=>r.mun_name);
const fields=['code7','mun_name','micro_name','pop'];
const grid=rows.map(r=>fields.map(key=>r[key]));
const negative=[];
function reject(name,test,re){assert.throws(test,re);negative.push(name);}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const record={fixture,negative,encodings:Object.keys(labels).length,
  accented:names.filter(s=>/[^\x00-\x7F]/.test(s)).length,total:rows.reduce((v,r)=>v+r.pop,0)};
async function sample(ext,encoding,delimiter){
  const file=path.join(out,'Ceara113.'+ext);
  const plain=[fields,...grid].map(row=>row.join(delimiter)).join('\r\n')+'\r\n';
  // Characters used in this sample have identical Latin-1 and CP1252 bytes.
  const bytes=ext==='csv'?Buffer.from(plain,'latin1'):Buffer.from('\ufeff'+plain,'utf16le');
  fs.writeFileSync(file,bytes);
  if(ext==='csv')reject('UTF8 fallback',()=>decode(bytes,'utf-8'),/Invalid/);
  else reject('BOM conflict',()=>decode(bytes,'windows-1252'),/mark/);
  const stat=stamp(fs.statSync(file,{bigint:true}));
  const data=convert(bytes,encoding);
  assert.equal(new TextDecoder().decode(data),plain);
  const native=await transcode(file,encoding,stat);
  assert.deepEqual(native,data);
  await assert.rejects(transcode(file,encoding,'stale'),/File changed/);
  negative.push('stale '+ext);
  const scene=send({op:'open',name:'Ceara113',format:'csv',sizes:[data.length,0,0,0],
    options:{delimiter,id:'mun_name'}},data).scene;
  same(scene.keys,names);
  const id=ext.toUpperCase()+'113';
  const recipes={};
  for(const start of [0,100])recipes[start]={model:'geometry',method:'attributes',options:{start,limit:100}};
  const tables=Object.values(check(id,recipes));
  same(tables.flatMap(t=>t.keys),names);
  same(tables.flatMap(t=>t.rows),grid);
  for(const t of tables)same(t.fields,fields);
  record[ext]={encoding,bom:bom(bytes),sha:hash(bytes),converted:hash(native),rows:tables.flatMap(t=>t.rows)};
}
async function main(){
  await sample('csv','windows-1252',',');
  await sample('tsv','utf-16le','\t');
  assert.equal(decode(Buffer.from('abc\xC3','latin1'),'utf-8',true),'abc');
  assert.equal(decode(Buffer.from([0x80]),'windows-1252'),'€');
  assert.equal(decode(Buffer.from([0x80]),'iso-8859-1'),'\u0080');
  const examples={gbk:['b5d8cdbc','地图'],big5:['a661b9cf','地圖'],shift_jis:['926e907d','地図'],
    'euc-jp':['c3cfbfde','地図'],'euc-kr':['c1f6b5b5','지도'],'windows-1251':['ec e8 f0','мир'],
    'windows-1256':['e3d5d1','مصر'],cp852:['a5','ą'],'utf-16be':['feff573056fe','地图']};
  for(const [encoding,[hex,s]] of Object.entries(examples)){
    const bytes=Buffer.from(hex.replaceAll(' ',''),'hex');
    assert.equal(decode(bytes,encoding),s,encoding);
  }
  record.examples=Object.keys(examples);
  for(const k of Object.keys(labels))assert.equal(decode(Buffer.from('AB'),k),k==='utf-16le'?'䉁':k==='utf-16be'?'䅂':'AB');
  reject('unknown',()=>decode(Buffer.from('abc'),'constructor'),/Unsupported/);
  reject('NUL',()=>decode(Buffer.from([65,0,66]),'windows-1252'),/Null/);
  reject('unassigned',()=>decode(Buffer.from([129]),'windows-1252'),/Invalid/);
  reject('dangling UTF8',()=>decode(Buffer.from([195]),'utf-8'),/Invalid/);
  reject('dangling UTF16',()=>decode(Buffer.from([65]),'utf-16le'),/Invalid/);
  reject('invalid Shift JIS',()=>decode(Buffer.from([130]),'shift_jis'),/Invalid/);
  reject('bad tail',()=>convert(Buffer.concat([Buffer.alloc(65536,65),Buffer.from([129])]),'windows-1252'),/Invalid/);
  write('encoding113',record);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
