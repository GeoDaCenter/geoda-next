// Narrow data from JSON, database drivers and IPC before using it.
export function isRecord(value: unknown): value is Record<string,unknown> {
  return value!==null&&typeof value==='object'&&!Array.isArray(value);
}
export const isList = (value: unknown): value is unknown[] => Array.isArray(value);
export const isInteger = (value: unknown): value is number => Number.isInteger(value);
export function isTriple(value: unknown): value is [number,number,number] {
  return isList(value)&&value.length===3&&Number.isFinite(value[0])&&Number.isFinite(value[1])&&Number.isFinite(value[2]);
}
export function isShape(value: unknown): value is 'rectangle'|'circle'|'line' {
  return value==='rectangle'||value==='circle'||value==='line';
}
export const finite = (value: unknown): value is number => typeof value==='number'&&Number.isFinite(value);
export const oneOf = <const T extends string|number>(value: unknown,values: readonly T[]): value is T =>
  values.some(item=>item===value);
export const integerIn = (value: unknown,lower: number,upper: number): value is number =>
  isInteger(value)&&value>=lower&&value<=upper;
export function isStringList(value: unknown): value is string[] {
  return isList(value)&&value.every(field=>typeof field==='string');
}
export const safeInteger = (value: unknown): value is number => Number.isSafeInteger(value);
export const inRange = (value: unknown,lower: number,upper: number): value is number =>
  finite(value)&&value>=lower&&value<=upper;
