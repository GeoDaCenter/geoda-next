const {test}=require('node:test');
const assert=require('node:assert/strict');
const {reviewText,textEdit}=require('../../apps/shared/recode.cjs');

test('Reconstruct Latin-1 bytes before decoding multi-byte city names',()=>{
  for(const [encoding,hex,expected] of [['gbk','b5d8cdbc','地图'],['big5','a661b9cf','地圖'],['shift_jis','926e907d','地図']]){
    const raw=Buffer.from(hex,'hex').toString('latin1');
    const result=reviewText({keys:['09','03','05'],values:['Tokyo',raw,null]},'iso-8859-1',encoding);
    assert.deepEqual(result.changes,[['03',raw,expected]]);
    assert.equal(result.summary.missing,1);
    assert.equal(textEdit(result,'city','city').action,'recode');
  }
});
test('A single invalid row blocks the entire patch',()=>{
  for(const bad of ['\ufffd','漢','\u0081','\u00ff','\u0000']){
    const result=reviewText({keys:['09','03'],values:['SÃ£o',bad]},'windows-1252','utf-8');
    assert.equal(result.summary.invalid,1);
    assert.equal(result.summary.changed,1);
    assert.throws(()=>textEdit(result,'city','city'));
  }
});
