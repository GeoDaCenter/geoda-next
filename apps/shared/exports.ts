import type {Engine} from '../sql/common.ts';
export type Scalar = string|number|boolean|null;
export type Column = {name:string;numeric?:boolean;type?:string};
export type Attribute = Column & {type:string};
export type TableWriter = Pick<Engine,'sqlite'|'parquetTable'|'encodeVector'>;
export type Sqlite = Engine['sqlite'];

export function bytesForTransfer(bytes:Uint8Array):Uint8Array<ArrayBuffer>{
  if(bytes.buffer instanceof ArrayBuffer)return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return new Uint8Array(bytes);
}
