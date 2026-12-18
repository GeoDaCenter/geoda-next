// Runs inside either the real Electron toolbar or the Chrome workspace.
// Resolve a setting only after the Rust result has reached the legend.
async function boxMapAction(action, arg) {
  const root = () => document.querySelector('.gda-legend[data-map-field]');
  const items = () => Array.from(root()?.querySelectorAll('[data-legend-item]') ?? []);
  const selected = () => items().map((el) => Number(el.dataset.selected));
  const total = () => selected().reduce((a, b) => a + b, 0);
  const wait = async (predicate) => {
    for (let i = 0; i < 240; i++) {
      if (predicate()) return;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    throw Error('Box Map timeout ' + action + ' ' + JSON.stringify(arg));
  };
  const set = async (id, value, key, expected) => {
    const select = document.querySelector('#theme-' + id);
    select.value = value;
    if (select.value !== String(value)) throw Error('Missing ' + id + ' ' + value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(() => root()?.dataset[key] === String(expected));
  };
  await wait(() => root() && items().length);
  switch (action) {
    case 'prepare': {
      const { mapField, method, k } = root().dataset;
      await set('field', 'Donatns', 'mapField', 'Donatns');
      return { mapField, method, k };
    }
    case 'open':
      return set('method', 'box', 'method', 'box15');
    case 'hinge':
      return set('hinge', 3, 'method', 'box30');
    case 'upper': {
      const upper = items().find((el) => el.textContent.includes('Upper outlier'));
      if (!upper || upper.disabled) throw Error('Upper outlier class unavailable');
      upper.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const b = upper.getBoundingClientRect();
      if (
        b.width < 100 ||
        b.height > 26 ||
        b.top < 0 ||
        b.bottom > innerHeight ||
        !upper.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
      ) {
        throw Error('Upper outlier control clipped or obscured: ' + JSON.stringify(b));
      }
      upper.click();
      return;
    }
    case 'clear':
      document.querySelector('#CLEAR').click();
      await wait(() => items().length === 6 && total() === 0);
      return;
    case 'read':
      await wait(() => items().length === 6 && total() === arg);
      if (root().dataset.mapField !== 'Donatns') throw Error('Map variable changed');
      return {
        breaks: JSON.parse(root().dataset.breaks),
        counts: items().map((el) => +el.dataset.count),
        colors: items().map((el) => el.dataset.color),
        selected: selected(),
      };
    case 'restore':
      await set('method', arg.method, 'method', arg.method);
      await set('k', arg.k, 'k', arg.k);
      await set('field', arg.mapField, 'mapField', arg.mapField);
      return;
    default:
      throw Error('Unexpected Box Map operation');
  }
}

async function exerciseMap(drive, verify, table) {
  const restore = await drive('prepare');
  const steps = [];
  const palette = ['#2166ac', '#67a9cf', '#d1e5f0', '#fddbc7', '#ef8a62', '#b2182b'];
  async function test(name, keys, action, hinge, selectedClass = 5) {
    await verify(name, keys, action);
    const snapshot = await drive('read', keys.length);
    const expected = {
      breaks: [3446 - hinge * 5796, 3446, 4964, 9242, 9242 + hinge * 5796],
      counts: hinge === 1.5 ? [0, 21, 21, 22, 19, 2] : [0, 21, 21, 22, 20, 1],
      colors: palette,
      selected: palette.map((_, i) => (i === selectedClass ? keys.length : 0)),
    };
    for (const [key, value] of Object.entries(expected)) {
      if (JSON.stringify(snapshot[key]) !== JSON.stringify(value))
        throw Error(name + ' ' + key + ' ' + JSON.stringify(snapshot[key]));
    }
    steps.push({ name, ...snapshot });
  }
  await test('map 1.5 colors', [], () => drive('open'), 1.5);
  await test('map 1.5 upper', ['14', '29'], () => drive('upper'), 1.5);
  await test('map table 79', ['79'], table, 1.5, 4);
  await drive('clear');
  await test('map 3 colors', [], () => drive('hinge'), 3);
  await test('map 3 upper', ['14'], () => drive('upper'), 3);
  await test('map clear', [], () => drive('clear'), 3);
  await drive('restore', restore);
  return { field: 'Donatns', steps };
}
module.exports = { boxMapAction, exerciseMap };
