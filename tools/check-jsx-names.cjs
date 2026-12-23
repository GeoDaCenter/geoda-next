// Until each JSX module migrates to strict TSX, catch out-of-scope values
// even in components that only mount in a separate window.
const ts = require('typescript');
const fs = require('node:fs');
const files = ['desktop', 'web', 'shared'].flatMap(dir =>
  fs.readdirSync('apps/' + dir)
    .filter(name => name.endsWith('.jsx'))
    .map(name => 'apps/' + dir + '/' + name)
);
const program = ts.createProgram(files, {
  allowJs: true, checkJs: true, noEmit: true, noResolve: true, skipLibCheck: true,
  target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, types: [],
});
const unresolved = new Set([2304, 2552, 18004]);
const errors = program.getSemanticDiagnostics().filter(d => unresolved.has(d.code));
if (errors.length) {
  console.error(ts.formatDiagnostics(errors, {
    getCanonicalFileName: name => name,
    getCurrentDirectory: process.cwd,
    getNewLine: () => '\n',
  }));
  process.exitCode = 1;
} else {
  console.log('PASS JSX names in', files.length, 'modules');
}
