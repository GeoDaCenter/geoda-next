export type CsvSource = {fields:string[];rows:string[][];x:string;y:string;id:string;epsg:number;mode:string;missing:string};
// Volume 1 §2.3.1: read the available prefix only. Rust checks every record.
// Conventional X/Y and easting/northing require explicit projection choice.
export function coordinateNames(fields:string[], projected=false) {
  const choices=fields.map(f=>f.trim().toLowerCase().replace(/[ _.-]/g,''));
  const pick = (names:string[]) => {
    for (const name of names) {
      const i=choices.indexOf(name);
      if (i!==-1 && choices.lastIndexOf(name)===i) return fields[i]!;
    }
    return '';
  };
  const lon=pick(['longitude','lon','lng','long','decimallongitude']);
  const lat=pick(['latitude','lat','decimallatitude']);
  if (lon && lat) return {x:lon,y:lat};
  if (projected) {
    for (const [a,b] of [['x','y'],['easting','northing'],['east','north'],['xcoord','ycoord'],['xcoordinate','ycoordinate']] as const) {
      const x=pick([a]), y=pick([b]);
      if (x && y) return {x,y};
    }
  }
  return {x:'',y:''};
}

export function missingCell(value:string|undefined,missing:string) {
  return !value?.trim() || value.trim()===missing.trim();
}

function decimal(text:unknown) {
  const trimmed = String(text).trim();
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed) ? Number(trimmed) : NaN;
}

export function coordinateError(x:unknown,y:unknown,epsg:number) {
  const a=decimal(x),b=decimal(y);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Choose two numeric coordinate variables.';
  if (epsg===4326 && (Math.abs(a)>180 || Math.abs(b)>85.05112878))
    return 'Outside the WGS 84 map range. Check X (longitude), Y (latitude) and source CRS.';
  if (epsg===3857 && Math.max(Math.abs(a),Math.abs(b))>20037508.34279)
    return 'Outside the Web Mercator range.';
  // A quick range check. Rust validates the inverse and area of use on each row.
  if (epsg===3435 && (a<250000 || a>1500000 || b< -100000 || b>2250000))
    return 'Use Illinois East easting and northing in US survey feet.';
  if (epsg>=32601 && epsg<=32760 && (a<100000 || a>900000 || b<0 || b>10000000))
    return 'Check the UTM easting, northing and zone.';
  return '';
}

export function csvProblem({fields, rows, x, y, id, epsg, mode, missing}:CsvSource) {
  if (!fields.length || fields.includes('') || new Set(fields).size!==fields.length)
    return 'Choose a separator that gives unique, non-empty headers.';
  if (mode==='points' && (!x || !y || x===y)) return 'Choose different X and Y fields.';
  if (new TextEncoder().encode(missing.trim()).length > 128)
    return 'The missing value marker must be at most 128 bytes.';
  const seen=new Set();
  for (const [i,row] of rows.entries()) {
    // The host may have cut the last record at 64 KiB.
    if (row.length!==fields.length) continue;
    const label='Preview row '+(i+1)+': ';
    const key=row[fields.indexOf(id)];
    if (id && (!key?.trim() || seen.has(key))) return label+'choose a non-empty, unique ID.';
    seen.add(key);
    if (mode!=='points') continue;
    const a=row[fields.indexOf(x)],b=row[fields.indexOf(y)];
    if (missingCell(a,missing) || missingCell(b,missing))
      return label+'missing coordinate. Open as a table, then choose Tools → Shape → Points from Table to skip missing pairs.';
    const error=coordinateError(a,b,epsg);
    if (error) return label+error;
  }
  return '';
}

// Legacy CreateGridDlg ASCII layout: dimensions, then lower-left and upper-right.
export function parseGrid(text:string,epsg=4326) {
  const fields=text.trim().split(/\s+/).map(decimal);
  if (fields.length!==6 || !fields.every(Number.isFinite)) throw Error('Expected rows columns minX minY maxX maxY.');
  const [rows=0,columns=0,...bounds]=fields;
  const error=gridProblem(rows,columns,bounds,epsg);
  if (error) throw Error(error);
  return {rows,columns,bounds};
}

export function gridProblem(rows:number,columns:number,bounds:number[]|null|undefined,epsg=4326) {
  if (![rows,columns].every(v=>Number.isSafeInteger(v) && v>0) || rows*columns>250000)
    return 'Choose positive dimensions with up to 250,000 cells.';
  if (bounds) {
    const [west=NaN,south=NaN,east=NaN,north=NaN]=bounds;
    if (!(west<east && south<north)) return 'The upper-right corner must be north and east of the lower-left corner.';
    return coordinateError(west,south,epsg) || coordinateError(east,north,epsg);
  }
  return '';
}
