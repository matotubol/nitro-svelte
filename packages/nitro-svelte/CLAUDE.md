# nitro-svelte — the client contract

UI and session orchestration. `/PACKAGE-CONTRACT.md` (binding, executable) decides what
belongs in this package at all; this file decides where it goes **inside** and who may
do what. Both are contracts, not guides: each rule is a question with one answer, and
the Enforcement map at the bottom says which tool catches a violation. When a rule and
reality disagree, fix one of them in the same commit — never leave them drifting.

`packages/nitro-react` is the reference implementation being ported. It is read-only
prior art: mine it for behaviour and protocol knowledge, never import it, never copy
its architecture. Where the two disagree, this file wins.

## Layout

```
src/
  main.ts, App.svelte  entry: mount, boot, top error boundary
  app/        the shell: MainView, hosts, toolbar. Composes everything; NOTHING imports it.
  features/   lazy windows + overlays. One folder per feature, plus exactly two
              infrastructure files: registry.ts (the chunk map) and background.svelte.ts
              (packet bridges for closed windows).
  core/       game/session domains: boot, net, stage, room, user, diagnostics as folders;
              single-file domains (config, i18n, furniData, windows) flat at the root.
  ui/         THE shared-component home: chrome more than one owner renders
              (FloatingPanel, AvatarImage). Flat — ui/ IS the components folder.
              A component's plain-ts backing lives beside it (avatarImagery.ts,
              the figure-keyed cache behind AvatarImage) — never a second home.
  theme/      styling vocabulary only: css tokens, fonts, utilities. No components.
  lib/        game-agnostic infrastructure. May import nitro-api utils; nothing else
              from this repo.
```

Imports flow one way: `lib ← (core | theme | ui) ← features ← app`. `ui` may read
`core` state for chrome; `core` is headless and never imports `ui` or `theme`.
`core`, `lib`, `theme` and `ui` never import `features` — that would collapse every
lazy chunk into the main bundle. `core/net` additionally never imports the renderer,
so socket code runs headless in tests.

A component lives in exactly one of three homes, and the path says which:
`features/<f>/components/` (one owner), `app/` (the shell), `ui/` (shared). There is
no fourth place; sharing a feature component means **promoting** it to `ui/`, not
importing across.

### Placement: six questions, in order

First "yes" decides it.

1. **Could it ship unchanged in a non-game Svelte app?** → `lib/`.
2. **Is it pure styling vocabulary (css tokens, fonts, utility classes)?** → `theme/`.
3. **Is it a component more than one owner renders?** → `ui/`.
4. **Do only one feature's views and its handler touch it?** → `features/<name>/`.
5. **Does core code (a policy, another domain) or more than one feature need it?**
   → `core/` — this is why `roomBuild.state` is core (policies drive it) while
   `chat.state` is feature-private.
6. **Does it compose the whole screen?** → `app/`. Shell-private UI state (toolbar
   menus) lives beside its view in `app/`, not in `core/`.

### Folders: flat until two

A domain is a single file at its layer root until it grows a second file (tests count);
then it becomes a folder. This is why `config.state.svelte.ts` sits flat while `room/`
is a tree, why `user.handler.svelte.ts` sits beside its state while room's six handlers
live under `room/handlers/`, and why `chat/` has a `components/` folder while a
single-view feature does not. Never pre-create structure.

## File roles (the suffix contract)

| suffix                | role                                                             | it alone may                                                 | it must never                                           |
| --------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| `*.state.svelte.ts`   | a rune class + module singleton holding one domain's state       | send composers (action methods)                              | own an `$effect`, call `listen()`, touch the DOM        |
| `*.handler.svelte.ts` | the wire bridge: packets → state actions / `stage.update` writes | call `listen()`; own epoch-keyed `$effect`s                  | hold state, render, send (actions send)                 |
| `*.policy.ts`         | engine-bus behaviour for one room visit (see Room behaviour)     | subscribe via its ctx; read/write state singletons           | declare a rune, subscribe past the ctx                  |
| `*.svelte`            | views: render state, call actions                                | read the stage through `room.stage` in frame/event callbacks | send composers, call `listen()`, call engine singletons |
| plain `.ts`           | rune-free logic: parsers, pure helpers, style tables             | —                                                            | declare a rune (compiler-enforced)                      |
| `index.ts`            | a feature's public surface                                       | —                                                            | exist anywhere else as a barrel                         |

**The extension is a claim.** `.svelte.ts` means the file owns reactivity: it declares
runes, or registers subscriptions through a rune-owning helper (`listen`, `onRoomEvent`,
`onStageEvent`, `onDismiss` — all owning an `$effect`, all callable only during
component init). A file that does neither is plain `.ts` — enforced by
`nitro/svelte-ts-owns-runes`. A plain `.ts` may still _use_ rune-class singletons
(policies and loaders do); using is not owning. Mixing `.ts` and `.svelte.ts` in one
folder is therefore healthy: it shows exactly which files touch reactivity.

## Naming

Modelled on what worked in nitro-react's `handlers/` tree: the filename states the
scope fully, one concern per file.

| thing     | file                          | export                                       |
| --------- | ----------------------------- | -------------------------------------------- |
| state     | `<domain>.state.svelte.ts`    | `class <Domain>State` + singleton `<domain>` |
| handler   | `<scope>.handler.svelte.ts`   | exactly one `<scope>Handler` function        |
| policy    | `<domain><Aspect>.policy.ts`  | `<domain><Aspect>Policy`                     |
| component | `PascalCase.svelte`           | default                                      |
| test      | `__tests__/<subject>.test.ts` | —                                            |

A handler's `<scope>` is the wire concern it owns, spelled out: `roomLifecycle`,
`roomRights`, `roomStackHeights`. A bare domain name (`user.handler`, `chat.handler`)
is only honest while that one file owns the domain's **entire** wire surface; the
moment a second handler appears, every sibling names its aspect. Folders are
lowerCamel; no abbreviations anywhere — a name you have to expand in your head is
wrong.

**The path carries the domain; the file carries the full name.** Sibling folders
never repeat a shared prefix — the moment a second `roomX/` folder would appear, both
nest under one `room/` folder and drop the prefix (`features/room/build/`, never
`features/roomBuild/` + `features/roomWidgets/`). Files inside keep the fully
qualified name (`RoomMoverIcon`, `roomLifecycle.handler`) so a grep lands once and
an import reads unambiguously. This is exactly nitro-react's `handlers/room/` shape.

## One loop

```
            ┌──────────────── server ────────────────┐
            ▼                                        │
   socket (core/net) ── decode ──► *.handler ── calls ──► *.state action ── composer ─┘
            │                        │                        │
            │                        └─► stage.update.* ◄─────┘        (engine writes)
            ▼
   views read state via $derived ──► user intent ──► *.state action
   views read the stage per frame (onStageEvent / onRoomEvent) ──► DOM writes only
```

There is no second path. A view never sends; a handler never renders; state never
listens. Engine events enter through exactly two doors: `RoomPolicy` modules (in-room
behaviour) and the `onRoomEvent`/`onStageEvent` helpers (view positioning). The
`listen()` helper is deliberately confined to handlers; the stage-event helpers are
deliberately open to views — packets carry game truth and must land in state, stage
events carry screen truth and may land in the DOM.

## Who may do what

The singleton getters and raw APIs are confined to named owners; everyone else goes
through the seam. This table **is** the eslint exemption list — extending it means
editing `eslint.config.js` and this row together.

| capability                          | confined to                                                                                                                            | everyone else uses                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `GetNitroStage()` / `GetRenderer()` | boot, diagnostics, stage primitives, `RoomStageHost`, `room.state` + `roomBuild.state`, policies                                       | `room.stage` handle                                                                           |
| `GetAvatarRenderManager()`          | `ui/avatarImagery.ts` — the figure-keyed LRU (bounded, single-flight) behind `<AvatarImage>`; one compose + readback per unique figure | `<AvatarImage>`                                                                               |
| `@pixi/*` imports                   | `core/diagnostics/pixiDevtools.ts` — dev-only devtools wiring (engine chrome, not engine use); this package still holds no pixi values | nothing — pixels live in nitro-renderer                                                       |
| composer construction               | `*.state.svelte.ts`, `socket.svelte.ts`                                                                                                | state action methods                                                                          |
| `listen()`                          | `*.handler.svelte.ts`, `features/background.svelte.ts`                                                                                 | state written by handlers                                                                     |
| `socket.subscribe()`                | `listen.svelte.ts` internals                                                                                                           | `listen()`                                                                                    |
| engine bus `.events.on/off`         | `onRoomEvent`/`onStageEvent`, `RoomPolicy`, singleton owners                                                                           | those helpers                                                                                 |
| raw `setTimeout`/`setInterval`      | `lib/TimerBag.ts`                                                                                                                      | a `TimerBag`, or `$effect` teardown                                                           |
| `WebSocket`/`Worker`/`EventSource`  | `core/net/transport.ts`                                                                                                                | the transport seam                                                                            |
| `fetch()`                           | `core/boot/loaders.ts`                                                                                                                 | a loader function                                                                             |
| `localStorage`/`sessionStorage`     | `lib/tabStorage.ts`                                                                                                                    | `readTabValue`/`writeTabValue`; every key is declared in its schema                           |
| `addEventListener`                  | nobody                                                                                                                                 | `on()` from `svelte/events`, or an `on*` attribute                                            |
| `requestAnimationFrame`             | nobody                                                                                                                                 | `onStageEvent('frame', …)` — one ticker, not N                                                |
| `onMount`                           | `App.svelte` (boot is a one-shot)                                                                                                      | `$effect` — the leak rule watches `$effect`, and `onMount` would smuggle acquisitions past it |

Never cache a singleton getter's return across a frame: `GpuService.restart()` swaps
the renderer and the canvas out from under you.

## Startup

`App.svelte` calls `boot.start()` once (idempotent, so HMR-safe). Boot is one state
machine: `config → engine → connecting`, then heavy game data **streams** — each
stream flips its own readiness flag (`furniData.isReady`, `boot.isAvatarReady`, …)
the moment it lands, and nothing awaits them together, because furnidata is a 39 MB
download that must not hold avatar rendering hostage. Features gate on the flag they
actually need, or defer through `room.withFurniData()`.

`boot.isReady` keys on the sticky `socket.hasEverAuthenticated`, so MainView stays
mounted through reconnects and `ReconnectOverlay` draws on top. MainView registers
every core handler during init — creation order, before the session `$effect` flushes
buffered traffic — then runs the per-epoch handshake: `user.refresh()`,
`socket.setReady()` (which releases the packets buffered while handlers were still
registering: server direction first, then client).

## Lifetime scopes

Three nested scopes in `lib/Scope.ts`; children reset before the parent's own
callbacks.

| scope             | reset by                                     | holds                                                      |
| ----------------- | -------------------------------------------- | ---------------------------------------------------------- |
| `appScope`        | nobody (page life)                           | config, windows layout, i18n                               |
| `connectionScope` | re-authentication after a reconnect (socket) | user, preferences (chat style), toolbar popups             |
| `roomScope`       | `room.open()` / `room.close()`               | room state, units, selection, transcript, the stage itself |

Rules: a state class registers its resets **in its constructor** — one per scope it
spans (chat registers two: transcript is room-scoped, style preference is
connection-scoped). A field that deliberately survives its class's reset carries a
comment naming the scope it really keys on (`lastRoomId`, `resumedEpoch` in
`room.state` are the models). If you cannot name the scope, the field is a leak.

## The leak & race contract (rules 1–10)

Numbered because code comments cite them; do not renumber.

**Releases**

1. **Every subscription is released** — by an `$effect` teardown, a `Disposer` entry,
   or a bus that provably dies with the subscriber; the third kind still gets a
   comment naming the bus.
2. **Every object URL is owned** — an `LruCache` whose `onEvict` revokes, or an
   `$effect` teardown. An unowned blob URL lives as long as the document.
3. **An `$effect` that acquires returns its teardown**, and never writes state it
   reads — that effect re-runs itself forever. Cross-cutting reactions keyed on an
   epoch or readiness flag belong in a handler, not a state class.
4. **Every timer lives in a `TimerBag`** owned by the object that started it;
   `disposeAll()` runs on the owner's dispose path.
5. **Whoever creates an engine/pixi object destroys it**, intermediate containers
   included. This package holds no pixi values at all; engine lifetime stays behind
   `stage.dispose()` and policy disposal.

**Frames & the engine**

6. **Per-frame work runs on the engine ticker** (`onStageEvent('frame', …)`) **and
   writes the DOM, never `$state`.** Reactive inputs are mirrored into a plain object
   by one `$effect`; the frame callback reads only that mirror
   (`RoomObjectAnchor.svelte` is the model).
7. **Engine-shaped or bulk-replaced state is `$state.raw`, swapped wholesale** —
   never mutated per frame, never proxied (the `RoomStage` is an object graph, not
   a store).
8. **Stage handles and their vectors are valid for the tick they were fetched.**
   Look up, copy the scalars out, drop the handle (`snapshotLocation` in the chat
   handler is the model). Storing a handle stores a lie.

**Sessions**

9. **Session state registers a scope reset** (see Lifetime scopes); surviving fields
   comment their true scope.
10. **Anything that resumes after an await, a reconnect or a room switch re-checks
    its epoch** (`socket.epoch`, `stage.disposed`, a phase) before writing. The
    socket's `openConnection` and the handshake `$effect`s are the models.

Named race patterns already solved — reuse them, never reinvent: connection **epochs**
(stale callbacks see an old epoch and decline), **awaitingHandlers buffering**
(`setReady` flush), the **preflight buffer** (transport delivering from inside its
factory), **order-independent arrival** (floor plan + entry tile apply when both are
in; furniture defers through `withFurniData`), and **registration order is
subscription order** (MainView handler list, policy module list).

## Room behaviour

A room visit's behaviour is a `RoomPolicy`: plain modules handed a ctx
(`on`/`onFrame`/`setCursor`/`disposer`), owned and disposed by `RoomState`. A module
never stores an unsubscriber — the policy tracks and releases every one, and hands
the canvas cursor back when the visit ends. **The module list's order is behaviour**
(the bus dispatches in subscription order — see the comment on
`ROOM_POLICY_MODULES`); never sort it.

**The geometry port.** The client computes no room geometry: no tile math, no iso
projection, no screen-coordinate arithmetic against the room. Three seams only:

- intent → a state action → a composer (the server runs the pathfinder and answers);
- engine writes → `stage.update.*` (the app parses the packet and hands plain data
  over — the floor plan and stacking height map are the reference shapes);
- per-frame reads → a handle's `screenBounds()` inside a ticker callback (rule 8).

If the UI needs a number the stage cannot answer, the missing method goes in
**nitro-renderer** — that is an improvement, not a detour (PACKAGE-CONTRACT.md,
placement question 2). `scripts/contract.mjs` greps for geometry identifiers here and
will fail the build.

## Feature modules

A feature is a folder under `features/` with, as it grows (flat until two):

```
features/<name>/
  index.ts                  public surface: default-exports the root view. The ONLY
                            file other features (and app/) may import.
  <Name>View.svelte         root view, mounted by FeatureHost inside a FloatingPanel
  <name>.state.svelte.ts    feature-private state (question 4) — singleton, persists
                            across open/close; only subscriptions die with the window
  <name>.handler.svelte.ts  its wire bridge, registered by the root view
  components/               private components, once there are two
```

`registry.ts` maps feature name → dynamic import; each entry is its own chunk, the
name doubles as the window name in `windows.visible` and the i18n title key. Opening
a window mounts the feature (FeatureHost), closing unmounts it — `listen()`
subscriptions die with it, state survives. Packets that must be heard **while the
window is closed** register in `features/background.svelte.ts` (statically imported
by MainView: packets + state only, never view components, or the chunk split dies).

Window names are typed: `WindowName` in `core/windows.state.svelte.ts` is the
client's window sitemap — `FeatureWindowName` entries must have a `FEATURES` registry
entry, `OverlayWindowName` entries an `OVERLAY_FEATURES` one (`satisfies` fails the build
the moment either pair drifts), `PanelWindowName` entries are self-mounted panels that
borrow open/close and stacking (the infostand). A typo'd name is a compile error, and
every `FloatingPanel` id is a `WindowName`.

**Floating and overlay are the same lazy contract, two mountings.** An overlay window
(the wired editor, D-E1) is a feature folder like any other and loads through
`loadOverlayFeature`, so it keeps its own chunk; what differs is that MainView mounts it
in `#ui-container` and the feature draws its own chrome — a band over the canvas that
never resizes the stage host, so opening it never moves the camera. It reports what it
covers through `windows.setBottomInset` so chrome anchored at the bottom (the chat input)
lifts out from under it. `FeatureHost` never sees it, which is why `isFeatureName` keys
on `FEATURES` alone.

**A window name is a surface, not a data instance.** A hundred wired behaviours are
ONE `wired` window whose content switches on the packet's layout code through a
feature-internal map (the registry pattern, one level down); an inventory with tabs
is one `inventory` window; a furni-config dialog is one window per KIND of dialog.
The union and registry grow by one line per genuine surface — that is the point, they
are the sitemap — and never by one line per data row. If a window must ever open
per-instance (two profiles side by side), that is one extension inside `WindowsState`
(instance keys), never numbered window names.

Several features sharing a domain nest under one **cluster folder** with a single
`index.ts` as the cluster's public surface; subfolders drop the domain prefix, files
keep full names (Naming). `features/room/` is the model: `build/` and `widgets/`
inside it, one index exporting both, and the deep-import rules apply to the cluster
as a whole. The same shape serves ONE feature whose components fall into unrelated
concerns: `features/wired/` keeps its state and handlers at the root and splits its
~30 components into `board/ chooser/ modal/ fields/ programs/`, each folder holding
its components directly, with `model/` for the rune-free logic (`.ts` only, all
unit-tested). A flat `components/` of thirty files is the drift this avoids; a feature
under about fifteen components stays flat.

Deliberate deviations, not precedents: `chat` and `room/widgets` are mounted
unconditionally by MainView (their packet bridges must be live before room entry —
the `room` cluster has no registry entry at all: overlays, not windows);
`room/build` is only overlay chrome, its state and behaviour live in `core/room`
because policies (core) drive them.

## Svelte 5 — runes only

- `$state`/`$derived`/`$effect`/`$props`/`$bindable` only. No `svelte/store`, no `$:`
  labels, no `createEventDispatcher` (callback props), no context API (shared state
  is a module singleton with a scope reset — context would hide the lifetime).
- Prefer `$derived` over `$effect`; an `$effect` is for the world outside reactivity
  (DOM, engine, network), not for deriving state (rule 3).
- Shared state is a class with rune fields + a module singleton export. Components may
  hold private `$state` locally; the moment two components need it, it moves to a
  state class (never a prop-drilled cascade, never a duplicate).
- `$state.raw` for engine-shaped/bulk data (rule 7). `SvelteMap`/`SvelteSet` only
  where a view actually reads the collection — wire plumbing stays plain (the socket's
  listener table is the model, with its eslint-disable naming the reason).
- Handshake-shaped `$effect`s that read a phase they also move wrap the body in
  `untrack` (MainView and `roomLifecycle.handler` are the models).
- Snippets over slot props; `on*` attributes over `on:` directives.

## Working here

**Reuse first.** Before writing anything, in order: an existing state action? an
existing state field a `$derived` can serve? a `lib/` helper? a renderer method? a
packet class already parsed in `nitro-packets`? The searchable inventory is small —
read the target layer's folder before adding to it. Duplicating an enum, a type, or a
"slightly different" helper is the worst failure mode in this repo: copies drift
silently (PACKAGE-CONTRACT.md, Enums).

**No lying signatures.** If a value can be absent at runtime, the type says so —
readers then handle it at the seam instead of casting past it. `getModelValue` says
`T | undefined` because most furni set only a few keys; `config` exposes validating
getters (`getString`/`getNumber`/`getStringList`) because a URL param arrives as a
string whatever its key means. A signature that lies breeds defensive code the linter
then flags as impossible, and the suppression that "fixes" it hides a real crash.
When you meet one, fix the signature at its source — the package edge included —
never the caller.

**Improvements over patches.** If a shape is wrong, change the shape and migrate every
caller in the same change — never a v2 beside a v1, never a compat shim, never a
wrapper that hides a design problem. Delete what you replace; dead code is a trap for
the next reader. If an invariant blocks a legitimate change, the invariant is wrong:
change the rule, its eslint enforcement, and this file **in the same commit**, with
the reasoning in the commit message. What never lands: `TODO`/`FIXME`/`HACK` comments
(lint-enforced — do it now or don't), inline `eslint-disable` without a `-- reason`,
new entries in `eslint-suppressions.json` (a debt ledger that only shrinks).

**Adding a packet flow** (the recipe — every step names its file role):

1. Packet classes exist in `nitro-packets`? If not, add them there (payload shapes
   stay next to the packet class, never lifted into nitro-api).
2. Incoming: extend a handler — or create `<scope>.handler.svelte.ts` — that calls a
   state action/setter. Wire shapes stop here: state stores app-local records
   (`ChatEntry`, `EntryTile`), never packet types.
3. Outgoing: an action method on the owning state class.
4. Views read the state; nothing else changes.
5. Needed while the window is closed? Register in `background.svelte.ts`.
6. Decide the scope of every new field (Lifetime scopes) and its reset.

**Definition of done.** `bun run verify` green from the repo root (contract → lint →
typecheck), `bun run --filter '@nitrodevco/nitro-svelte' test` green. State machines,
parsers, policies and race patterns get tests (`__tests__/`, with the existing fakes:
`FakeRoomStage`, `packetBus`); pure view chrome does not. A rule change updates this
file, the eslint config and the code in one commit.

## Enforcement map

| invariant                                                                                                                                                                                                                                                                                                                                                                      | enforced by                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| package layer graph, deep imports, geometry in client, react imports                                                                                                                                                                                                                                                                                                           | `scripts/contract.mjs` (`bun run contract`)                                                     |
| composers only in state, `listen()` only in handlers, singleton confinement, raw timer/listener/RAF/connection/fetch/storage bans, runes-only, no-store                                                                                                                                                                                                                        | `eslint.config.js` restricted syntax/imports                                                    |
| `$effect` teardown, create/destroy + URL pairing                                                                                                                                                                                                                                                                                                                               | `eslint-local-rules.js` (`nitro/effect-must-release`, `nitro/require-release-pair`)             |
| `.svelte.ts` extension honesty                                                                                                                                                                                                                                                                                                                                                 | `nitro/svelte-ts-owns-runes`                                                                    |
| layer import direction (features/app/theme/game bans per folder)                                                                                                                                                                                                                                                                                                               | `eslint.config.js` per-folder `no-restricted-imports`                                           |
| no TODO/FIXME/HACK, no floating promises, strict equality                                                                                                                                                                                                                                                                                                                      | eslint core + typescript-eslint                                                                 |
| runes in `.ts` files, `$:` in runes mode                                                                                                                                                                                                                                                                                                                                       | Svelte compiler                                                                                 |
| `roundPixels: false` in the renderer init options (`core/boot/loaders.ts`) — nitro-renderer's `AtlasArena` composes avatar frames into sub-rects of a shared 2048² page, and pixel snapping rounds against `uResolution`, which is the PAGE size while the projection spans only the ~90px slot. `true` blurs and offsets every avatar part, with no error and no failing gate | **this file + the comment at the option itself** — no lint rule or test can reach a boot option |
| naming, folder shape, scope registration, per-tick handles (rule 8), epoch re-checks (rule 10), wire shapes stopping at handlers                                                                                                                                                                                                                                               | **this file + review** — the linter cannot see these; check them deliberately                   |

The last row is the reviewer's checklist. Everything above it will catch you
mechanically; everything in it you must catch yourself.
