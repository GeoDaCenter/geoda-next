// GeoDa, vol. 1 §2.4.2. The expression runs in both DuckDB engines. Assign
// the preview values themselves, especially for a random draw or permutation.
import { quoted } from './DataTools.mjs';
import { numberOrNull } from './SelectionForm.mjs';

export const operations = {
  special: { enumerate:'ENUMERATE', normal:'NORMAL RANDOM', uniform:'UNIFORM RANDOM' },
  univariate: {
    assign:'ASSIGN', negate:'NEGATIVE', invert:'INVERT', sqrt:'SQUARE ROOT',
    log10:'LOG (base 10)', ln:'LOG (base e)', center:'DEVIATION FROM MEAN',
    z:'STANDARDIZED (Z)', mad:'STANDARDIZED (MAD)', shuffle:'SHUFFLE',
    adjust:'RANGE ADJUST', range:'RANGE STANDARDIZE',
  },
  bivariate: { add:'ADD', subtract:'SUBTRACT', multiply:'MULTIPLY', divide:'DIVIDE', power:'POWER' },
};

export const dates = ['Year','Month','Day','Hour','Minute','Second'];
export const formats = {
  '%m/%d/%Y %I:%M:%S %p': 'MM/DD/YYYY hh:mm:ss AM/PM',
  '%m/%d/%Y': 'MM/DD/YYYY',
  '%d/%m/%Y': 'DD/MM/YYYY',
  '%Y-%m-%d': 'YYYY-MM-DD',
  '%Y-%m-%d %H:%M:%S': 'YYYY-MM-DD HH:mm:ss',
};

export function dateFormula(column, format, part) {
  if (!column || !Object.hasOwn(formats,format) || !dates.includes(part)) throw Error('Choose a date and format.');
  return part.toLowerCase() + "(try_strptime(" + quoted(column) + "::VARCHAR, '" + format + "'))";
}

function number(text) {
  const n = numberOrNull(text);
  if (n === null) throw Error('Enter a constant.');
  return n;
}

export function formula({ op, x, y, a, b }) {
  // Blank variable selectors designate a typed numeric constant.
  const input = (field, value) => '(' + (field ? quoted(field) : number(value)) + '::DOUBLE)';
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
    case 'shuffle': return `(SELECT v FROM
      (SELECT __geoda_id AS k, row_number() OVER (ORDER BY __geoda_id) AS ix FROM geoda) AS src
      JOIN (SELECT ${l} AS v, row_number() OVER (ORDER BY random()) AS ix FROM geoda) AS perm USING(ix)
      WHERE src.k=geoda.__geoda_id)`;
    default: throw Error('Unknown operation.');
  }
}

// Read the same ordering as Table, including ties, computed fields, missing
// values and Move Selected to Top. SQL physical row IDs are not project keys.
let sequence = 1_000_000_000;
export async function enumerate(result, { tableOrder, epoch }, client, current) {
  const keys = result.sourceKeys;
  let ordered = keys;
  if (tableOrder && (tableOrder.sort != null || tableOrder.front)) {
    ordered = [];
    while (ordered.length < keys.length) {
      if (!current()) throw Error('Table closed.');
      const start = ordered.length;
      const request = ++sequence;
      const items = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(Error('Table order changed. Open Calculator again.')), 10000);
        const off = client.onPage(reply => {
          if (reply.request !== request) return;
          if (reply.epoch !== epoch || reply.start !== start ||
              reply.items?.length !== Math.min(100, keys.length-start)) {
            finish(Error('Unexpected table page.'));
          } else finish(null, reply.items);
        });
        function finish(error, value) {
          clearTimeout(timer);
          off();
          if (error) reject(error);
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
