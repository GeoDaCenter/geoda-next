// The two DuckDB drivers normalize scalars differently. Check the shape
// of metadata before treating a query result as a schema or row count.
export type QueryResult = {
  columns: string[];
  types: string[];
  rows: unknown[][];
  truncated: boolean;
};
export type Query = (statement: string,limit?: number)=>Promise<QueryResult>;
export type Column = [string,string,...unknown[]];

export async function describe(query: Query,sql: string,limit?: number) {
  const {rows}=await query('DESCRIBE '+sql,limit);
  if(!rows.every((row): row is Column=>typeof row[0]==='string'&&typeof row[1]==='string'))
    throw Error('Invalid column metadata.');
  return rows;
}

export function rowCount(result: QueryResult) {
  const count=result.rows[0]?.[0];
  if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0)throw Error('Invalid row count.');
  return count;
}

export function parseGeometry(value: unknown): unknown {
  if(value==null)return null;
  if(typeof value!=='string')throw Error('Invalid geometry data.');
  return JSON.parse(value);
}

export const literal = (s:string) => "'" + s.replaceAll("'", "''") + "'";
export const ident = (s:string) => '"' + s.replaceAll('"', '""') + '"';
