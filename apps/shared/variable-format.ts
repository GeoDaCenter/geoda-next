export type Separators = {decimal:string;thousands:string};
type Format = {kind?:string;style?:string;digits?:number|null};
export const variableTools={
  properties:'Edit Variable Properties',
  rename:'Rename Variable',
  addVariable:'Add Variable',
  dropVariable:'Delete Variable(s)',
  format:'Setup Number Formatting',
};
export const typeNames={
  number:'Real', integer:'Integer', text:'String', date:'Date', time:'Time', datetime:'Date/Time',
  bool:'Boolean', unknown:'Undefined',
};
// Header capacity, not a floating point estimate. Reserve a byte for the
// minus sign and include a leading zero when storing fractional values.
export function dbfRange({kind,dbf}: {kind:string;dbf?:{width:number;decimals:number}|undefined}){
  if(!dbf||!['integer','number'].includes(kind))return;
  const {width,decimals}=dbf;
  const whole=width-(decimals?decimals+1:0);
  if(!Number.isInteger(width)||width>35||whole<1||decimals<0||decimals>15)return;
  const fraction=decimals?'.'+'9'.repeat(decimals):'';
  return {minimum:whole===1?'0':'-'+'9'.repeat(whole-1)+fraction,
    maximum:'9'.repeat(whole)+fraction};
}

export const validSeparators=({decimal,thousands}: Separators)=>['.',','].includes(decimal)&&['.',',',' ',''].includes(thousands)&&decimal!==thousands;
export function systemSeparators(locale?: string): Separators{
  const parts=new Intl.NumberFormat(locale).formatToParts(12345.6);
  const part=(type:string)=>parts.find(p=>p.type===type)?.value;
  const decimal=part('decimal')===','?',':'.';
  const group=part('group');
  const thousands=!group?'':/\s/u.test(group)?' ':group;
  return validSeparators({decimal,thousands})?{decimal,thousands}:{decimal,thousands:decimal==='.'?',':'.'};
}

const formatters=new Map<string,Intl.NumberFormat>();
export function displayValue<T>(value:T,format?: Format|null,separators?: Separators|null,defaultDigits?: number|null) {
  if (typeof value!=='number' || !format) return value;
  const {style='plain'}=format;
  const digits=format.digits??(format.kind==='number'?defaultDigits:null);
  if (style==='plain') {
    const text=digits==null?value:value.toFixed(digits);
    if(!separators)return text;
    const [base,exponent]=String(text).split('e');
    const [whole,fraction]=base!.split('.');
    return whole!.replace(/\B(?=(\d{3})+(?!\d))/g,separators.thousands)
      +(fraction===undefined?'':separators.decimal+fraction)+(exponent===undefined?'':'e'+exponent);
  }
  const key=style+'-'+digits;
  if(!formatters.has(key)) {
    const options=digits==null?{maximumSignificantDigits:17}:
      {minimumFractionDigits:digits,maximumFractionDigits:digits};
    formatters.set(key,new Intl.NumberFormat(style==='comma'?'en-US':'de-DE',options));
  }
  return formatters.get(key)!.format(value);
}
export function validateVariable(name: string,fields: string[],prior?: string){
  if(!name || name.trim()!==name || new TextEncoder().encode(name).length>128 || /[\x00-\x1F\x7F]/.test(name))
    return 'Enter a variable name of 1–128 bytes without leading or trailing spaces.';
  if(name===prior) return '';
  if(['geometry','__geoda_id','__geoda_ids',...fields.filter(f=>f!==prior)]
    .some(s=>s.toLowerCase()===name.toLowerCase()))
    return 'Choose a unique, non-reserved variable name.';
  return '';
}
