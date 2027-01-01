# @donotdev/mcp-server

## 0.5.3

### Patch Changes

- `update_progress` ticks the first matching item still open, succeeds when the item is already in that state, and writes notes containing `$` as typed.
- `complete_phase` no longer blocks valid code: `columns` on `DataTable` was refused although it is required, any multi-line import counted as an import order violation, vendors named `react-*` counted as React, a prop was attributed to the first tag of its line, and types or constants imported from the framework needed a `lookup_symbol`.
- `start_phase` and `complete_phase` recommend components that exist: `Box`, `TextInput`, `Image`, `List.Item`, `Navigation`, `Header` and `Footer` never did, `Text` takes `level="h1"` (not `level={1}`), `DataTable` comes from `@donotdev/components`, `Link` and `Form` from `@donotdev/ui`. The native tag and refused prop lists of both tools have one source, tested against the framework's symbols.
- `complete_phase` shows the issues it found when the strictness is `warnings` or `permissive`, and the phase's done criteria: it answered "Validation: PASSED" and dropped them.
- `get_guideline("topic:section")` returns the whole section: the text stopped at its first `###`.
- A recorded lesson whose text contains brackets (`items[0]`) is no longer hidden from `start_phase` as if it were tagged, and a lesson made of short words is no longer reported as a duplicate of every other.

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
