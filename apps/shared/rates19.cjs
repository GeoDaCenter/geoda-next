const {Rates}=require('./commands.json');
const rateFields={
  rate:'R_RAW_RT', risk:'R_EXCESS', eb:'R_EBS',
  spatialrate:'R_SPAT_RT', spatialeb:'R_SPAT_EBS',
};
const rateTools=Object.fromEntries(Object.keys(rateFields).map(id=>[id,id==='rate'?'Raw Rate':Rates[id]]));

// The calculator submits only a method, column names and a multiplier.
// Both hosts construct the same restricted study request.
function calculatorSpec({op,x,y,scale}) {
  if (!Object.hasOwn(rateTools,op)) throw Error('Unknown rate calculation.');
  if (![x,y].every(s=>typeof s==='string' && s.trim()))
    throw Error('Choose an event and a base variable.');
  const multiplier=op==='risk'?1:Number(scale??1);
  if (!Number.isFinite(multiplier) || multiplier<=0) throw Error('Set a positive rate multiplier.');
  return {model:'spatial_tool',method:op,x:[x,y],options:{scale:multiplier,table:true}};
}
function saveRates(field,keys,values){
  const name=field.trim();
  if (!name) throw Error('Enter a new variable name.');
  if (!keys.length || keys.length!==values.length || !values.every(Number.isFinite))
    throw Error('The rate calculation must return one finite value per record.');
  return {model:'save_rates',keys,fields:[{field:name,values}]};
}
module.exports={rateFields,rateTools,calculatorSpec,saveRates};
