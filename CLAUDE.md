# nitro-next

A Habbo-style client, rebuilt as a bun workspace. The active work is porting
`packages/nitro-react` (read-only reference, not a workspace member) to
`packages/nitro-svelte` on top of a cleanly layered engine.

## The three contracts — read before writing code

1. **`PACKAGE-CONTRACT.md`** — which package a thing belongs in. Binding for every
   package; executable via `bun run contract`.
2. **`packages/nitro-svelte/CLAUDE.md`** — everything inside the client: layers, file
   roles, naming, lifetimes, the leak & race rules, and the enforcement map. Binding
   for any change under `packages/nitro-svelte`.
3. **`packages/nitro-renderer/CLAUDE.md`** — resource lifetime inside the engine:
   texture/lease ownership, the asset-collection eviction model, frame/reclaim
   machinery, the leak rules, and their enforcement map. Binding for any change
   under `packages/nitro-renderer`.

These three files plus per-package docs are the documentation surface. Do not add new
markdown files; extend the right contract instead, and keep prose in sync with the
eslint rules that enforce it (same commit).

## Packages

| package          | role                                                       | may import                |
| ---------------- | ---------------------------------------------------------- | ------------------------- |
| `nitro-api`      | contracts only: interfaces, enums, value types, pure utils | nothing (pixi type-only)  |
| `nitro-packets`  | wire ↔ plain objects                                       | nitro-api                 |
| `nitro-renderer` | pixels, geometry, scene, assets                            | nitro-api, pixi           |
| `nitro-svelte`   | UI + session orchestration                                 | all three                 |
| `nitro-imager`   | headless avatar rendering                                  | nitro-api, nitro-renderer |
| `nitro-react`    | reference implementation, not a workspace member           | — (never imported)        |

## Commands

```bash
bun install
bun run verify      # contract → lint → typecheck; the definition of green
bun run contract    # package-layer checks alone
bun run --filter '@nitrodevco/nitro-svelte' dev     # client on :3001
bun run --filter '@nitrodevco/nitro-svelte' test    # vitest
```

`verify` is not fully green yet: `contract` passes, every package typechecks clean
(per-package `bun run typecheck` and root `tsc -b` are green — the `#api/*`-style
aliases are package.json `imports` fields, resolved by Node semantics, never
tsconfig `paths`), but `nitro-renderer` still carries pre-existing lint debt. Never
add to that debt; shrinking it is always in scope.

## TypeScript tooling

`tsc` runs TypeScript 7 through the `@typescript/native` npm alias. Packages
that invoke `tsc` declare that dependency from the root catalog. The `typescript`
catalog entry aliases `@typescript/typescript6` for Svelte checking and ESLint,
which still require the JavaScript compiler API. Keep both aliases: TypeScript 7
does not expose that API. `bunx --no-install tsc --version` checks the native
compiler version; `bun run typecheck` checks every package, including Svelte.

## How to work

- **Improvements over patches.** A wrong shape gets changed, with every caller
  migrated in the same change — no v2 copies, no compat shims, no `TODO`/`HACK`
  comments (lint rejects them). Architecture-level fixes are preferred over local
  workarounds even when they cost more.
- **Reuse before writing.** Search the owning layer first; duplicated enums, types
  and helpers drift silently and are the repo's worst failure mode.
- **Capabilities go to the lowest package that needs them** (PACKAGE-CONTRACT.md,
  "Placement"). If the client needs a number the renderer cannot answer, add the
  renderer method — do not compute it in the client.
- Formatting is prettier's (`bun run format`); 4-space, single quotes, width 88.
  Bun is the package manager — no npm/yarn lockfiles.
