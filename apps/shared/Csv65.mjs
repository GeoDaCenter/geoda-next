import {missingCell} from './Shape17.mjs';
export const inputTypes={auto:'Auto',string:'String',integer:'Integer',real:'Real',bool:'Boolean',
  date:'YYYY-MM-DD',datetime:'YYYY-MM-DD HH:MM:SS',usdate:'MM/DD/YYYY',usdatetime:'MM/DD/YYYY hh:mm:ss AM/PM'};

const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function fits(value,kind){
  const s=value.trim();
  if(kind==='integer')return /^[+-]?\d+(?:\.0+)?$/.test(s)&&Number.isSafeInteger(+s);
  if(kind==='real')return decimal.test(s)&&Number.isFinite(+s)&&(!/^[+-]?\d+$/.test(s)||Number.isSafeInteger(+s));
  if(kind==='bool')return /^(true|false)$/.test(s);
  if(['auto','string'].includes(kind))return true;
  const [calendar,time,period,extra]=s.split(/\s+/);
  const us=kind.startsWith('us');
  if(extra||!(us?/^\d{1,2}\/\d{1,2}\/\d{4}$/:/^\d{4}-\d{1,2}-\d{1,2}$/).test(calendar))return false;
  const parts=calendar.split(/[\/-]/).map(Number);
  const [y,m,d]=us?[parts[2],parts[0],parts[1]]:parts;
  const stamp=new Date(0);
  stamp.setUTCFullYear(y,m-1,d);
  if(!y||stamp.getUTCFullYear()!==y||stamp.getUTCMonth()!==m-1||stamp.getUTCDate()!==d)return false;
  if(!kind.endsWith('time'))return !time;
  if(!/^\d{1,2}:\d{1,2}:\d{1,2}$/.test(time))return false;
  const [hour,minute,second]=time.split(':').map(Number);
  return minute<60&&second<60&&(us?hour>=1&&hour<=12&&/^(AM|PM)$/i.test(period):hour<24&&!period);
}
export function columnChoices({fields,rows,id,x,y,missing},overrides){
  const problems=[];
  const cells=fields.map((field,i)=>{
    const values=rows.filter(r=>r.length===fields.length).map(r=>r[i]).filter(v=>!missingCell(v,missing));
    const selected=field===id?'string':Object.hasOwn(overrides,field)?overrides[field]:'auto';
    // Follow Rust's default. Leading zero codes and large integer IDs remain text.
    const guess=!values.length?'':values.every(v=>fits(v,'real')&&!/^[+-]?0\d/.test(v.trim()))?'Real':'String';
    const invalid=values.find(v=>!fits(v,selected));
    if(field!==id&&invalid!==undefined)problems.push(field+' does not match '+inputTypes[selected]+' in the preview.');
    if((field===x||field===y)&&!['auto','integer','real'].includes(selected)&&field!==id)
      problems.push('Choose a numeric type for '+field+' or select a different coordinate.');
    return {field,guess,selected};
  });
  const types=Object.fromEntries(cells.filter(c=>c.field!==id&&c.selected!=='auto').map(c=>[c.field,c.selected]));
  return {cells,types,error:problems[0]};
}
