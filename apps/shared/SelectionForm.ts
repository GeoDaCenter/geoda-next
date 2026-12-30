// Controls retain empty strings. Only blank indicator boxes are nulls.
export function numberOrNull(text: string) {
  const value = text.trim();
  if (!value) return null;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
      !Number.isFinite(Number(value))) throw Error('Enter a finite number.');
  return Number(value);
}

export function rangeRequest(column: string, low: string, high: string) {
  const min = numberOrNull(low);
  const max = numberOrNull(high);
  if (!column || min == null || max == null) throw Error('Choose a variable and both endpoints.');
  if (min > max) throw Error('The lower bound must not exceed the upper bound.');
  return { op: 'selection', column, min, max };
}

export function saveRequest(kind: string, slots: number[], label: string, yes="", no="") {
  const name = label.trim();
  if (!name || /[\x00-\x1f\x7f-\x9f]/.test(name) || new TextEncoder().encode(name).length > 128)
    throw Error('Choose a name of 1–128 bytes without control characters.');
  if (kind === 'subset') {
    if (!slots.length) throw Error('Select at least one observation.');
    return { op: 'subset', slots, name };
  }
  if (kind !== 'indicator') throw Error('Unknown save option.');
  const selected = numberOrNull(yes), unselected = numberOrNull(no);
  if (selected === null && unselected === null) throw Error('Enter at least one value.');
  return { op: 'indicator', slots, field: name, selected, unselected };
}

// Selection Tool and both model-tool transports share this edit builder.
// Omitted groups preserve old values. An explicitly blank string writes null.
export function selectionEdit({revision,field,selected,unselected,confirm,kind,before,digits,neighborWeights}: {
  revision:string|number;field:string;selected?:string;unselected?:string;confirm?:string;
  kind?:string;before?:string;digits?:number;neighborWeights?:string|{matrix:string};
}) {
  const mask=neighborWeights===undefined?{}:{neighborWeights};
  const group=(text:string|undefined)=>({write:text!==undefined,value:text===undefined?null:numberOrNull(text)});
  const yes=group(selected),no=group(unselected);
  if(!yes.write&&!no.write)throw Error('Choose a group with at least one record to update.');
  if(confirm!==undefined){
    if(!field||field!==confirm||kind||before||digits!=null)throw Error('Review the target and confirm the update.');
    return {action:'assign',base:revision,...mask,field,confirm,selected:yes,unselected:no};
  }
  if(yes.value==null&&no.value==null)throw Error('Enter at least one value.');
  return {action:'add',name:field,position:before?{before}:'first',format:{kind:kind??'integer',digits},
    initial:{base:revision,...mask,selected:yes.value,unselected:no.value}};
}
