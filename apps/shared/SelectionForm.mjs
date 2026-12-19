// Controls retain empty strings. Only blank indicator boxes are nulls.
export function numberOrNull(text) {
  const value = text.trim();
  if (!value) return null;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
      !Number.isFinite(Number(value))) throw Error('Enter a finite number.');
  return Number(value);
}

export function rangeRequest(column, low, high) {
  const min = numberOrNull(low);
  const max = numberOrNull(high);
  if (!column || min == null || max == null) throw Error('Choose a variable and both endpoints.');
  if (min > max) throw Error('The lower bound must not exceed the upper bound.');
  return { op: 'selection', column, min, max };
}

export function saveRequest(kind, slots, label, yes, no) {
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
