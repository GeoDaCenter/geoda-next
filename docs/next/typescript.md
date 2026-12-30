# TypeScript in GeoDa Next

[Documentation](README.en.md) · [Architecture](architecture.en.md) · [Selection protocol](interfaces.en.md)

Use `.tsx` for React views and `.ts` for shared logic, browser code and workers.
Use `.mts` for Node 24 modules and tests that run directly, with explicit
extensions on local imports and `import type` for type-only bindings.
Use `.cts` only when a Node entry point requires CommonJS.

## Check a change

Run `npm run lint` and `npm run typecheck` after `npm ci`. The pretest hook
also runs the type checks. The [coverage check](../../tools/check-typescript.mts)
rejects uncovered TypeScript files, disabled checking, weakened strict settings
and explicit `any`. It also checks for inferred `any` in exported application values, function parameters and return types, including awaited results. It checks application, tooling, bindings and test sources.
Use TypeScript throughout `apps/`, `tools/` and `bindings/`. The check rejects
`.cjs` and `.mjs` sources in those directories. Keep generated bundles under
`dist/`. Convert individual JavaScript tests as you change them.

| Configuration | Scope |
|---|---|
| [tsconfig.json](../../tsconfig.json) | Renderer and shared modules with TypeScript-only inputs |
| [tsconfig.integration.json](../../tsconfig.integration.json) | Browser integration tests, including imports from legacy test drivers |
| [tsconfig.strict.json](../../tsconfig.strict.json) | Self-contained modules and views with checked indexes and exact optional properties |
| [tsconfig.workers.json](../../tsconfig.workers.json) | Dedicated and service workers with worker globals |
| [tsconfig.sql.json](../../tsconfig.sql.json) | SQL adapters with third-party declarations |
| [tsconfig.node.json](../../tsconfig.node.json) | Directly executed Node tools, bindings and tests |
| [tsconfig.electron.json](../../tsconfig.electron.json) | Desktop host modules with Electron and Node types |

Only the integration configuration accepts JavaScript dependencies. The last five configurations also check indexes and exact optional properties. Add shared
modules to the strict list once their dependencies are typed. Run the relevant
integration tests after changing a module, including its Node consumers.
Validate project files, tool arguments and IPC messages at runtime. Keep
statistical decisions in the [Rust core](../../crates/core/README.md).

The SQL configuration uses `skipLibCheck` for incompatible generic constraints
in the declarations shipped with saxes 6. Its application code still uses
strict checking, checked indexes and exact optional properties.

## Desktop and web

Run `npm run build:desktop` to compile the Electron main process and four
isolated preloads. `npm run build:ui` also builds the renderer bundles.
The main process uses the compiled `dist/desktop/main.cjs` entry and loads
TypeScript host modules using Electron’s embedded Node runtime. The preload sources use the renderer declarations in
[environment.d.ts](../../apps/environment.d.ts). esbuild writes standalone
CommonJS files under `dist/desktop/`. The sandbox loads only Electron at
runtime. Run `node --test tests/integration/preloads.test.mts` to check the
bridges and table command validation. Run `npm run build:web` for WebAssembly
and the offline browser assets.

Use [InferenceSettings](../../apps/shared/InferenceSettings.tsx) as an example
of a view shared by both hosts. Keep labels in the shared dictionaries and
pass the translator into the component. Verify the interaction and layout
in both languages on desktop and web.
