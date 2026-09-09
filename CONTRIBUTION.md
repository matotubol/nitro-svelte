# Agent contribution contract

This is the single source of architectural and coding rules for every package.
It defines the intended ownership, including folders that do not exist yet.
Existing placement is not precedent. Create only what the task needs; move affected
callers with their owner and preserve behavior unless explicitly asked to change it.

## Architecture

Dependencies flow toward contracts.

| Package          | Owns                                                                                                            | Workspace dependencies        |
| ---------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `nitro-api`      | Platform-independent game contracts, domain enums, value types and small pure operations shared across packages | None                          |
| `nitro-packets`  | Protocol framing, codecs, headers, packet registration, incoming parsers and outgoing composers                 | `nitro-api`                   |
| `nitro-renderer` | Geometry, picking, scene objects, avatars, assets, GPU resources and the public rendering API                   | `nitro-api`                   |
| `nitro-svelte`   | Player workflows, session state, transport, browser integration and UI                                          | All three above               |
| `nitro-imager`   | HTTP image endpoints, request validation and headless host setup using the existing renderer                    | `nitro-api`, `nitro-renderer` |

`nitro-api` is not a dumping ground for interfaces or utilities. No browser/Node
globals, Svelte, Pixi types, logging services, configuration access or codec
implementations belong there. A renderer-specific contract stays in the renderer
even when the client consumes it. Pass configuration and platform services into
their consumers; do not hide dependencies behind global lookups.

Inside each package's `src/`:

| Home                                                     | Responsibility                                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `nitro-api/<domain>/`                                    | Shared domain vocabulary: e.g. `inventory/`, `catalog/`, `room/`, `user/`, `avatar/`; keep related types, constants and pure rules together |
| `nitro-api/utils/`                                       | Generic, platform-independent value operations shared across packages                                                                       |
| `nitro-packets/codec/`                                   | Binary framing, readers/writers, wire wrappers, header tables and registries; reusable record codecs live with their domain                 |
| `nitro-packets/incoming/<domain>/`, `outgoing/<domain>/` | One canonical parser/composer per wire message, with its payload type                                                                       |
| `nitro-renderer/stage/`                                  | Engine composition and lifetime; `coords/`, `interaction/`, `scene/`, `gpu/` and `services/` own their respective capabilities              |
| `nitro-renderer/room/`, `avatar/`, `assets/`             | Object behavior/visualization, avatar composition, and asset loading/ownership respectively                                                 |
| `nitro-imager/routes/`, `loaders/`                       | HTTP adapters and host/asset initialization; no second rendering pipeline                                                                   |

The renderer accepts domain values through narrow stage operations, never packets.
Wire decoding stops in `nitro-packets`; geometry interpretation belongs to the
renderer. Socket connection/reconnect belongs to Svelte runtime. These remain
separate even when one operation uses all three.

## A feature's shape

Under `nitro-svelte/src/`:

| Home                 | Owns                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`               | Boot/session composition, screen hosts and toolbar; no game rules                                                                                        |
| `features/<domain>/` | One game domain's state, actions, policies and UI; account/wallet state belongs to `user/` even without a window                                         |
| `runtime/`           | Technical adapters: `net/`, `session/`, `boot/`, `config/`, `assets/`, `localization/`, `stage/`, `windows/`, `diagnostics/`; no feature or view imports |
| `ui/<role>/`         | Reusable controls, surfaces, windows, avatar and room presentation primitives                                                                            |
| `theme/`             | Tokens, skins, fonts and CSS; no behavior                                                                                                                |
| `lib/`               | Game-independent algorithms and resource utilities; no app, runtime or feature dependencies                                                              |

Start with `ExampleView.svelte`, `example.state.svelte.ts` and pure `.ts` helpers.
Add `components/`, `layouts/`, `model/` or named subdomains only for real concerns.
Keep tests/fixtures near their subject in `__tests__/`. Nest by ownership, not
inherited AS3 namespaces or generic `managers/services/helpers` chains.

Importing a module must not start I/O, timers or subscriptions. Use separate entry
points where needed:

- `index.ts`: public views for lazy loading.
- `api.ts`: narrow headless queries, actions and types; no mutable store exposure.
- `handlers/register.svelte.ts`: explicit subscription groups by lifetime, composed
  from `*.handler.svelte.ts` modules in the domain's `handlers/` directory.

App composes features; features never import app. Cross-feature calls use `api.ts`,
not private state, components or handlers. Shared UI takes props and callbacks;
game-aware wrappers stay with their feature. Renderer-backed primitives use
`runtime/stage/` adapters. A second consumer is a reason to expose the existing
owner's capability, not copy its state or move it into runtime.

## Reuse, contracts and packets

Before adding a symbol, search with `rg` across API, packets, renderer and client.
Search concepts, aliases, numeric values/headers, registrations, exports and tests.
A missing export does not mean an implementation is missing.

- Shared game meanings belong in `nitro-api/<domain>/`: furniture categories,
  badge rarity, trade reasons and domain limits. Wire-only headers/codes belong
  in packets; renderer internals and UI tabs/phases stay local.
- Use one canonical enum or `as const` value set. Assign wire numbers explicitly;
  never depend on declaration order. Use literal unions for local states and
  discriminated unions when each phase has different data.
- Packet payload types stay next to their codec. Shared domain records belong in
  API; UI drafts and display models stay in their feature. Map at the boundary
  when meanings differ; do not create identical DTO/model/view-model copies.
- Reuse parsers only for identical wire layouts. Confirm header, field order,
  widths, signedness, counts and optional fields against server/source fixtures.
  Account IDs, room object IDs and signed inventory IDs are different identities.
  No guessed headers, success responses, protocol fallbacks or silent coercion.
- Keep registration and exports in sync with codecs; detect duplicate headers
  and verify encode/decode with real-shaped fixtures, including malformed input.

Import siblings through their declared package entry points. Export only actual
public capabilities; no blanket export of renderer internals. Within an owner use
direct relative imports, never its own barrel; across client owners use `#base/`.
Avoid cycles, deep sibling imports and compatibility re-export trees. Extract
shared code only when meaning and lifetime match, not merely similar syntax.

## How Svelte and packets fit together

```text
view -> action -> composer -> transport -> server
server -> codec -> handler -> action/state or stage update -> view
```

Views call intent-named actions. State owns invariants, requests and transitions;
split large classes by concern. Handlers adapt decoded data without independent
game stores or direct sends. State and pure models never import views. `RoomPolicy`
translates engine interaction into actions without computing geometry.

Use Svelte 5 runes, typed `$props`, keyed lists and `$derived`. `$effect` owns
external synchronization and cleanup, never copied state or implicit commands.
`.svelte.ts` marks rune/lifecycle ownership; helpers stay `.ts`. Use `$state.raw`
for engine handles and bulk-replaced data.

The server owns balances, inventory, permissions and transaction outcomes.
Keep one client projection per owner and keep drafts/pending state distinct.
Handle rejection, timeout, duplicate and late responses. Sending is not success;
closing a window does not cancel a server transaction.

## Lifetime and ownership

Every resource has an owner and release path: app, connection, room visit or view.
Use existing `Scope`, `TimerBag` and effect cleanup. Reconnect resets connection
state; entering a new visit resets room state even for the same room ID. After
async work, check the request identity and connection/visit generation before
applying results. Cancel obsolete work when possible.

Register handlers during component initialization through the domain entry point,
once per intended lifetime. Session handlers remain active while windows are
closed; view handlers end on unmount. Install session groups before authentication
releases buffered packets; preserve identity and room-lifecycle ordering.

Renderer ownership is explicit:

- Use stage operations, `onRoomEvent`/`onStageEvent`, `AvatarImage` and
  `ProductRoomPreview`; reuse the renderer's frame driver, caches and readback.
  Per-frame geometry/pixel work never updates Svelte state.
- Leases release on failure and disposal; borrowed textures are never destroyed.
  Use GPU lease/reclaim APIs, `TextureUtils` for owned loose textures/bitmaps,
  and `TextureReadback` for extraction. Atlas slots end through their leases;
  `dispose()` releases subscriptions as well as graphics resources.
- Frame targets and sampled scratch targets are distinct: never sample the
  render target's own source. Keep atlas `roundPixels: false`; replace displayed
  avatar frames only when the replacement is ready.
- Bound caches and concurrent loads. Eviction releases all owned resources,
  revokes URLs and permits reload. Reclaim must work without visible frames.
- Device restart invalidates handles and caches. Preserve the existing ordered
  teardown, texture-source/bind-group cleanup and Pixi patch; changes require the
  relevant GPU tests. Never suppress validation errors or strip repair listeners.

## Code style and checks

Prettier owns formatting: four spaces, single quotes, semicolons, trailing commas,
88 columns and LF. Use named exports, `import type`, `const`, honest nullability
and `unknown` with narrowing at external boundaries. No new `any`, unchecked
casts, lint suppressions or weakened compiler settings. Strict TypeScript is the
target for every package; existing relaxed settings are debt, not permission.

Use PascalCase for components/classes/types and camelCase for modules/functions/
folders. Migrate callers together when renaming. Prefer functions and objects;
classes justify state/resource ownership. Avoid global singletons for objects
with multiple lifetimes, speculative frameworks and pass-through wrappers.

Use Bun and the existing lockfile. Shared dependency versions use the root catalog;
declare dependencies where used. Edit layout generators in `scripts/layouts/`,
then regenerate; generated source is not hand-edited. Put review harnesses in
`scripts/reviews/`, static assets in `public/`, and runtime code in `src/`.

Run formatting on changed files, affected package lint/typecheck and relevant
behavior tests. Run `bun run contract` for boundary changes and `bun run verify`
for workspace refactors; verify includes contract, lint and typecheck, not tests
or builds. Run affected builds and exercise changed UI, including failure/reopen
behavior. Test transitions, packet fixtures and resource release. Report checks
actually run and distinguish regressions from existing failures.

Keep this document concise. Agent entry files only point here. Protocol quirks and
lifetime reasons belong beside their implementation and regression tests; task
history, migration plans and verification logs belong in the task/PR. Existing
reference notes and licenses are not additional agent policy. Do not add parallel
rulebooks or per-feature Markdown reports. Change enforcement with the owning
refactor; do not bypass it to satisfy a folder rule.
