import ts from 'typescript';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

function checkedConfig(root: string, name: string) {
  const config = ts.getParsedCommandLineOfConfigFile(path.join(root, name), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: diagnostic => {
      throw Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  });
  if (!config) throw Error('Missing ' + name);
  for (const error of config.errors) throw Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  const {options} = config;
  // Follow the compiler's strict family, including flags introduced in future versions.
  const compiler = ts as typeof ts & {optionDeclarations: {name: string; strictFlag?: boolean}[]};
  const disabled = compiler.optionDeclarations
    .filter(option => option.strictFlag && options[option.name] === false)
    .map(option => option.name);
  if (!options.strict || options.noCheck || disabled.length) {
    throw Error('All migrated sources require strict checking. Disabled options: ' +
      [!options.strict && 'strict', options.noCheck && 'type checking', ...disabled].filter(Boolean).join(', '));
  }
  if (name !== 'tsconfig.integration.json' && options.allowJs) {
    throw Error(name + ' requires TypeScript-only inputs.');
  }
  if (!['tsconfig.json','tsconfig.integration.json'].includes(name) && (!options.noUncheckedIndexedAccess || !options.exactOptionalPropertyTypes)) {
    throw Error(name + ' requires checked indexes, exact optional properties and TypeScript-only inputs.');
  }
  return config;
}

// Strict mode allows a return type inferred from JSON.parse or an untyped
// dependency to be any. Check public signatures with the owning compiler.
function checkExports(root: string, configs: ts.ParsedCommandLine[]) {
  const seen = new Set<string>();
  const leaks: string[] = [];
  const app = path.join(root, 'apps') + path.sep;
  for (const {fileNames, options} of configs) {
    const inputs = fileNames.filter(file=>file.startsWith(app) && !file.endsWith('.d.ts') && !seen.has(file));
    if (!inputs.length || options.allowJs) continue;
    const program = ts.createProgram(fileNames, options);
    const checker = program.getTypeChecker();
    const unchecked = (type: ts.Type) => !!(type.flags & ts.TypeFlags.Any);
    for (const file of inputs) {
      const source = program.getSourceFile(file);
      if (!source) throw Error('Missing application module ' + file);
      seen.add(file);
      const module = checker.getSymbolAtLocation(source);
      if (!module) continue;
      for (const item of checker.getExportsOfModule(module)) {
        const location = path.relative(root,file) + ' ' + item.name;
        const type = checker.getTypeOfSymbolAtLocation(item,source);
        if (item.flags & ts.SymbolFlags.Value && unchecked(type)) leaks.push(location);
        for (const signature of type.getCallSignatures()) {
          for (const parameter of signature.parameters) {
            if (unchecked(checker.getTypeOfSymbolAtLocation(parameter,source)))
              leaks.push(location + ' parameter ' + parameter.name);
          }
          const result = signature.getReturnType();
          if (unchecked(checker.getAwaitedType(result) ?? result)) leaks.push(location + ' return');
        }
      }
    }
  }
  if (leaks.length) throw Error('Inferred any in application exports\n' + leaks.join('\n'));
}

export function checkTypeScript(root: string) {
  const configs = [checkedConfig(root, 'tsconfig.json')];
  for (const name of ['tsconfig.integration.json', 'tsconfig.strict.json', 'tsconfig.workers.json', 'tsconfig.sql.json', 'tsconfig.node.json', 'tsconfig.electron.json']) {
    if (ts.sys.fileExists(path.join(root, name))) {
      configs.push(checkedConfig(root, name));
    }
  }
  const checked = new Set(configs.flatMap(config=>config.fileNames.map(file=>path.resolve(file))));
  const files = ['apps', 'tools', 'tests', 'bindings'].flatMap(dir =>
    ts.sys.readDirectory(path.join(root, dir), ['.js', '.jsx', '.ts', '.tsx', '.mts', '.cts'])
  );
  const missed = files.filter(file => /\.jsx?$/.test(file) || !checked.has(path.resolve(file)));
  if (missed.length) throw Error('Expected TypeScript sources included in tsconfig files\n' +
    missed.map(file => path.relative(root, file)).join('\n'));
  for (const dir of ['apps', 'tools', 'bindings']) {
    for (const file of ts.sys.readDirectory(path.join(root, dir), ['.cjs', '.mjs'])) {
      const relative = path.relative(root, file).split(path.sep).join('/');
      throw Error('Use strict TypeScript for application and tool sources: ' + relative);
    }
  }
  const explicit: string[] = [];
  for (const file of checked) {
    if (!/\.[cm]?tsx?$/.test(file)) continue;
    const contents = ts.sys.readFile(file);
    if (contents === undefined) throw Error('Missing ' + file);
    if (/^\s*\/\/\/?\s*@ts-nocheck\b/m.test(contents)) throw Error('File-level type checking disabled: ' + file);
    const source = ts.createSourceFile(file, contents, ts.ScriptTarget.Latest, true);
    function visit(node: ts.Node) {
      if (node.kind === ts.SyntaxKind.AnyKeyword) {
        const {line, character} = source.getLineAndCharacterOfPosition(node.getStart(source));
        explicit.push(path.relative(root, file) + ':' + (line + 1) + ':' + (character + 1));
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  if (explicit.length) throw Error('Explicit any types at\n' + explicit.join('\n'));
  checkExports(root,configs);
  return files.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const count = checkTypeScript(path.resolve(import.meta.dirname, '..'));
  console.log('PASS strict TypeScript coverage for', count, 'files');
}
