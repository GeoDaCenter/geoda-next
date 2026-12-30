import test from 'node:test';
import assert from 'node:assert/strict';
import {displayValue,validateVariable} from '../../apps/shared/variable-format.ts';

test('Display decimals never change a value, missingness or numeric-looking text',()=>{
  for (const value of ['00123','',null,undefined,false,true])
    assert.equal(displayValue(value,{style:'dot',digits:4}),value);
  assert.equal(displayValue(-87.648174955,{digits:4}),'-87.6482');
  assert.equal(displayValue(-87.648174955,{style:'dot',digits:4}),'-87,6482');
  assert.equal(displayValue(1234.5,{style:'comma',digits:3}),'1,234.500');
  assert.equal(displayValue(1200,{style:'dot',digits:null}),'1.200');
  assert.equal(displayValue(1234.56,{style:'plain',digits:0}),'1235');
  assert.equal(displayValue(1234.56,{}),1234.56);
  assert.equal(displayValue(1e-9),1e-9);
});

test('Rename checks collisions, reserved names, normalized input and UTF-8 byte cap',()=>{
  const fields=['Date','ID','Longitude'];
  for(const invalid of ['Id','DATE','__geoda_IDs','__GEODA_ID','Geometry','', ' x','x ','a\nb','值'.repeat(43)])
    assert.ok(validateVariable(invalid,fields,'Longitude'));
  for(const valid of ['longitude','Longitude','East','值'.repeat(42)])
    assert.equal(validateVariable(valid,fields,'Longitude'),'');
  assert.ok(validateVariable('Longitude',fields));
});
