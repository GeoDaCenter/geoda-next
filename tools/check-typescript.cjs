// Keep new renderer and browser-test sources in the compiler's input set.
// CommonJS and explicit ESM helpers still run directly under Node.
const ts = require('typescript');
const path = require('node:path');
function checkTypeScript(root) {
  const config = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: diagnostic => {
      throw Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  });
  if (config.errors.length) throw Error(ts.flattenDiagnosticMessageText(config.errors[0].messageText, '\n'));
  const {fileNames, options} = config;
  const disabled = ts.optionDeclarations
    .filter(option => option.strictFlag && options[option.name] === false)
    .map(option => option.name);
  if (!options.strict || options.noCheck || disabled.length) {
    throw Error('All migrated sources require strict checking. Disabled options: ' +
      [!options.strict && 'strict', options.noCheck && 'type checking', ...disabled].filter(Boolean).join(', '));
  }
  const checked = new Set(fileNames.map(name => path.resolve(name)));
  const files = ['apps', 'tools', 'tests'].flatMap(dir =>
    ts.sys.readDirectory(path.join(root, dir), ['.js', '.jsx', '.ts', '.tsx', '.mts', '.cts'])
  );
  const missed = files.filter(file => /\.jsx?$/.test(file) || !checked.has(path.resolve(file)));
  if (missed.length) throw Error('Expected TypeScript sources included in tsconfig.json\n' +
    missed.map(file => path.relative(root, file)).join('\n'));
  const unchecked = files.filter(file => /^\s*\/\/\/?\s*@ts-nocheck\b/m.test(ts.sys.readFile(file)));
  if (unchecked.length) throw Error('File-level type checking disabled: ' + unchecked.join(', '));
  // Track the existing legacy record separately so every new occurrence
  // fails, including another annotation in the shared declaration file.
  const explicit = [];
  let legacyIndex;

  for (const file of fileNames) {
    if (!/\.[cm]?tsx?$/.test(file)) continue;
    const source = ts.createSourceFile(file, ts.sys.readFile(file), ts.ScriptTarget.Latest, true);
    function visit(node) {
      if (node.kind === ts.SyntaxKind.AnyKeyword) {
        const {line, character} = source.getLineAndCharacterOfPosition(node.getStart(source));
        const location = path.relative(root, file) + ':' + (line + 1) + ':' + (character + 1);
        const index = node.parent;
        if (!legacyIndex && file === path.join(root, 'apps/shared/types.ts') &&
            ts.isIndexSignatureDeclaration(index) && index.type === node &&
            ts.isInterfaceDeclaration(index.parent) && index.parent.name.text === 'LegacyRecord') {
          legacyIndex = location;
        } else {
          explicit.push(location);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  if (legacyIndex) console.warn('Remaining explicit any on the dynamic LegacyRecord index at ' + legacyIndex);
  if (explicit.length) throw Error('Explicit any types at\n' + explicit.join('\n'));
  return files.length;
}

module.exports = {checkTypeScript};
if (require.main === module) {
  const count = checkTypeScript(path.resolve(__dirname, '..'));
  console.log('PASS strict TypeScript coverage for', count, 'files');
}
