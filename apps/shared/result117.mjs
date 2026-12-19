export function insertPosition(position){
  if(position==='first'||position==='last')return position;
  if(!position?.startsWith('before:')||position.length===7)throw Error('Select an insertion position.');
  return {before:position.slice(7)};
}
export function resultEdit({field,keys,values},{kind,digits,position}){
  const format={kind,...(kind==='number'&&digits!==''?{digits:Number(digits)}:{})};
  return {variable:{action:'add',name:field,format,position:insertPosition(position),initial:{keys,values}}};
}
// Fail before an edit is offered. Rust independently enforces conversions
// on the full keyed transaction, including values beyond the first page.
export function resultProblem(apply,target){
  if(!apply||!target||!apply.values)return '';
  const {kind}=target;
  if(kind==='text')return '';
  const i=apply.values.findIndex(v=>v!==null&&
    (!(typeof v==='number'&&Number.isFinite(v))||(kind==='integer'&&!Number.isSafeInteger(v))));
  return i<0?'':'Record '+apply.keys[i]+': choose '+(kind==='integer'?'Real for fractional results':'String for text results')+'.';
}
