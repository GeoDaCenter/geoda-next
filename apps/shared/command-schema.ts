import {finite,isList,isRecord} from './guards.ts';

type Properties=Record<string,Schema>;
type ObjectSchema={
  type:'object';properties:Properties;required:readonly string[];additionalProperties:false;
};
type Schema={description?:string}&(
  ObjectSchema|{type:'array';minItems:number;maxItems:number;items:Schema}|
  {type:'boolean'}|{type:'number'|'integer';minimum?:number;maximum?:number;enum?:readonly number[]}|
  {type:'string';minLength?:number;maxLength?:number;pattern?:string;enum?:readonly string[]}
);
export type Tool={name:string;description:string;inputSchema:ObjectSchema};
type Items<I,Min,Max>=Min extends Max?Min extends 2?[I,I]:Min extends 3?[I,I,I]:Min extends 4?[I,I,I,I]:I[]:I[];
type Input<S>=S extends {enum:readonly (infer V)[]}?V:
  S extends {type:'boolean'}?boolean:S extends {type:'string'}?string:S extends {type:'number'|'integer'}?number:
  S extends {type:'array';items:infer I;minItems:infer Min;maxItems:infer Max}?Items<Input<I>,Min,Max>:
  S extends {type:'object';properties:infer P;required:readonly (infer K)[]}?
    {-readonly [F in keyof P as F extends K?F:never]:Input<P[F]>}&
    {-readonly [F in keyof P as F extends K?never:F]?:Input<P[F]>}:never;

export type Command<T extends Tool>=T extends Tool?[name:T['name'],args:Input<T['inputSchema']>]:never;
export type Args<T extends Tool,N extends T['name']>=Input<Extract<T,{name:N}>['inputSchema']>;

export const makeTool=<const Prefix extends string>(prefix:Prefix)=>
  <const Name extends string,const P extends Properties,const R extends readonly (keyof P&string)[]>(
    name:Name,description:string,properties:P,required:R)=>({
      name:`${prefix}${name}`,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
    } as const);

export const bool={type:'boolean'} as const;
export const integer=(minimum:number,maximum:number)=>({type:'integer',minimum,maximum} as const);
export const number=(minimum:number,maximum:number)=>({type:'number',minimum,maximum} as const);
export const string=(maxLength=1024,minLength=1)=>({type:'string',minLength,maxLength} as const);
export const choice=<const V extends string[]>(...values:V)=>({type:'string',enum:values} as const);
type List<A,B,I>={type:'array';minItems:A;maxItems:B;items:I};
export function list<A extends number,B extends number>(min:A,max:B):List<A,B,ReturnType<typeof string>>;
export function list<A extends number,B extends number,const I extends Schema>(min:A,max:B,items:I):List<A,B,I>;
export function list(minItems:number,maxItems:number,items:Schema=string()):List<number,number,Schema>{
  return {type:'array',items,minItems,maxItems};
}

function valid(v:unknown,s:Schema):boolean{
  switch(s.type){
    case 'object':return isRecord(v)&&s.required.every(k=>Object.hasOwn(v,k))&&
      Object.keys(v).every(k=>Object.hasOwn(s.properties,k)&&valid(v[k],s.properties[k]!));
    case 'array':return isList(v)&&v.length>=s.minItems&&v.length<=s.maxItems&&v.every(i=>valid(i,s.items));
    case 'boolean':return typeof v==='boolean';
    case 'number':case 'integer':
      return finite(v)&&(s.type==='number'||Number.isInteger(v))&&(!s.enum||s.enum.includes(v))&&
        v>=(s.minimum??-Infinity)&&v<=(s.maximum??Infinity);
    case 'string':
      return typeof v==='string'&&(!s.enum||s.enum.includes(v))&&(!s.pattern||new RegExp(s.pattern).test(v))&&
        v.length>=(s.minLength??0)&&v.length<=(s.maxLength??Infinity);
  }
}
export function checkInput<T extends Tool>(tools:readonly T[],name:string,args:unknown):Command<T>{
  const schema=tools.find(t=>t.name===name)?.inputSchema;
  if(!schema||!valid(args,schema))throw Error('Invalid arguments for '+name);
  // Preserve the association between the name and its validated argument object.
  return [name,args] as Command<T>;
}
