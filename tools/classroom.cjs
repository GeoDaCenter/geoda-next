// Produce a self-contained, offline chapter index for either client.
// Only the freshly verified export includes measured answers.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

function build(report) {
  const cases = JSON.parse(fs.readFileSync('tests/lessons/catalog.json'));
  const lessons = report?.cases ?? cases;
  assert.equal(cases.length, 33);
  if (report) {
    assert.equal(report.passed, true);
    assert.equal(lessons.length, cases.length);
  }
  for (const [i, c] of cases.entries()) {
    const volume = i < 21 ? 1 : 2,
      chapter = i < 21 ? i + 1 : i - 20;
    assert.equal(c.volume, volume);
    assert.equal(c.chapter, chapter);
    assert.equal(c.id, volume + '.' + String(chapter).padStart(2, '0'));
    assert(c.source.startsWith('https://lanselin.github.io/introbook_vol' + volume + '/'));
    assert(c.steps.length > 0 && ['ui', 'core', 'lab'].includes(c.scope));
    assert(Object.keys(c.expected).length > 0 && c.title && c.goal && c.data);
    if (report) {
      for (const key of Object.keys(c)) assert.deepEqual(lessons[i][key], c[key], c.id + ' ' + key);
      assert.deepEqual(Object.keys(lessons[i].observed).sort(), Object.keys(c.expected).sort());
    }
  }
  const page = fs.readFileSync('apps/shared/classroom.html', 'utf8').replaceAll('\r\n', '\n');
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = crypto.createHash('sha256').update(script).digest('base64');
  return page
    .replace('SCRIPT_HASH', hash)
    .replace('COURSE_DATA', () => JSON.stringify(lessons).replaceAll('<', '\\u003c'));
}

if (require.main === module) {
  const [file, data] = process.argv.slice(2);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, build(data ? JSON.parse(fs.readFileSync(data)) : null));
}
module.exports = build;
