# TypeScript in GeoDa Next

[Documentation](README.en.md) · [Architecture](architecture.en.md) · [Selection protocol](interfaces.en.md)

Use `.tsx` for React views and `.ts` for browser modules, workers, sample
previews and browser integration tests. The [coverage check](../../tools/check-typescript.cjs)
rejects new `.js` or `.jsx` sources in `apps/`, `tools/` and `tests/`, files
omitted from the compiler input, disabled file checks and weakened strict settings.

## Check a change

Run `npm run typecheck` from the repository root after `npm ci`.
The npm pretest hook also runs it before `npm test`. The command checks the
sample index, verifies source coverage and runs three TypeScript configurations.

| Configuration | Scope |
|---|---|
| [tsconfig.json](../../tsconfig.json) | Strict checking for all migrated sources |
| [tsconfig.strict.json](../../tsconfig.strict.json) | Selected modules with checked indexed access and exact optional properties |
| [tsconfig.workers.json](../../tsconfig.workers.json) | Worker sources with the additional strict options |

Use [InferenceSettings](../../apps/shared/InferenceSettings.tsx) as an example
of a view shared by both hosts. Keep labels in the shared dictionaries and
pass the translator into the component. Verify the interaction and layout
in both languages on desktop and web.

esbuild produces the browser bundles. Runtime helpers and Node or Electron
entry points may use `.cjs` or `.mjs`. TypeScript can infer imported interfaces
without checking every JavaScript implementation. Validate project files,
tool arguments and IPC at runtime. Keep statistical decisions in the
[Rust core](../../crates/core/README.md).
