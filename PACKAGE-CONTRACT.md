# Package contract

Which package does a thing belong in. Binding for every package in this repo.
Decidable on purpose: each rule is a question with one answer, not a judgement call.

## Friend-request wire contract

`RequestFriendComposer({ playerId })` uses the target account ID (`RoomUnit.webId`),
encoded as one positive signed int32 under the existing RequestFriend header (2219).
This deliberately replaces Habbo's username string payload. Turbo must parse a
`PlayerId` and pass it directly to `RequestFriendshipAsync(ctx.PlayerId, targetId, ct)`.
Do not infer payload type or fall back to username parsing; both endpoints must use
the same contract. The server remains responsible for authentication, target existence,
self requests, duplicates, limits and permission checks.

## Trading wire contract

Furniture trading codecs follow the supplied AS3 decompilation. Open uses a room
object ID; participants use account IDs; add/remove use signed inventory IDs
(negative wall IDs must remain negative). Bulk-add starts with an int32 count.
Open permissions and accept flags are int32, while item groupability and silver
fee direction are booleans. Trading item records have their own parser, separate
from furniture inventory records. `nitro-api` owns the shared item contract,
reason enums and nine-group / 1,500-item limits; packet payloads stay in
`nitro-packets`. Svelte owns countdowns, window phases and session orchestration.
The client adapter enables Turbo furniture trading by default; the boolean
`trading.protocol.enabled: false` disables it. Turbo validates permissions, offer
limits and custody, and transfers furniture in one durable transaction. The avatar
menu's Trade action uses the existing room-owned trading state and packet adapter.
## The layer graph

```
nitro-api        contracts only — interfaces, enums, small value types, pure utils
   ^        ^
   |        |
nitro-packets    wire <-> plain objects.  MAY import: nitro-api.  ONLY that.
   |
   |     nitro-renderer   pixels, geometry, scene, assets.  MAY import: nitro-api, pixi.
   |        ^
   |        |
nitro-svelte     UI + session orchestration.  MAY import: all three.
nitro-imager     headless avatar rendering.  MAY import: nitro-api, nitro-renderer.
```

Two arrows that must never exist, and both are currently clean — keep them that way:

- **nitro-renderer must never import nitro-packets.** The engine does not know the
  protocol. This is what lets emulator header ids change without touching a pixel of
  rendering code, and what lets the renderer be driven from a test fixture.
- **nitro-api must never import any sibling.** It is the bottom of the graph.

## Placement: three questions, in order

Ask them top to bottom. The first "yes" decides it.

1. **Would a headless bot with no renderer need this?**
   Yes and it is a contract (interface, enum, value type) -> `nitro-api`.
   Yes and it reads or writes bytes -> `nitro-packets`.
2. **Are its inputs handles, model values, camera scale, sprite offsets, textures or
   iso coordinates?**
   Yes -> `nitro-renderer`. No exceptions. This is the rule that keeps room geometry
   out of the client; see "Lifetime and ownership" in
   `CONTRIBUTION.md`.
3. **Does it exist only because a human is looking at a screen?**
   Yes -> `nitro-svelte`.

If a function needs both wire data and geometry, it is **two** functions: the app
parses and hands over, the renderer computes. The floor plan is the reference shape —
the app does not parse `modelData`, it calls `stage.parseFloorPlan(modelData, height)`.
The stacking height map follows the same shape.

## Enums

The question is never "what is it about", it is **who has to agree on the number**.

| The number is agreed between                                             | Goes in                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------- |
| client and server (wire values, state codes, category ids)               | `nitro-api`                                       |
| two packages inside this repo                                            | `nitro-api`                                       |
| only the wire codec and its own packets (header ids, packet-local codes) | `nitro-packets`                                   |
| only renderer internals, never crosses the package edge                  | `nitro-renderer`, **not exported** from its index |
| only the UI (window names, tab ids, sort orders)                         | `nitro-svelte`                                    |

`RoomObjectCategoryEnum`, `RoomObjectVariableEnum` and `FurnitureTypeEnum` are in
`nitro-api` because both the wire layer and the engine name the same numbers.
`PLANE_TYPE` stays renderer-internal because nothing outside the scene needs it.
`IncomingHeader` / `OutgoingHeader` stay in `nitro-packets` because only the codec
cares.

A new enum goes in the **lowest** package that needs it, never in two. Duplicating an
enum to avoid an import is the single worst thing you can do here: the copies drift,
and the drift is silent.

## Types

- **Interfaces describing data that crosses a package edge** -> `nitro-api`.
  `IFurnitureData`, `IRoomUserData`, `IVector3D`.
- **A type produced and consumed inside one package** -> that package, unexported if
  possible. `PlaneHit`, `SpriteHit`, `RoomPolicyContext`.
- **Packet payload shapes** (`XMessageType`, `XComposerType`) -> `nitro-packets`,
  next to their packet class. Never lifted into `nitro-api` "for reuse" — that couples
  the contract layer to one emulator's field order.
- **Pure value types and math** (`Vector3d`, `BinaryReader`, `ColorConverter`) ->
  `nitro-api/utils`. They must stay dependency-free.

## Dependencies

Every third-party version lives in exactly one place: the `catalog` in the root
`package.json`. A package that needs one declares it as `"catalog:"` — the
declaration stays where the dependency is used, the version does not.

- **Needed by two or more graph packages** -> the root catalog, referenced as
  `"catalog:"`. Two literal ranges for one name is how `eslint` came to sit at
  `^10.6.0` in three packages and `^10.9.1` in a fourth.
- **Needed by one package** -> that package, pinned literally. `pixi-filters`,
  `svelte`, `tsx`, `canvas`.
- **Repo-wide tooling with no per-package config** -> the root manifest alone.
  `prettier` and its plugins are configured once in `prettier.config.js` and run
  once from `bun run format`; no graph package declares them.
- A package declares what its own source or its own config files reference, and
  nothing else.
- No `peerDependencies`. Every package here is private and resolves through
  `exports: ./src/index.ts`, so nothing is ever published to peer against; a
  type-only dependency is a `devDependency`.

`nitro-react` is not a workspace member, so none of this reaches it.

## Enforcement

This document is executable. `scripts/contract.mjs` exits non-zero on a violation:

```bash
bun run contract
```

It checks eight things:

- `nitro-renderer` imports `nitro-packets` in no import form, static or dynamic.
- `nitro-api` imports no sibling.
- `nitro-api` names `pixi.js` only in a type-only import. `import type { X }`,
  `import { type X }` and a prettier-wrapped multi-line form all pass; a default,
  namespace, side-effect, `export *` or dynamic import of it does not.
- No package reaches past a sibling's package name into its files.
- No room geometry identifier appears in `nitro-svelte/src`, outside `__tests__`.
- `nitro-svelte` imports no `nitro-react`.
- Every sibling a package in the graph imports is declared in that package's manifest.
  All five workspace members are covered.
- No graph package pins a version the root catalog owns, and no name outside the
  catalog is pinned by two of them.

Each check first asserts that its search paths exist and hold files, so a check can
never pass by searching nothing.

`bun run verify` runs the contract script, then `lint`, then `typecheck`. `lint`
covers the three packages that carry an eslint config — `nitro-imager`,
`nitro-renderer`, `nitro-svelte`. `typecheck` covers all five.
Formatting is separate: `bun run format` and `bun run format:check`.

`verify` is not green yet: `contract` passes and `nitro-svelte` is clean on both
`lint` and `typecheck`, but `nitro-renderer` carries pre-existing lint errors and
`nitro-packets`, `nitro-renderer` and `nitro-imager` pre-existing type errors.
`lint` failing means `typecheck` never runs — a green `verify` is the goal, not a
description of today.

`nitro-svelte`'s lint clean is measured against `packages/nitro-svelte/eslint-suppressions.json`,
which holds a per-file count of pre-existing `@typescript-eslint/no-unnecessary-condition`
hits. Suppression is by count: one more hit in a listed file surfaces every hit in
it. The file is a debt ledger to shrink, never a place to park a new violation.

Layering is checked by the script; the per-file rules (who may call `listen()`,
who may send a composer, who may reach `GetNitroStage()`, runes-only) are
enforced by `packages/nitro-svelte/eslint.config.js` and documented — with the
rest of the client's internal contract — in `CONTRIBUTION.md`.

The geometry check is a heuristic on identifier names, so it catches a copy-paste
but not a hand-rolled projection under a new name.
