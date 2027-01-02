// The long and wide forms use different identifiers. Check the actual
// requested columns, including the first period defined by Y and X.
export function panelLayoutIssue(layout:{
  wide?:{y:(string|undefined)[];x:string[][]};
  unit?:string;time?:string;key_time_suffix?:boolean;
}){
  if(layout.wide){
    const fields=[...layout.wide.y,...layout.wide.x.flat()];
    if(fields.some(f=>!f))return 'Choose a field for every variable in each period.';
    if(new Set(fields).size!==fields.length)return 'Use a different column for every variable and period.';
  }else{
    if(!layout.unit&&!layout.key_time_suffix)return 'Choose a unit identifier.';
    if(!layout.time)return 'Choose a time field.';
    if(layout.unit===layout.time)return 'Choose different fields for unit and time.';
  }
  return '';
}
