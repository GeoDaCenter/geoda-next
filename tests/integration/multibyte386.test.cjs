const {test}=require('node:test');
const assert=require('node:assert/strict');
const {reviewText,textEdit}=require('../../apps/shared/recode.cjs');
const {inverse}=require('../../apps/shared/multibyte.cjs');

test('Recover uniquely reversible East Asian sequences without best-fit substitutions',()=>{
  const cases=[
    ['gbk','上海','e4b88ae6b5b7'],['big5','測試','e6b8ace8a9a6'],
    ['shift_jis','日本','e697a5e69cac'],['euc-jp','中文','e4b8ade69687'],
    ['euc-kr','測試','e6b8ace8a9a6']
  ];
  for(const [from,expected,hex] of cases){
    const bytes=Buffer.from(hex,'hex');
    const input=new TextDecoder(from,{fatal:true}).decode(bytes);
    assert.equal(Buffer.from(inverse(from)(input)).toString('hex'),hex);
    const review=reviewText({keys:['a','b','c'],values:[input,'Area',null]},from,'utf-8');
    assert.deepEqual(review.changes,[['a',input,expected]]);
    assert.equal(review.summary.invalid,0);
  }
});
test('Reject ambiguous Shift JIS mappings and block the entire edit on lost bytes',()=>{
  const decode=hex=>new TextDecoder('shift_jis',{fatal:true}).decode(Buffer.from(hex,'hex'));
  assert.equal(decode('8790'),decode('81e0'));
  for(const invalid of [decode('8790'),'\ufffd','🗺']){
    const x=reviewText({keys:['1','2'],values:[decode('e697a5e69cac'),invalid]},'shift_jis','utf-8');
    assert.equal(x.summary.invalid,1);
    assert.equal(x.summary.changed,1);
    assert.throws(()=>textEdit(x,'municipality','municipality'));
  }
});
