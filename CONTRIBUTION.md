# Contributing to Nitro

This guide is the starting point for changes to `packages/nitro-svelte`.
`PACKAGE-CONTRACT.md` defines package boundaries. This guide owns client architecture,
code style and lifecycle rules; ESLint and the contract checks enforce them.

## Architecture: domain ownership first

Each game domain has one home under `src/features/`: Catalog, Room, User, Friends,
Clothing, Navigator, Inventory, Avatar Editor and Wired. A domain owns its state,
actions, models, policies, views and exactly one `handlers/` folder. Sharing data
or keeping a subscription alive while a window is closed does not change its owner.
A domain can be headless: User owns the account and wallet without needing a window.

| Home                     | Owns                                                                                                                                      | Must not own                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `src/features/<domain>/` | Game behavior, state, packet handlers and domain UI                                                                                       | Another domain's private implementation               |
| `src/app/`               | Startup composition, screen hosts, toolbar and session registration                                                                       | Domain packet handling or game rules                  |
| `src/runtime/`           | Transport, connection scopes, configuration, asset loading, localization, renderer adapters, window bookkeeping and technical diagnostics | Game domains, packet handlers or feature/view imports |
| `src/ui/<role>/`         | Reusable controls and rendering primitives                                                                                                | Feature workflows or packet subscriptions             |
| `src/theme/`             | Skins, tokens, fonts and CSS                                                                                                              | Game state                                            |
| `src/lib/`               | Generic algorithms and resource-management utilities                                                                                      | Application/domain dependencies                       |

`core` has been removed. Runtime is a technical-services layer, not a second place
for shared game state. Room policies and room state both belong to `features/room`;
Catalog navigation belongs to `features/catalog`. New game behavior goes to its
owning domain even when multiple screens need it.

App composes domains. Domains use runtime and lib, and their views use UI/theme.
Runtime cannot import domains, app or presentation. Basic UI controls and theme
cannot read game state. Game-aware shared UI may use a domain's headless `api.ts`;
it must not import private state files, views or handler registrations. Cross-domain
calls also use that API. View entries remain separate so those calls do not eagerly
load a domain's UI. Avoid cycles between domains; expose the smallest needed surface.

## Before implementing a feature

Write these answers in the issue or PR before choosing files. Use existing owners
where possible; do not ask a maintainer to choose routine folder names.

1. **What can the player do?** Define the visible behavior, success and failure.
2. **Who owns the truth?** Identify server-owned data, client drafts and derived
   values. Do not duplicate a server fact in several stores.
3. **Which domain owns the change?** Reuse its state/actions. Keep a screen's draft
   with that feature; keep room behavior used by engine policies with room.
4. **Which packets are involved?** Identify composers, incoming messages, errors,
   and whether the protocol package already provides them. Packet parsing belongs
   to `nitro-packets`; the handler receives decoded data.
5. **Must updates arrive while the UI is closed?** If yes, include it in the domain's
   session registration group. Otherwise use its window/overlay registration group.
   App calls session groups; the owning view calls window/overlay groups during
   initialization. Never register the same handler in both groups.
6. **When does data expire?** Choose page, connection, room visit or mounted view.
   Say what happens on close/reopen, reconnect, room change and delayed responses.
7. **What needs reuse?** Expose a narrow action API when another feature calls it.
   Promote a component to UI only when its behavior is actually shared.
8. **How will it be verified?** Cover meaningful packet/state transitions and the
   visible interaction, especially rejection, reconnect and late responses.

## A feature's shape

Create only the files it needs, but use these roles consistently from the first file:

```text
features/example/
  index.ts                       public view exports for lazy loading
  api.ts                         optional headless actions/types for other features
  ExampleView.svelte             feature entry view
  example.state.svelte.ts        reactive state and explicit action methods
  handlers/                      the ONLY handler folder in this domain
    register.svelte.ts            public registration functions, grouped by lifetime
    exampleSession.handler.svelte.ts
  components/                    private child components
  model/                         pure logic when there is enough to group
  __tests__/                     behavior tests and local fixtures
```

All packet handlers live in `features/<domain>/handlers/`, including subdomains:
Room's chat and infostand handlers belong in `features/room/handlers/`, not nested
`chat/handlers` and `infostand/handlers` folders. Pure helpers and tests stay near
their subject. Split large view/model areas by meaningful concern, and create only
the folders that are needed. Do not create a global handlers directory.

There are three explicit domain surfaces:

- `index.ts`: view exports for lazy loading (only needed for domains with views).
- `api.ts`: explicit headless state/actions/types used by other domains or the shell.
- `handlers/register.svelte.ts`: registration functions used by the shell and the
  domain's views. Individual packet modules are private to this folder.

For example, the app calls `registerCatalogSessionHandlers()` without knowing about
Catalog's browse and purchase modules. Navigator's same entry module exposes
`registerNavigatorSessionHandlers()` and `registerNavigatorWindowHandlers()`;
opening a window subscribes only its window group. Room additionally has named chat
and infostand groups, matching those overlays' lifetimes. Registration functions
perform no work at module import time and never import view components.

Keep internal imports direct and relative. Other domains use the public surface.
Adding a second caller is a reason to review the API, not to move state into runtime.

## How Svelte and packets fit together

```text
Player interaction -> view calls state action -> composer -> socket -> server
Server message -> socket decodes packet -> handler -> state action -> reactive view
                                                   -> stage.update (engine data)
```

- **Views** render state and call actions. Use `<script lang="ts">`, Svelte 5 runes,
  keyed lists and typed props. Derive display values with `$derived`.
- **State modules** expose one domain class and singleton. Actions validate intent,
  send composers and apply incoming data. They do not subscribe or own `$effect`.
- **Handlers** translate incoming messages into state actions or engine updates.
  They call `listen()`, hold no independent store, send no composers and render
  nothing. Register during component initialization so subscriptions have an owner.
- **Policies** handle engine events during one room visit through `RoomPolicy`'s
  context. They are plain TypeScript; the room owner disposes their subscriptions.
- **Pure models** calculate, normalize and validate without runes or side effects.

Do not use an effect to copy state that can be derived. Use effects for owned
subscriptions and external synchronization, with cleanup when a resource is acquired.
`.svelte.ts` means a module owns runes or registers rune-owned subscriptions; using
a state singleton alone does not require that extension.

For example, purchases can finish after Catalog closes: its purchase handler stays
registered with the session, updates Catalog state and shared wallet/inventory
owners, and reopening renders current state. Closing a view is not logging out.
Do not invent optimistic server success; handle the actual response and error.

## Lifetime and ownership

The generic `Scope` class lives in lib. Nitro's `appScope`, `connectionScope` and
`roomScope` instances live in `runtime/session/scopes.ts`. Session state registers its
reset with the appropriate scope. Document fields deliberately retained beyond it.
A state singleton surviving unmount does not mean it should survive reconnect.

MainView calls `registerSession()` once during initialization. It registers domain session groups before the authentication effect calls `setReady()`
and releases buffered packets. Preserve ordering between handlers of the same packet. User identity is applied
before friend initialization, and room lifecycle listeners precede room entry listeners.
Window-only subscriptions die on unmount; session subscriptions die with MainView.
After async work, verify the connection epoch or room identity before applying data.

Use `TimerBag`, effect cleanup and existing stage-event helpers. Do not introduce
unowned timers/listeners. Renderer objects and geometry belong to `nitro-renderer`.
Use the room stage seam; do not cache engine handles across frames or restarts.

Use `$state.raw` for engine objects and bulk-replaced data. Per-frame work uses the
engine ticker and writes the DOM, never reactive state. Bound caches and revoke
object URLs on eviction or cleanup. Whoever creates a renderer resource owns its
release. Scope children reset before their parent; register state resets in the
constructor. Keep handshake effects untracked when they read a phase they also change.

## Runtime integration

Boot loads config, initializes the engine, then connects. Asset streams settle
independently; gate a feature on the assets it needs. Keep MainView mounted through
reconnects so its session subscriptions survive. Re-authentication resets connection
state; room entry/exit resets room state. View unmount owns window subscriptions.

Use `listen()` for packets, `RoomPolicy` for room interaction, and `onRoomEvent` /
`onStageEvent` for owned engine subscriptions. Clothing's room-widget integration
belongs to Clothing and follows the active stage through `onRoomEvent`.
Use `AvatarImage` for avatar rendering. HTTP, storage and connections go through
`runtime/boot/loaders.ts`, `runtime/session/tabStorage.ts` and
`runtime/net/transport.ts`. The precise raw-API allowances live in
`packages/nitro-svelte/eslint.config.js`; change enforcement with the owning code.
Keep renderer initialization's `roundPixels: false`: the explanation beside the
option documents why pixel snapping breaks atlas-based avatar composition.

## Code style

Prettier owns layout: four spaces, single quotes in TypeScript, semicolons, trailing
commas, 88 columns and LF. Do not hand-align code or invent a second style.
Use `PascalCase.svelte` for components/classes and camelCase for functions/modules.
State files use `<name>.state.svelte.ts`; handlers use `<scope>.handler.svelte.ts`
and export `<scope>Handler`; policies use `<scope>.policy.ts`.

Use named imports and separate `import type`. Use `#base/` across owners and relative
imports within an owner. Prefer explicit action names (`requestRoomSettings`,
`applySearchResults`) over generic setters or helpers named `handleStuff`.
Keep functions focused; extract a domain concept when it has a meaningful name,
not merely to shorten a file. Classes own persistent state/resources; pure transforms
are functions. Comments explain protocol constraints, ordering and lifetime.

Types must represent missing values honestly. Validate external data at its boundary
and fix inaccurate signatures at their source instead of casting around them.

Do not add `any`, ignore directives or lint suppressions to make a refactor pass.
Generated layout files are generator-owned: edit `scripts/layouts` inputs/generators,
regenerate and check them. The package formatter skips generated source.

## Checks and review

From `packages/nitro-svelte`:

```sh
bun run format
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run build
```

From the repository root, run `bun run contract`; run `bun run verify` for changes
that cross workspace boundaries. Report existing failures separately from regressions.
For visible changes, exercise the affected view and failure/reopen behavior in the
browser. Unit tests alone do not establish live-server compatibility.

PRs explain behavior, ownership, lifetime, protocol assumptions and the checks run.
Folder changes must migrate every caller, test, generator and enforcement rule in
the same change. No compatibility re-export tree, duplicated store or blanket lint
exception. Update this guide and its enforcement when an architectural rule changes.

The generated `ui/room/productPreviewLayout.generated.ts` is owned by the reusable
`ProductRoomPreview` control (used by Catalog and Inventory). Its geometry belongs
with that shared control. This named layout is allowed by the ownership rule;
feature screen layouts remain with their feature, and `layouts:check` verifies both.
