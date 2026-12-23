# TypeScript in GeoDa Next

Use `.tsx` for new React views and `.ts` for new modules bundled with them.
Migrate existing JSX in small steps when changing a feature. For an example
shared by the desktop and web bundles see [InferenceSettings](../../apps/shared/InferenceSettings.tsx).
Keep translations in the shared dictionaries and pass the translator to typed
views when the caller is still JavaScript.

Run `npm run typecheck` for the strict check of TypeScript under `apps/`.
It runs before `npm test`. The check does not validate callers in legacy
JavaScript. Verify changed interactions in both hosts. esbuild makes the
bundles and does not check types.

Node/Electron entry points and files copied directly by packaging still need
runtime-compatible extensions. Keep runtime validation for project files,
tool arguments and IPC. TypeScript describes the data used by the view.
Spatial algorithms and statistical decisions belong in the shared Rust core.
