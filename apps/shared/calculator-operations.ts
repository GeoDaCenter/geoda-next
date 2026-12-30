import {oneOf,isList,isRecord} from './guards.ts';
import type {TimeGroups,TimeGroup} from './time-groups.ts';
type Settings=Record<string,unknown>&{op:string;mode?:string;a?:string;b?:string;x?:string;y?:string};
type GroupInputs=Record<string,unknown>&{op:string;a?:string|number;b?:string|number;x?:string|number;y?:string|number};
type Operation=Record<string,unknown>&{op:string;seed?:number};
export type PageClient={
  onPage:(callback:(page:Record<string,unknown>)=>void)=>()=>void;
  send:(request:Extract<import('./gridMessages.ts').GridMessage,{op:'page'}>)=>unknown;
};
function isSpatial(step:GroupInputs):step is GroupInputs & Parameters<typeof calculatorSpec>[0]{
  return typeof step.x==='string'&&(step.y===undefined||typeof step.y==='string')&&
    (step.name===undefined||typeof step.name==='string')&&
    (step.scale===undefined||typeof step.scale==='string'||typeof step.scale==='number')&&
    ['standard','diagonal','median','binary'].every(k=>step[k]===undefined||typeof step[k]==='boolean');
}
// GeoDa, vol. 1 §2.4.2. The expression runs in both DuckDB engines. Assign
// the preview values themselves, especially for a random draw or permutation.
import {calculatorRates,calculatorSpec} from './rateCalculations.ts';
import { quoted } from './table-preview.ts';
import { numberOrNull } from './SelectionForm.ts';

export const operations = {
  special: { normal:'NORMAL RANDOM', uniform:'UNIFORM RANDOM', enumerate:'ENUMERATE' },
  univariate: {
    assign:'ASSIGN', negate:'NEGATIVE', invert:'INVERT', sqrt:'SQUARE ROOT',
    log10:'LOG (base 10)', ln:'LOG (base e)', center:'DEVIATION FROM MEAN',
    z:'STANDARDIZED (Z)', shuffle:'SHUFFLE', mad:'STANDARDIZED (MAD)',
    adjust:'RANGE ADJUST', range:'RANGE STANDARDIZE',
  },
  bivariate: { add:'ADD', subtract:'SUBTRACT', multiply:'MULTIPLY', divide:'DIVIDE', power:'POWER' },
};

const historyKey='geoda.datePatterns.v1';
export const validPattern=(s:unknown):s is string=>typeof s==='string' && s.length<=128 &&
  (/%[Yy]/.test(s) ? /%m/.test(s) && /%[de]/.test(s) : /%[HI]/.test(s) && !/%[mde]/.test(s)) && /^(?:%[YymdHeIMSp%]|[-/., :])+$/.test(s);
const dateFormatsKey='geoda-next.date-formats.v1';
export const defaultDateFormats=[
  '%Y-%m-%d %H:%M:%S','%Y/%m/%d %H:%M:%S','%d.%m.%Y %H:%M:%S','%m/%d/%Y %H:%M:%S',
  '%Y-%m-%d','%m/%d/%Y','%Y/%m/%d','%H:%M:%S','%H:%M','%Y/%m/%d %H:%M %p','%m/%d/%Y %I:%M:%S %p',
];
export function parseDateFormats(text:string) {
  const items=text.split(',').map(s=>s.trim());
  return items.length<=32 && new Set(items).size===items.length && items.every(validPattern) ? items : null;
}
export function readDateFormats() {
  try { return parseDateFormats(localStorage.getItem(dateFormatsKey)||'') ?? defaultDateFormats; }
  catch { return defaultDateFormats; }
}
export function saveDateFormats(items:string[]) {
  const text=items.join(',');
  try {
    if(text===defaultDateFormats.join(','))localStorage.removeItem(dateFormatsKey);
    else localStorage.setItem(dateFormatsKey,text);
  } catch { throw Error('Could not save this preference.'); }
}

export function readPatterns() {
  try {
    const saved:unknown=JSON.parse(localStorage.getItem(historyKey)||'[]');
    return isList(saved)?saved.filter(validPattern).slice(0,8):[];
  } catch { return []; }
}
// Store only the pattern, never an input value. Conversion remains usable
// when a browser disallows persistent preferences.
export function writePatterns(patterns:string[]) {
  try { localStorage.setItem(historyKey,JSON.stringify(patterns)); return true; }
  catch { return false; }
}

export const dateDefaults={mode:'date',datePart:'Year',dateFormat:'auto',dateColumn:'',dateConstant:''};
export const dates = ['Year','Month','Day','Hour','Minute','Second'];
export const formats = {
  '%m/%d/%Y %I:%M:%S %p': 'MM/DD/YYYY hh:mm:ss AM/PM',
  '%m/%d/%Y': 'MM/DD/YYYY',
  '%d/%m/%Y': 'DD/MM/YYYY',
  '%Y-%m-%d': 'YYYY-MM-DD',
  '%Y-%m-%d %H:%M:%S': 'YYYY-MM-DD HH:mm:ss',
  '%Y%m%d': 'YYYYMMDD',
  '%Y%m%d%H%M%S': 'YYYYMMDDHHmmss',
  '%H:%M:%S': 'HH:mm:ss',
  '%I:%M:%S %p': 'hh:mm:ss AM/PM',
};

export function dateFormula(column:string, format:string, part:string) {
  const patterns=format==='auto'?readDateFormats():[format];
  if (!column || !patterns.every(validPattern) || !dates.includes(part)) throw Error('Choose a date and format.');
  const expressions=patterns.map(pattern=>{
    const parsed="try_strptime(trim(" + quoted(column) + "::VARCHAR), '" + pattern.replaceAll('%e','%-d') + "')";
    // GeoDa uses zero for the date components of a clock, even in the expression editor.
    if(!/%[Yy]/.test(pattern) && dates.indexOf(part)<3)return '0 * hour('+parsed+')';
    return part.toLowerCase() + '(' + parsed + ')';
  });
  return patterns.length===1 ? expressions[0]! : 'coalesce('+expressions.join(', ')+')';
}

function number(text:string|undefined) {
  const n = numberOrNull(text??'');
  if (n === null) throw Error('Enter a constant.');
  return n;
}

// GeoDa I §13.2.3. Fisher–Yates on one source snapshot, never on a
// database scan order. Applying the same permutation to every period
// moves the whole record through space without scrambling its history.
function seed32(seed:unknown) {
  const value=Number(seed);
  if(!/^\d+$/.test(String(seed))||!Number.isInteger(value)||value<0||value>0xffffffff)
    throw Error('Enter a whole-number seed between 0 and 4294967295.');
  return value;
}
export function shuffled<T,V extends {sourceKeys:string[];keys:string[];values:T[]}>(result:V,settings:Settings) {
  if(settings.mode!=='univariate'||settings.op!=='shuffle'||!settings.fixedShuffle)return result;
  let state=seed32(settings.shuffleSeed);
  // Mulberry32, using unsigned integer draws and rejection before modulo.
  function next(){
    let t=state=(state+0x6D2B79F5)>>>0;
    t=Math.imul(t^t>>>15,1|t);
    t^=t+Math.imul(t^t>>>7,61|t);
    return (t^t>>>14)>>>0;
  }
  const keys=result.sourceKeys;
  if(!Array.isArray(keys)||!keys.length||keys.length!==result.keys.length||
      result.values.length!==keys.length||new Set(keys).size!==keys.length)
    throw Error('Expected one value per source row.');
  const byId=new Map(result.keys.map((key,i)=>[key,result.values[i]]));
  if(byId.size!==keys.length||keys.some(key=>!byId.has(key)))throw Error('Source keys changed.');
  const values=keys.map(key=>byId.get(key));
  for(let i=keys.length-1;i>0;--i){
    const limit=Math.floor(4294967296/(i+1))*(i+1);
    let draw;
    do{draw=next();}while(draw>=limit);
    const j=draw%(i+1);
    [values[i],values[j]]=[values[j],values[i]];
  }
  return {...result,keys,values};
}

export const specialDefaults={mode:'special',op:'normal',a:'0',b:'1.0',seed:'123456789',fixed:false};

export function unaryOptions({op,x,a,fixedShuffle,shuffleSeed}:Settings,preview=false){
  const options:Operation={op:'univariate',method:op,x:x||number(a)};
  if(op==='shuffle')options.seed=fixedShuffle?seed32(shuffleSeed):preview?crypto.getRandomValues(new Uint32Array(1))[0]!:0;
  return options;
}

export function calculatorOptions(settings:Settings,preview=false):Operation{
  if(settings.mode==='date'){
    const {datePart:part,dateFormat:pattern,dateColumn:x,dateConstant:constant}=settings;
    return {op:'date',part,...(pattern==='auto'?{patterns:readDateFormats()}:{pattern}),...(x?{x}:{constant})};
  }
  if(settings.mode==='special')return specialOptions(settings,preview);
  if(settings.mode==='univariate')return unaryOptions(settings,preview);
  const {op,x,a,y,b}=settings;
  if(settings.mode!=='bivariate'||!Object.hasOwn(operations.bivariate,op))throw Error('Unknown operation.');
  return {op:'bivariate',method:op,x:x||number(a),y:y||number(b)};
}

export function specialOptions({op,a,b,seed,fixed,stream}:Settings,preview=false):Operation {
  if(op==='enumerate')return {op};
  const options:Operation={op,seed:fixed?seed32(seed):preview?crypto.getRandomValues(new Uint32Array(1))[0]!:0};
  if(fixed&&stream==='splitmix')options.stream=stream;
  if(op==='normal'){
    options.mean=number(a);
    const deviation=options.deviation=number(b);
    if(deviation<=0)throw Error('Standard deviation must be positive.');
  }
  return options;
}

export function formula({ op, x, y, a, b, fixedShuffle, shuffleSeed }:Settings) {
  // Blank variable selectors designate a typed numeric constant.
  const input = (field:string|undefined, value:string|undefined) => '(' + (field ? quoted(field) : number(value)) + '::DOUBLE)';
  if (op === 'enumerate') return '1'; // replaced using the actual paged table order
  if (op === 'uniform') return 'random()';
  if (op === 'normal') {
    if (number(b) <= 0) throw Error('Standard deviation must be positive.');
    return number(a)+' + '+number(b)+' * sqrt(-2 * ln(1 - random())) * cos(2 * pi() * random())';
  }
  const l = input(x,a);
  if (Object.hasOwn(operations.bivariate, op)) {
    const r = input(y,b);
    if (op === 'divide') return l+' / nullif('+r+', 0)';
    if (op === 'power') return `CASE WHEN (${l}<0 AND ${r}<>trunc(${r})) OR (${l}=0 AND ${r}<0)
      THEN NULL ELSE pow(${l},${r}) END`;
    if(!oneOf(op,['add','subtract','multiply']))throw Error('Unknown operation.');
    return l + ({add:' + ', subtract:' - ', multiply:' * '})[op] + r;
  }
  const centered = `(${l} - avg(${l}) OVER ())`;
  const span = `(max(${l}) OVER () - min(${l}) OVER ())`;
  const complete = `WHEN count(${l}) OVER () <> count(*) OVER ()
    THEN error('This operation requires a variable without missing values.')`;
  switch (op) {
    case 'assign': return l;
    case 'negate': return '-' + l;
    case 'invert': return `1 / nullif(${l}, 0)`;
    case 'sqrt': return `CASE WHEN ${l}>=0 THEN sqrt(${l}) END`;
    case 'ln': case 'log10': return `CASE WHEN ${l}>0 THEN ${op}(${l}) END`;
    case 'center': return `CASE ${complete} ELSE ${centered} END`;
    case 'z':
      return `CASE ${complete}
        WHEN count(*) OVER () < 2 OR stddev_samp(${l}) OVER () = 0 THEN error('Standard deviation is undefined or zero.')
        ELSE ${centered} / stddev_samp(${l}) OVER () END`;
    case 'mad': {
      // Mean absolute deviation, not DuckDB mad() (median absolute deviation).
      const mad = `(SELECT avg(abs(d)) FROM (SELECT ${centered} AS d FROM geoda))`;
      return `coalesce(${centered} / nullif(${mad}, 0), ${l})`;
    }
    case 'adjust': return `coalesce(${l} / nullif(${span}, 0), ${l})`;
    case 'range': return `coalesce((${l} - min(${l}) OVER ()) / nullif(${span}, 0), ${l})`;
    case 'shuffle':
      if(fixedShuffle){seed32(shuffleSeed);return l;}
      return `(SELECT v FROM
      (SELECT __geoda_id AS k, row_number() OVER (ORDER BY __geoda_id) AS ix FROM geoda) AS src
      JOIN (SELECT ${l} AS v, row_number() OVER (ORDER BY random()) AS ix FROM geoda) AS perm USING(ix)
      WHERE src.k=geoda.__geoda_id)`;
    default: throw Error('Unknown operation.');
  }
}

// Read the same ordering as Table, including ties, computed fields, missing
// values and Move Selected to Top. SQL physical row IDs are not project keys.
let sequence = 1_000_000_000;
export async function enumerate<T extends {sourceKeys:string[]}>(result:T, { tableOrder, epoch }:{
  tableOrder?:import('./gridMessages.ts').GridQuery;epoch:string|number
}, client:PageClient, current:()=>boolean) {
  const keys = result.sourceKeys;
  let ordered = keys;
  if (tableOrder && (tableOrder.sort != null || tableOrder.front)) {
    ordered = [];
    while (ordered.length < keys.length) {
      if (!current()) throw Error('Table closed.');
      const start = ordered.length;
      const request = ++sequence;
      const items = await new Promise<{key:string}[]>((resolve, reject) => {
        const timer = setTimeout(() => finish(Error('Table order changed. Open Calculator again.')), 10000);
        const off = client.onPage(reply => {
          if (reply.request !== request) return;
          if (reply.epoch !== epoch || reply.start !== start ||
              !isList(reply.items)||!reply.items.every((item):item is {key:string}=>isRecord(item)&&typeof item.key==='string')||
              reply.items.length !== Math.min(100, keys.length-start)) {
            finish(Error('Unexpected table page.'));
          } else finish(null, reply.items);
        });
        function finish(error:unknown, value?:{key:string}[]) {
          clearTimeout(timer);
          off();
          if (error||!value) reject(error);
          else resolve(value);
        }
        try {
          Promise.resolve(client.send({...tableOrder,op:'page',epoch,request,start,limit:100})).catch(finish);
        } catch (e) { finish(e); }
      });
      for (const item of items) ordered.push(item.key);
    }
  }
  const rank = new Map(ordered.map((key,i) => [key,i+1]));
  if (rank.size !== keys.length || keys.some(k => !rank.has(k))) throw Error('Unexpected table keys.');
  return {...result, keys:ordered, values:ordered.map((_, i)=>i+1)};
}

// A physical field is pinned. A virtual group supplies the matching column
// at each populated destination period. Resolve all periods before querying.
export const groupOutput=(mode:string|undefined)=>!!mode&&['special','univariate','bivariate','date','lag','rates'].includes(mode);
export function groupedCalculation(time:TimeGroups,group:TimeGroup,options:GroupInputs,settings?:Settings){
  const targets=group.fields.filter(Boolean);
  if(Object.hasOwn(operations.special,options.op))return {...options,targets};
  const rate=Object.hasOwn(calculatorRates,options.op);
  const spatial=rate||options.op==='lag';
  if(!spatial&&!['date','univariate','bivariate'].includes(options.op))throw Error('Choose a calculator operation for a time group.');
  const inputs:('x'|'y')[]=rate||options.op==='bivariate'?['x','y']:['x'];
  const mapped=inputs.map(key=>{
    const all=!!settings?.[(options.op==='date'?'dateColumn':key)+'All'];
    const source=settings
      ?all&&time.groups.find(g=>typeof options[key]==='string'&&g.fields.includes(options[key]))
      :time.groups.find(g=>g.name===options[key]);
    if(all&&!source)throw Error('Time groups changed. Refresh the preview.');
    return [key,source] as const;
  });
  const steps=group.fields.flatMap<Record<string,unknown>>((target,i)=>{
    if(!target)return [];
    const step:GroupInputs={...options};
    for(const [key,source] of mapped){
      if(!source)continue;
      if(!source.fields[i])throw Error('A source period is missing. Choose a populated period or another input.');
      step[key]=source.fields[i];
    }
    if(rate&&step.x===step.y)throw Error('Choose distinct event and base variables.');
    if(!spatial)return [step];
    if(!isSpatial(step))throw Error('Invalid spatial operation.');
    return [calculatorSpec(step)];
  });
  return {targets,steps};
}
