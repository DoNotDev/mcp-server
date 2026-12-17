# @donotdev/mcp-server

## 0.5.0

- No change; version aligned with the framework.

## 0.2.0 – 0.4.2

Shipped across 0.2.0 to 0.4.2; not split by release at the time.

### Patch Changes

- `Args.platform` (`.dndev/args.json`) lists every platform the file can hold: `'firebase' | 'supabase' | 'vercel' | 'none'` (`dndev init` now writes the chosen backend).

- `lookup_symbol` and `list_features` cover every published package a consumer imports: `@donotdev/ai`, `canvas`, `restcrud`, `graphql`, `testing` and `demo` were missing from `LOCAL_PACKAGES` (`createChatEngine` and every `@donotdev/ai` export were "Not found", which blocked consumer edits through the lookup guard). `local-packages.test.ts` keeps the list equal to the tooling's `PUBLISHED_PACKAGES` minus the CLI and the scaffolder.

- `lookup_symbol` scans the `.d.ts` of a package that has no prebuilt index (in `dist/` or `lib/`) even when other packages have one: the scan was all or nothing, so `@donotdev/functions` (published without an index, built to `lib/`) was never searched and `callJev` / `createChatRouteFunction` were "Not found".

- `lookup_symbol` finds `@donotdev/core` symbols again (`useTranslation`, `defineEntity`, …): the published core is flattened to the package root, where the index was never looked for.

- `lookup_symbol` returns `XOwnProps` next to `XProps` (and for an `XProps` lookup): polymorphic components declare `XProps = XOwnProps & Omit<native props>`, so the real props were missing from the answer.
