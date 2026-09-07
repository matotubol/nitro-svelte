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
  ui/         shared components grouped by responsibility: controls/, surfaces/,
              windows/, overlays/, avatar/, room/, layout/. Theme.svelte scopes
              styling at the root. Backing helpers and __tests__/ live beside
              their components; no generic components/, misc/ or barrel files.
  theme/      styling vocabulary only: typed skin metadata, css tokens, fonts, utilities. No components.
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
2. **Is it shared styling vocabulary (skin metadata, css tokens, fonts, utility classes)?** → `theme/`. A single feature's styling stays with that feature; shell-only styling stays in `app/`.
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
live under `room/handlers/`, and why `room/chat/` has a `components/` folder while a
single-view feature does not. Never pre-create structure.

## Shared UI ownership and usage

Friend-bar result alerts are reference-backed non-modal notifications.
`HabboFriendBarView.onFindFriendsNotification` calls `notify(..., 16)`;
`HabboWindowManagerComponent.notify` creates `AlertDialog` with modal=false.
Do not route this through `ModalDialog` or add a backdrop/outside-click dismissal.
`scripts/layouts/sources/friendBarAlert.xml` preserves the decompiled
`habbo_window_alert` source. `importFriendBarAlert.ts` generates the toolbar-owned
278x141 layout, summary (33,39,210,57), and sole centered thick3 OK button
(114,106,50,24). Frame3/header3 supply the draggable header and close control.
Browser verification covered failure/success, exact bounds, background interaction,
and OK/close dismissal using the actual component with injected result state.
The full server-driven GO flow was not exercised in that verification.

Features own actions and screen composition. UI owns reusable interaction and
rendering. Theme owns shared visual data. Navigator-only row styling belongs in
`features/navigator/navigatorSkin.ts`; friend-bar styling belongs beside the toolbar.
Promote styling only when a second owner actually needs it.

| Home | Responsibility |
| --- | --- |
| `ui/controls/` | Buttons, input/select, tabs and native scroll viewport |
| `ui/surfaces/` | Decorative borders, bubbles, nine-slice and skin rendering |
| `ui/windows/` | Floating panels and modal lifecycle/chrome |
| `ui/overlays/` | Shared menus and tooltips |
| `ui/avatar/`, `ui/room/` | Game-aware imagery and stage-attached overlays |
| `ui/layout/` | Region geometry and snippet composition, independent of skins |
| `theme/skins/` | Typed control/surface/scrollbar metadata and scrollbar CSS |
| `theme/selection.ts` | Typed subtree defaults and CSS variable serialization |
| `theme/styles/` | Tokens, artwork URLs, fonts, base styles and utilities |
| `theme/theme.css` | One stylesheet entry, imported by `src/index.css` |

Import the owning file directly. `variant` chooses the artwork's original skin ID;
`class`, native attributes and snippets control size, layout, content and behavior.
Do not add a second Button for a feature or feature-specific switches to Button.

```svelte
<script lang="ts">
    import Theme from '#base/ui/Theme.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
</script>

<Theme skins={{ button: 2, buttonThick: 3, scrollbar: 0 }}>
    <div class="flex items-center gap-2">
        <Button>Inherited button skin 2</Button>
        <Button variant={1} class="flex items-center gap-1">Local skin 1</Button>
        <Button family="buttonThick" tint="#91bf3c">Thick skin 3</Button>
    </div>
    <ScrollArea class="h-48">Inherited classic scrollbar</ScrollArea>
    <ScrollArea variant={100} class="h-48">Local narrow scrollbar</ScrollArea>
    <Theme skins={{ button: 0 }}>
        <Button>Classic button; scrollbar default still inherited</Button>
    </Theme>
</Theme>
```

`Theme`, `FloatingPanel` and `ModalDialog` accept `skins`. Precedence is a local
control `variant`, then the nearest scope selecting that family, then the standalone
default. Frame3 panels also provide their existing button0/tab3 defaults. Nested
scopes change only named families. Buttons and tabs default to 0; scrollbars to 3.
Numeric zero is a real choice, not an absent override.

Supported artwork: button 0/1/2/3/5, buttonThick 0/3/6, tabButton 0/1/2/3,
scrollbar 0/1/3/100. Scrollbar100 is the 9px vertical skin without vertical arrow
buttons; horizontal overflow uses skin3 artwork. Native scrolling remains browser-owned.
Add artwork/metrics to the appropriate registry, with state and inheritance tests.
Feature geometry belongs in the caller's layout, never in shared skin metadata.

For XML ports, keep parsing in `scripts/layouts/` and the emitted screen definition
with its feature or shell owner. Compose it with `ui/layout/Layout.svelte` or
`regionStyle`; do not copy generated screens into shared UI or theme. Update the
generator and its output together; `layouts:check` detects drift.

`nitro/ownership` runs in normal lint, with RuleTester coverage in `lint:rules`.
It resolves relative imports and `#base/` aliases for imports, re-exports, dynamic
imports and type imports. It rejects shared-to-feature/shell dependencies, runtime
imports in theme/basic primitives, presentation imports in headless layers, runtime
imports of script/XML inputs, misplaced shared root files, shared barrels, and
generated layouts or game-state modules in shared folders. Tests are exempt so they
can construct cross-layer fixtures. Controls, surfaces and layout may depend on each
other and theme/lib, but not windows, overlays, avatar, room or core. Windows and
game-aware UI may read core. Naming quality and whether a component is truly shared
still require review.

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
nest under one `room/` folder and drop the prefix (`features/room/avatarInfo/`, never
`features/roomAvatarInfo/` + `features/roomInfostand/`). Files inside keep the fully
qualified name (`RoomNameBubbleView`, `roomLifecycle.handler`) so a grep lands once and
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
| `GetAvatarRenderManager()`          | `ui/avatar/avatarImagery.ts` — the figure-keyed LRU (bounded, single-flight) behind `<AvatarImage>`; one compose + readback per unique figure | `<AvatarImage>`                                                                               |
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
entry (`satisfies` fails the build the moment the pair drifts), `PanelWindowName` entries
are self-mounted panels that borrow open/close and stacking (the infostand). A typo'd name
is a compile error, and every `FloatingPanel` id is a `WindowName`.

**One window, several panels.** A feature whose root view opens more panels at once (the
wired editor's dialogs, D-E31) mounts each on a `FloatingPanel` with the SAME window name
and an `instance` of its own; stacking keys on the pair, the instances are the feature's
private state, and none of them is a window name. The feature's root view draws its own
`FloatingPanel` too (sized and resizable when it fills a frame), so `FeatureHost` mounts
it like any other window.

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
keep full names (Naming). `features/room/` is the model: `avatarInfo/`, `infostand/`,
`chat/` and `entry/` inside it, one index exporting its public surfaces. Deep-import rules apply to the cluster
as a whole. The same shape serves ONE feature whose components fall into unrelated
concerns: `features/wired/` keeps its state and handlers at the root and splits its
~30 components into `script/ chooser/ dialogs/ fields/ programs/`, each folder holding
its components directly, with `model/` for the rune-free logic (`.ts` only, all
unit-tested). A flat `components/` of thirty files is the drift this avoids; a feature
under about fifteen components stays flat.

Deliberate deviations, not precedents: MainView mounts `room/chat` and the room
overlay host unconditionally; the host keys avatar and infostand views to each room
stage. Core room packet bridges are registered before room entry. The `room` cluster
has no registry entry: these are overlays, not lazy windows. `app/RoomMoverIcon.svelte`
is private cursor chrome for `RoomStageHost`; build state and behaviour remain in
`core/room` because policies drive them.

## Theme skins

### Active port and handoff record

User scope: port the actual catalog and navigator from React/XML, including their
images, frame chrome, controls and scrollbars. Foundations alone are not completion.
Use Tailwind for normal structure, shared theme components for skins, custom CSS
only for special rendering. Preserve existing actions/protocol behavior. Fonts last.

Reference repository: `C:/Users/mato/Documents/nitro/nitro-copy/packages/nitro-react`.
XML export: `C:/Users/mato/Desktop/habbo-decomp/out`. Active client is this repository
(`nitro-next`), not the task's original `turbo-cloud` working directory.

Implemented foundations: typed button/tab skins, scoped inheritance, named layout
regions, selective default-catalog XML import. Current visual pass adds the actual
catalog shell (570x635, frame3, tabs3, 184px navigation, 360px page), light surfaces,
original scrollbar/close-button/frame artwork and widget styling. Navigator follows
the 578x628 `navigator_frame_2` XML. Visual browser verification is required before
calling a screen port complete; passing unit tests is not visual parity.

Catalog shell geometry is authoritative from `catalog_ubuntu_with_tabs` XML:
570px frame, tabs x0/y5/w568/h30, banner x1/y35/w568/h90, search x8/y131,
page x200/y131/w360. Use `edgeToEdge` on its frame; inherited 5px content
insets clip the banner and shift the body. Header icon is x24/y30/w40/h35
with native art zoom2; title x80/y11 and description x80/y34. Do not replace
these coordinates with visual approximations. Fresh browser load verified edges.
Offer grid rendering still follows the current React widget: six
columns, gap4, artwork32 and content-sized selection. Category rows now use XML
21px geometry and right/down arrows from CatalogNodeRenderable. The older `catalogGridItem.ts` XML template geometry
is not used by this React-style grid. Empty purchase prompt is 30px high.

Still to assess/finish: live renderer-backed product room preview (current catalog
uses real product icons on black, not a live room), additional catalog page codes,
dialogs and all unported control skins, exact source asset/layout comparison, then
fonts. Do not claim complete screen parity while these gaps remain.

Pre-existing user edits in socket reconnect-token code/tests and catalog state,
price and state tests must remain untouched by visual refactoring. Repository-wide
verify has existing renderer lint failures; report client checks separately.

`theme/skins/controls.ts` holds typed Flash skin IDs, state fallback and nine-slice
metadata. `theme/styles/assets.css` holds image URLs and uses `@theme static` because skin
selection happens at runtime. `ui/surfaces/SkinBackground.svelte` renders the decorative
layer; native controls own interaction and accessibility. No font styles are ported.

`<Theme skins={{ button: 2, tabButton: 1 }}>` supplies subtree defaults through
family-specific CSS variables. Nested scopes override only named families;
`<Button variant={1}>` overrides its inherited button skin. Standalone controls
fall back to skin 0 (scrollbars use 3). Each control binds variables locally so nested scopes do not
retain an ancestor's resolved values. This requires no context, subscriptions or
shared mutable state. Theme uses `display: contents` to preserve the owner's layout.

`FloatingPanel` and `ModalDialog` accept the same `skins` defaults. Catalog and navigator use frame3
and tabs3. The registry supports button 0/1/2/3/5, buttonThick 0/3/6, tabButton 0–3 and scrollbar 0/1/3/100.
The catalog purchase button uses buttonThick3 with the reference green tint.
Add skin metadata in the registry,
not conditionals in each feature. Components remain in `ui/`; theme metadata is
plain TypeScript and CSS, with state fallback covered by unit tests.

Frame3 supplies child-skin defaults; other frame/control variants remain later
steps. SearchInput105 uses native-size standalone pen/clear PNGs. The shared icon
atlas is a zero-specificity fallback so it cannot replace standalone icon images.
Scrollbar3 repeats its center grip between fixed 5px caps. Catalog controls were
browser-checked with real local artwork, including typed search and its clear state.
Navigator's native filter select still needs Dropmenu4; navigator visual parity is
not yet verified. The reference scripts `extract-skin-assets.ts` and
`generate-layout-views.ts` expect local `scripts/binaryData` and `scripts/images`,
not the desktop decompilation directory directly. The former extracts skin states;
the latter generates React layouts. Fonts come last.

## Layout templates

Use Tailwind utilities for normal layout, spacing and state styling. Shared visual
vocabulary belongs in theme utilities and skin metadata, not duplicated feature
style blocks. Scoped CSS is reserved for special rendering, such as the shared
nine-slice layer's state precedence. XML coordinates are dynamic data, so the layout
primitive emits their inline positioning styles; it does not create bespoke CSS
for each feature.

`ui/layout/layout.ts` describes design dimensions and named regions. The shared
`ui/layout/Layout.svelte` fills those regions with typed Svelte snippets. Each axis can pin
to its start/end edge or stretch between both edges; native CSS preserves those
gaps when the parent grows. Design dimensions form the minimum size. Smaller hosts
scroll instead of shrinking fixed artwork or overlapping controls. Layout does not
create state, interpret XML at runtime, or couple a feature to another feature.

Feature templates and their generated definitions live together in
`features/<feature>/layouts/` once that feature needs both. The first template is
`catalog/layouts/CatalogDefaultLayout.svelte`: the Ubuntu default XML provides its
240px preview, growing offer grid, and 55px bottom-anchored purchase region. The
purchase region combines the XML quantity, total and purchase widgets because
`CatalogPurchase` currently owns all three behaviors. `catalogLayouts.ts` dispatches
by exact server layout code through typed lazy imports. Only `default_3x3` maps to
this template; unsupported codes show an unavailable-page message and expose no
purchase action. Manifest aliases that require unported behavior (color grouping,
effects, bots) are not automatically registered as compatible.

`bun run layouts:import` in this package selectively regenerates plain layout data
from checked-in XML sources under `scripts/layouts/sources`. Use `--source <path>`
for a decompilation export instead. `bun run layouts:check` reports source/output
drift without writing; `bun run layouts:test` tests the importer. The XML parser is
a development dependency only. Import mappings name the regions and anchors
explicitly; they never guess Flash behavior or generate feature event handlers.
Adding another template requires an explicit import mapping and a feature-owned
Svelte view, not a bulk replacement of existing feature code.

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

Catalog shell correction: `scripts/layouts/importCatalogShell.ts` imports the checked-in
catalog shell, tab_context_3 and scrollable_itemlist_ubuntu XML. Build checks generated
`catalogShell.ts` for drift. Frame margins are 0/33/0/3. Tabs use the nested selector's
8px left/right insets and zero gap; TopViewSelector distributes its width equally.
Navigation viewport is x3/y5/w178/h423 within x8/y159/w184/h433. Browser measured
screen x191/y257/w178/h423 for a window at x180/y60, and four 138px tabs starting x188.
Do not infer child bounds from only the outer XML element: inspect nested skin layouts
and explicit margin overrides. Do not call the complete catalog XML port finished;
the offer grid still uses the React widget and must be migrated separately.

Navigator XML pass: `importNavigator.ts` generates checked layout metadata from
`sources/navigator.xml`. Frame uses 3/36/3/3 margins, tabs are native 88px (the AS3
navigator selector does not distribute them as the catalog does), results 407x423,
quicklinks viewport136x509 with skin100 9px scrollbar, no arrow buttons, 2px row gaps.
AS3 pane hiding reduces width578 to425 and moves the right pane x159 to7; browser
verified hiding/restoring and region measurements. Search and action bounds follow XML.
Action bitmap wrappers preserve native-size artwork. The supplied create-room PNG is
only23x23; investigate its original asset mapping before claiming artwork parity.
Remaining navigator work: filter dropmenu4 needs a resolved skin (native select still
used), quicklink/header details and populated result templates/dialogs need a full XML
comparison; fonts remain last. Do not call the entire navigator port complete.

Navigator crop/asset correction: resolve asset symbols through HabboWindowManagerCom.as,
not PNG basenames. newnavigator_create_room maps to create_room_png$a2b1a3639913a0ce480d03942c22d4dd
and images/2878_create_room_png$a2b1a3639913a0ce480d03942c22d4dd-91093649.png (187x59).
The23x23 key was the wrong symbol and has been replaced. Action region clips inside
its2px frame inset (185x56); image wrapper remains186x59. Navigator permits content
overflow for its negative tab/header offsets, while results own scroll clipping.
Saved searches use tinted Border2 header,17px rows/gap2, original10px remove bitmap,
and hover/focus reveal without invented hover background. Fresh browser checked
full action borders, corrected artwork, tab tops and saved-search list.

Saved-search visual reference supplied by user overrides earlier approximations: orange #ffa500 header visible height21 with white12px bold label; rows12px/17px with2px gap; remove16px white/black outlined control inset5px from list right. Font family remains unchanged.

Create-room dialog uses roomCreatorLayout.ts generated from roc_create_room XML with 585x367 frame and 6/25/6/7 content margins. Two 137x99 thumbnail columns use Border0, original select_arrow/tile_icon assets mapped from HabboNavigatorCom. Browser checked typing and model selection without submission. Modal dismissal and existing creation payload retained. Native dropdown popup skins, club badge art and original model metadata audit remain; fonts last.

Classic button0 and buttonThick0 states were re-extracted from the actual habbo_blue_skin atlas via extractClassicButtons.ps1. Thick0 uses4px caps, not Stretch; regular0 uses3px caps. Classic scrollbar0 tiles a17x1 center scanline behind its grip so endcaps never stretch through the thumb. Fresh browser checked enabled Create/Cancel and scrollbar; no room submitted.
Inventory furniture pass: inventoryLayout.ts is generated from the furniture branch of
inventory.xml and checked by layouts:check. Frame490x342 uses6/35/6/6 margins;
contentArea5,35; grid284x221 has six42px columns/gap2 and skin3 scrollbar17px.
Tiles use Border5 tintcacaca/unseen9ccb65, native-size centered clipped artwork,
original selection outline and count badge. Preview action list anchors bottom2,
as the source ON_RESIZE_ALIGN_BOTTOM flag requires; the renderer room preview is
still an item-icon fallback. Existing placement/photo/filter state remains intact.
Empty/loading source artwork is included. extractInventoryAssets.ps1 resolves symbols
through HabboWindowManagerCom.as, so filenames are never guessed. No font work.
Select.svelte implements style0 with a top-layer popover, source frame/arrow/row assets,
6px list insets,19px rows, gray hover/selection, opening over the control (DropBaseController),
keyboard arrows/Home/End/Enter/Escape/Tab and initial-letter matching. Inventory filters
use this reusable component; the navigator search filter has not been migrated.
Browser checked populated/empty, search/clear, dependent filter options, keyboard choice
and Escape. inventory-review.html is a dev-only fixture using scripts/reviews with no
server inventory request. Other categories (pets/bots/badges/rentals), live preview,
trade/recycle/unique/chest overlays and pagination remain outside this furniture pass.
Repository verify still fails on existing renderer lint issues; client checks pass.

Create Room now reuses Select for category, numeric capacity and trading. Select accepts
string or numeric values and a trigger id for labels. Escape stops at an open select
instead of bubbling to onDismiss and closing the modal. ModalDialog has opt-in draggable
chrome; Create Room enables it. FloatingPanel and ModalDialog share lib/panelDrag.ts
(pointer capture, control exclusion, pointer cancel/lost capture cleanup). Browser measured
Create Room moving +100/-100 and Inventory moving +100/+50; selected capacity25,
verified Escape preserves the dialog and Cancel closes it without creating a room.

Chat now lives under features/room/chat, including its handlers, state, bubble assets and
tests; MainView mounts its handler/bubbles and passes its input into ToolbarView's snippet.
Both visual parts retain room.stage keyed lifetimes. ToolbarView measures its actual left,
right and available widths with Svelte bindings. toolbarLayout.ts follows
RoomChatInputView.updatePosition: the38px input starts at desktop-44 when it clears the
icon groups, otherwise desktop-100. Background uses Border9 tint686661 at bottom-3,
height54; icon row46 high,45px hit regions/gap8. Collapse updates docking and makes
hidden icons inert. Chat no longer independently guesses a bottom offset. Original471px
input width is retained (the unsupported habbicon control's space remains reserved).
Browser checked inline placement after collapse and raised placement at900px;
chat handler/bubble-flow and docking tests pass. toolbar-review.html is a dev-only fixture.


### Room chat flow (AS3 behavior port)

`features/room/chat/ChatBubbleFlow.ts` owns simulation timing, anchors, measured DOM
geometry and the fixed 150ms visualization interpolation. `chatCollision.ts` ports
ChatFlowStage's 20-iteration pair solver: 240px half-height colliders for short
free-flow bubbles, sideways impulses up to 15, upward impulses capped at 8 per
iteration, and insertion/scroll attraction. Distant speakers can share a row;
line-by-line uses extended colliders, 19px scroll spacers and 85/190 desktop margins.
Bubble birth is the simulation TOP at a quarter of the viewport, not the bottom.
Camera projection deltas preserve collision displacement; tails follow the live
speaker and fall back to the captured tile when the speaker leaves.

Collision heights include the DOM pointer overflow before subtracting the original
10px visualization overlap and style insets. `chatCollisionStyles.ts` is generated
from chatstyles.xml, HabboFreeFlowChatCom's asset mapping and regPoints overlapRect.
Regenerate with `bun scripts/layouts/importChatCollision.ts <decomp/out>` and format
the generated file with the repository Prettier configuration. Do not tune a global
pixel overlap to compensate for missing style geometry. Fonts remain a separate pass.

Guest-room metadata stores chat settings by room ID (so navigator previews cannot
change the active room); room entry reads its mode, width (2000/350/240) and scroll
cadence (3000/6000/12000ms). Cache clears on connection reset. The separate incoming
RoomChatSettingsMessage is still a packet stub; live setting edits are not bridged.
The stage frame signal drives motion and offscreen cleanup; there are no independent
expiry timers. `chat-flow-review.html` exercises real bubbles with deterministic
speaker anchors, bursts, pan, walking, styles and both modes, without a server.


### Room overlay ownership

`features/room/RoomOverlaysView.svelte` mounts room-lifetime overlays. Room subfolders
follow coherent user-facing responsibilities, with private views, state and packet
handlers together, like the decompiled widget/handler owners. Add trading or other
owners only when their functionality exists; do not pre-create folders or collect
unrelated controls under a generic widgets folder.

`infostand/InfostandView.svelte` owns the panel's response to selection,
reopening/focus and the shared panel; `components/InfostandFurniture.svelte` and
`components/InfostandPlayer.svelte` own the respective contents. Furniture metadata
belongs beside its host in `infostandFurnitureInfo.ts`. Player rendering is limited
to RoomObjectUserType.User; other units show basic text until pet and bot widgets
are ported. Add those siblings when implemented, not empty folders now.

`avatarInfo/` owns avatar interaction overlays: hover/selection name labels and the
selected-user action menu, following the decompiled AvatarInfoWidget ownership.
`RoomNameBubbleView` and its private `components/RoomObjectNameBubble` remain name
labels; `AvatarInfoView` coordinates menu disclosure against core selection, while
`components/AvatarMenu` chooses avatar actions. `ui/overlays/ObjectMenu.svelte` owns reusable
object-menu chrome and accepts named, permission-checked items. Future pet/bot owners
reuse that shell, with their own action models. `ui/room/RoomObjectMenuAnchor.svelte` owns
menu placement; `ui/room/RoomObjectAnchor.svelte` remains the simple name-label anchor.
Renderer handles still compute screen bounds and object screen locations.
`entry/` owns password/doorbell prompts; `chat/` owns chat input, bubble flow and its
packet bridge. `app/RoomMoverIcon.svelte` sits beside its sole consumer RoomStageHost,
because it follows the cursor rather than an object in the room.

Core selection, room-unit state, entry operations and build policies remain shared
room facts and behavior; do not duplicate them in individual overlay owners. Room
exports remain behind its root index.ts.

### Object menus and avatar actions

The source chain is AvatarInfoWidget → OwnAvatarMenuView/AvatarMenuView →
AvatarContextInfoButtonView → ButtonMenuView → ContextInfoView. Checked XML and
`scripts/layouts/importAvatarMenu.ts` supply own/peer widths (115/151), 4px content
margins, 26px rows with 1px gaps, and clipped 35px shiny-thick buttons. The bubble
paint is inset 6px independently of its content. `extractAvatarMenuAssets.ps1`
extracts original icon and button skins; shared buttonThick style 3 uses 5px caps.

Repeat user selection toggles the menu; another selection, floor dismissal, removal,
Escape or room teardown hides it. The infostand has independent visibility. Open
menus suppress name labels. Submenus and minimization change presentation only.
Per user feedback, placement deliberately replaces AS3's 25-frame maximum filter
and avatar overlap: it filters sprite extent relative to the renderer anchor with
a time-based response and deadband, follows walking/camera translation immediately,
and uses the source 25px inset for tall avatars to attach near the head instead of
adding an excessive gap above the full sprite bounds. Hover freezes the anchor, so resized submenus still grow
upward; viewport clamping and below-object fallback keep controls reachable.

Avatar actions currently support whisper draft/focus; wave/idle; club laugh/blow/67;
sit/stand; dance/stop and club dances; and all 18 Signals. The own Actions,
sitting and Signals flags are enabled in the local hotel configuration. Signals
use the source column widths 34/33/33, 25px rows, 1px gaps and original symbols;
the item grid auto-sizes to 155px rather than its stale XML design-time height152.
State actions revalidate the selected unit,
spectator state, club level, effect and posture before invoking existing composers.
RoomUnits retains server effect intent, since visual effects can apply after a
delay; packet-boundary avatar revision updates other model-backed permissions.
Whisper uses the existing chat owner and sends nothing until the user submits.

Peer moderation uses the source Moderate, Ban and Mute submenus: kick,
2/5/10-minute mute, hour/day/permanent ban, and give/remove rights. Existing composers
map to functioning Turbo RoomSecurityModule operations. Actions recheck current room,
selection, target controller, source moderation settings and spectator status.
RoomInfoUpdated refreshes active-room metadata through the existing room-info action,
so changes to who may kick/mute/ban reach open menus without re-entering the room.
RoomEntryInfo also requests fresh metadata on every visit: normal navigator entry
does not fetch a preview, so permission availability must never depend on previewing.
Give/remove rights are hidden in group rooms, matching the server. Turbo currently
requires room rights (or a server-only global rank capability) for moderation and
does not apply the advertised everyone-kick setting; the client conservatively hides
visitor moderation until that server discrepancy is resolved. Source settings still
restrict the client even where the server currently permits a broader action.

Ignore/Unignore rows use the own-user connection-scoped ignore list and existing
composers. User login and ignore acknowledgements refresh the authoritative list.
The roomIgnore handler projects that confirmed list onto player objects through
FigureIsMuted, including later arrivals and room changes. The renderer owns the
overhead icon. This menu integration does not add chat filtering.

Friendship state belongs to `core/friends`: login loads the friend fragments and
incoming request list, and delta packets reconcile friendships by account ID.
AvatarInfo owns Add Friend and its loading/pending labels; confirmed friends hide
the request row and expose the XML relationship submenu when enabled. Outgoing pending
means local sent intent: the protocol supplies no sender success/decline event.
Only a friend-list update confirms friendship; reconnect clears local outgoing intent.
`features/room/friendRequest` follows the decompiled FriendRequestWidget owner and
anchors accept/decline bubbles above requesters using the shared menu anchor. Closing
a bubble dismisses it for that visit without declining; accept waits for confirmation,
decline dismisses immediately as the protocol has no acknowledgement. Server failures
restore actionable state and surface an error. No frame writes update rune state.

The request bubble uses `sources/friendRequest.xml` coordinates, the original profile,
tick and close sprites, and the `widget.friendrequest.*` text keys. Relationship grid
geometry/order is generated from `avatarMenu.xml`; heart/smile/bobba and clear send
`SetRelationshipStatusComposer` through `core/friends`. Header icons reflect confirmed
friend-list relationship values, never an optimistic write.

Respect is owned by `core/user`: `RespectUserComposer` (3377) sends one int32 player
ID and consumes the local `UserObject.respectLeft` allowance like SessionDataManager.
The row displays the remaining count and disappears at zero. Turbo must validate and
persist the allowance/total; the respect notification parser/visual feedback is not
ported. Trade entry sends `OpenTradingComposer` (3123), one int32 **room object ID**,
after rechecking spectator/account lock and the room's trade mode (mode 1 permits
either participant to have rights). Room metadata receives `tradeType` from
GetGuestRoomResult. Turbo's open-trading handler and the client trade-session UI are
still unported; this is the menu entry request, not a completed trading workflow.
Relationships use header 2875 with `[playerId, relationshipType]`, where 0 clears and
1/2/3 mean heart/smile/bobba. Turbo should persist only for an existing friendship
and return its FriendListUpdate with the authoritative relationship type.

This is not full avatar-menu parity. Reporting, profile, avatar editor, effects inventory, hand-item control,
Wired click interception/inspection and pet/bot-specific action workflows
are not exposed as inert rows. Activated inventory-effect and riding facts remain
unported; current effect gates are conservative. The selected-badges dependency
remains the verified empty server GetSelectedBadgesMessageHandler.HandleAsync.
Lying down has no supported posture request: both PostureTypeEnum and the server's
AvatarPostureType/RoomAvatarModule support Stand/Sit only, so no inert Lay row is shown.
`avatar-menu-review.html` exercises real menu/infostand/chat views and selection
against a real isolated RoomStage; it records composers and simulates server replies
without a network connection. Idle echoes FigureSleep, allowing closed eyes and Zzz
to be inspected. Turbo owns authoritative sleep/wake state and late-entry snapshots.
Production library URLs in `public/config/nitro-config.json` point to
`/converted/{generic,furniture,pet,figures,effects}/%libname%/manifest.json`.
The renderer owns manifest validation, relative image requests and texture ownership;
the client only supplies library URL templates. Upstream `.nitro` files remain
offline converter inputs in `web/bundled`. Boot requires converted generic libraries
`avatar_additions`, `HabboRoomContent`, `TileCursor`, `SelectionArrow`,
`PlaceHolderFurniture`, `PlaceHolderWallItem` and `PlaceHolderPet`.

The avatar asset stream loads avatar_additions for sleeping, typing and expression
symbols; the renderer pins this boot-only collection against cache eviction.
It is fixture evidence, not a live-room integration test.


### Infostand XML/AS3 port

The standard furniture/player infostands use `InfostandPanel` with original border
skins (furniture 2 tinted #3d3d3d, player 1), 190px width, 10px insets and the small
close bitmap. They are docked, not object-anchored FloatingPanels. The desktop XML
places the infostand 5px from the right and 10px from the bottom; the AS3 desktop
layout applies another 47px toolbar offset, giving bottom 57px. Kept source XML:
`scripts/layouts/sources/infostandFurniture.xml` and `infostandPlayer.xml`.

Furniture contents use 5px list spacing, a 170px-wide image region, owner row and a
moderator ID row; actions sit underneath with 10px spacing and button skin 1.
The exported furniture XML has no description_text node, so the AS3 description
setter is a no-op; do not invent a description row. `infostandPermissions.ts`
ports ordinary move/rotate/pickup/eject/use visibility. State actions re-read the
selection and permissions; existing roomBuild operations do the actual move,
rotation and pickup. Snapshot requests preserve color, extras and custom object
data, go through core/stage, and ignore stale async results.

Player content uses 3px spacing, the 67x130 portrait, a 2x3 badge grid and measured
motto height clamped to 23–50px. Own motto submission uses Enter and a 2-second
throttle. Other mottos are read-only. RoomUnits now retains activity points and
carry item updates; activity rows honor activity.point.display.enabled. Badges
and relationships are cached by web ID for the room lifetime. The relationship
composer/parser were completed against Turbo.Protocol's serializer; packet tests
cover the wire order. Selected-badge fetching remains blocked by the server's
empty GetSelectedBadges handler. Incoming badge data is rendered when available.

This standard pass does not include group/profile navigation, rental/purchase/BC
flows, special jukebox/crackable/chest/NFT/LTD widgets, or pet/bot variants. Those
need their own data/actions; do not display inert controls as implemented features.
`infostand-review.html` loads the real renderer and asset data, renders both panels
and switches furniture ownership permissions. Its action buttons record fixture
actions; connected-room actions are exercised through InfostandState instead.

Infostand furniture previews use a room-reset, bounded 64-entry promise cache.
State 0 and direction 180 reuse room-loaded asset collections through SnapshotService.
InfoStandWidgetHandler first requests scale64, then scale1 (authored icon artwork)
when the image is unavailable or exceeds140x200. Both requests share one cached
result; CSS never scales a large bitmap to fit. InfoStandFurniView clamps the image
slot height to45–200; XML reflect_vertical_resize_to_parent makes the170px outer
region10px taller. The140px slot is inset5px, centers native pixels and clips overflow.
Owner text begins at20px without an extra flex gap; furniture title width is159px.
repeat selection does not recompose or read pixels back. Legacy/map animation state
is normalized on copied stuff data, preserving custom appearance and the live model.


### Friend bar widget port

XML and AS3 define the source appearance and behavior; translate widgets into modern
Svelte, Tailwind layout, and reusable UI/theme primitives instead of copying Flash
layout arithmetic into views. RegionButton owns unframed region interactions;
Border.hoverTint reuses the surface renderer for AS3 exposure colors. Find Friends
uses the shared Theme/Button buttonThick3 skin and Layout regions generated by
importFriendBar.ts from friendBar*.xml. Bitmap assets use theme icons; regenerate
the two new bitmaps with extractFriendBarAssets.ps1.

CSS auto-fill chooses complete tab slots; the generic gridCapacity observer reads
that result, while friendBarEntries only handles data paging and placeholders.
The two friend-tool icons stay visible when the rightmost control collapses the tabs;
the existing grid-track slide remains, and clipping allows selected tabs above it.
In this export sortByName is a no-op: initial order is preserved, newly online
friends prepend, and new friendships append. Snapshot/delta reconciliation keeps
newer presence over older fragments. FindNewFriends/FollowFriend and result/error
packets already have Turbo handlers. Chat/profile and the full friends/search windows
remain unported; their controls are inactive rather than dispatching to absent UI.
The toolbar-review.html fixture includes empty, one-online, overflow, wide and narrow modes.

### Change looks port

`features/avatarEditor` owns the editor, clothing palettes, misc (`pt`/`mc`), hot
looks, NFT selection, effects and wardrobe. It opens from My Clothes and the own
avatar menu. The XML importer owns frame, category, grid, preview, outfit and
wardrobe geometry; views use shared controls and `regionStyle`. Category semantics
come from the AS3 category models. UI-only category IDs remain feature-local;
`AvatarFigurePartType` in nitro-api includes the figure-data `pt`/`mc` values.
The four newly needed misc icons are reproducible with
`scripts/layouts/extractAvatarEditorAssets.ps1 -ExportRoot <decompilation/out>`.

Boot publishes plain IFigureData through `core/figureData.state.svelte.ts`; the
editor never reaches an engine singleton. Set and palette IDs use last-definition
semantics before filtering, matching renderer SetType/Palette maps (the real
catalogue has duplicate hair ID 3004). Clothing ownership, gender, mandatory parts,
club restrictions and color layers are checked before saving. Ordinary saves retain
server-authoritative own-user updates. Invalid selections are normalized for review
before a second save. NFT saves send the owned outfit ID; leaving that tab restores
the editable outfit. Late fallback responses must not replace a modified draft.
Connection reset clears all account-owned data. Closed-window packet bridges retain
inventory pushes. AvatarImage effectId is part of its cache key; effect libraries
load before composing, and failed requests are not cached. Effects are static image
previews, with remaining time refreshed by an effect-owned TimerBag.

Client codecs and registrations now cover NFT wardrobe/selection and hot looks from
AS3, plus effect packets from Turbo's serializers. `avatar-editor-review.html` uses
the real renderer, figure catalogue and editor with recorded fixture sends. It
exercises duplicate IDs, wardrobe saving, misc wearables and NFT/effect selection;
it does not establish connected-server NFT/hot-look behavior.

Server/asset handoff: Turbo's GetUserNftWardrobe, GetSelectedNftWardrobeOutfit,
SaveUserNftWardrobe and GetHotLooks handlers remain empty. SaveUserNftWardrobe's
incoming record needs a string outfit ID; GetHotLooks needs an integer count.
NFT list responses are count + (id, figure, gender, tokenId, contractKey) strings;
selection is (currentTokenId, fallbackFigure, fallbackGender); hot looks are count
+ (gender, figure) strings. Effect inventory/actions have Turbo serializers.
Effect libraries are downloaded from upstream by `EffectMap` library name and
converted under `/converted/effects/<lib>/manifest.json`, including Spotlight.
Username-change dialogs and a live room preview remain absent. Effects shop navigation retains its configured named destination
through catalog lazy mounting and index loading (core/catalogNavigation.state.svelte.ts).
A missing configured page falls back to the first visible catalog section.

AvatarEditor clothing thumbnails use AvatarPartImage and AvatarPartImageView,
never gender validation or a dressed figure. BodyModel's hd-only exception is
retained. Intersection visibility gates composition and recoloring. A separate
bounded 512-entry part cache prevents clothing browsing from evicting room faces.
Pending cells show the original download bitmap. XML bitmap wrappers position tab
art outside text padding at native size; the tab skin stays 32px high, as specified
by habbo_skin_button_tab_3. MiscView in this export defines only pt and mc, using
pet and ellipsis artwork. Effects uses embedded fx_icon_<id> bitmaps, its FX heading,
amount overlays and original green style-6 shop button. Save uses untinted thick3.
Palette width follows AvatarEditorGridView's full-width / split-layer behavior.
Dressed previews use the fixed imager viewport with zero shared chat offset; this
is not the original animated room_previewer widget with room shadows.

Verification covers focused state/imagery/catalog/skin tests, layout generation,
Svelte checks, touched-file lint, production build and browser review. The review
records composers and named catalog requests; it is not connected-server evidence.


### Purchased clothing binding

`core/clothing` owns permanent figure-set/class-name snapshots and visit-scoped
confirmation/pending intent. `roomClothing.policy` routes the renderer's clothing
widget request, respecting picker/build gates. `features/clothing` lazy-loads the
source frame and clothing content XML through `importClothing.ts`; it uses shared
FloatingPanel, AvatarImage and thick3 Button. Source furnidata category 23 maps to
Nitro's `specialType`; `category` is the separate textual furnidata classification.
The editor reads the same core ownership list. The background clothing handler
retains both lists from 2302 while either window is closed.

Confirm rechecks the live floor item, owner, product and preview, then sends 455
with one int32 room object ID. The matching class name in a full 2302 snapshot
acknowledges binding; only a fresh pending request (5 seconds), with unchanged
own figure/gender, sends 119 to equip. Object removal before acknowledgement is
expected. Already-bound products equip without another bind. Room reset clears
pending intent/dialog/timers; connection reset also clears permanent ownership.
Turbo must persist/consume atomically and send real snapshots at login and after
binding. State/policy tests and the editor review fixture cover client behavior;
fixture acknowledgement is simulated, not connected-server verification.


### Catalog navigation and layout foundation

The immutable catalog index separates node keys, content page IDs and layout codes.
Top-level index children are sections; the root is structural and never displayed.
Section selection walks visible descendants depth-first in packet order until a
page ID >= 0 is found, falling back to the section's own nonnegative ID. Page zero
is ordinary content, not a reserved front page. A sidebar folder with ID -1 only
expands/collapses; it retains the displayed content and its header. An empty section
clears content and pending page intent, and never sends a negative page request.
Direct name/ID/offer actions open ancestors without toggling an already open branch.
Named hidden/missing destinations fall back to the first visible section; explicit
ID links can reach indexed hidden pages, matching CatalogNavigator.openPageById.
Stale node objects from an older index are rejected. Core catalogNavigation retains
typed front-page, name, page-ID and offer-ID intent through lazy mounting/loading.

Catalog browse and purchase handlers register in background.svelte.ts: closing the
window cannot lose page/index replies, purchase acknowledgements or republish
invalidation. Reopening keeps valid content; republish resets browsing and reloads
on open while retaining a submitted purchase. Connection reset clears all catalog
session state. Page selection clears stale content while loading and only accepts
its outstanding page ID once. The wire has no request sequence/version: two
in-flight responses for the same page ID across refresh cannot be distinguished.
Purchase confirmations freeze page ID, offer, quantity and extra parameter. Shared
purchase actions reject unsupported layouts and selections outside the current page.

For a new layout, add a typed lazy entry in catalogLayouts.ts and its owning page
component, then compose existing preview/grid/purchase widgets with generated layout
regions where compatible. Each module receives CatalogLayoutProps.page; catalog
state owns selection, browsing and purchase actions, while layout-specific controls
belong to their page component. Do not encode tab names or page IDs in renderers.
Do not register aliases until their widgets and purchase parameters are supported.
The current offer resolver still supports floor/wall furniture and drops unresolved
or non-furniture-only offers; pets, effects, badges and other product models must be
ported with their layouts. Effects now resolve without furnidata; the shared product
widget supports clothing furniture (specialType 23) and effect avatars.

CatalogSearchQuery separates `page` product filtering from `catalog` index search.
The Items scope filters only offers on the loaded page; Pages searches visible
index names/captions and matching descendants, retaining real page IDs for opening.
Product filters are typed by product type, furnidata category and special type;
all predicates must match the same product in a bundle. Catalog-wide product
filters explicitly return `product-index-required`, never partial loaded-page
results. AS3 HabboCatalog.performSearch builds furniture entries from furnidata and
intersects purchase/rent offer IDs with CatalogNavigator's index, then resolves a
selected result through ordinary offer/page requests. That full furniture search,
its result preview and filter controls are future work; no new server search packet
or catalog-wide product-search claim is introduced here. `catalog-review.html`
exercises nested folders, page zero, unsupported layouts, named links, held replies,
republish and reopening against isolated fixture sends, without real purchases.

Browser verification of the foundation fixture covered page-zero startup, direct
section content, unsupported Pets, page-index search, named navigation, reopen,
republish and rejection of a held stale reply after selecting an empty section.
The fixture reported no browser errors. This verifies client behavior without a
connected Turbo session; it does not establish missing layout or product parity.

### Catalog live product preview

Default and clothing use one compatible layout loader. Page requests retain the
mounted page, clear selection and gate stale selection/purchases with isBusy; replies
replace its dynamic data. CatalogPage has no page-keyed remount. The unselected pane
uses PageLocalization image[1]/text[1] (teaser/description). The same preview canvas
stays mounted but hidden and paused behind this information view.

ProductRoomPreview owns a PreviewRoomHandle through core/stage/productPreview.
ProductPreview adds only subject selection, actions and framing policy to existing
PreviewerService/RoomStage. Existing content and avatar download managers preload
assets before scene mutation; selection versions reject late completions and dispose
invalidates pending work. Clothing/effect updates reuse the same avatar object and
fixed room anchor; animation bounds never steer its camera. Ready furniture is fitted
once per selection/rotation/resize. The room floor/walls remain visible.

productViewWidget.xml feeds importCatalogShell's generated control regions. Rotation
uses container_button style 5 (shiny_large, the existing containerbutton/4 artwork),
with icon-set styles 2/3 tinted black, not text-button style 5 or context arrows.
Button now supports that separate skin family. Magnifier artwork is reproducible with
extractProductPreviewAssets.ps1; the action icon reuses the avatar-editor bitmap.
Actions cycle stand/walk/sit/lie, with eight-way rotation except valid sit/lay facings.
Catalog grid and preview controls have no hover tooltips. Bundles retain their contents
grid. This does not add purchase/bind/equip packets to preview actions.

`spaces_new` uses catalogSpaces.xml regions and SpacesNewCatalogWidget grouping:
wallpaper, floor, landscape. CatalogSpaces retains one offer per category; only the
active category is purchased, with its original extra parameter. The page and room
stay mounted across category/variant changes; loading pauses/hides the room behind
CatalogPageInfo. Partial pages use neutral defaults for absent surfaces. GroupTabs
reuses the existing grouped-button bitmaps: left slices 3/3/3/3, center and right
3/3/3/1 in CSS order. Surface thumbnails use asset.urls.catalog.thumbnails, distinct
from GIF catalog page artwork. catalog-spaces-review.html loads real renderer/assets
and records purchase confirmation without sending a purchase.

InventoryFurniPreview shares ProductRoomPreview without catalog controls, using the
existing 170x130 XML region. inventoryPreviewContent selects the owned instance's
stuff data and extras (including individual photos), preserves its saved state,
and treats clothing as furniture. RoomStage.planeTypes supplies the current room
surfaces, with FurniView defaults outside a room. Floor items hide walls; wall items
show them. Wallpaper, flooring and landscapes replace the corresponding surface;
landscapes reuse the existing sample window asset when available. The canvas stays
mounted across item selections; empty content pauses it. Existing inventory placement,
labels and photo stepping retain their owners. inventory-preview-review.html boots
the real renderer for floor, wall and surface review without a server connection.

Inventory surface stacks compare the legacy material variant, just like poster
numbers: distinct wallpapers never collapse into one tile. In an owned room,
Place in room sends ApplyRoomDecorationComposer (1268, one item ID) directly;
surfaces do not create a ghost, close inventory or start repeated placement.
RoomPropertyMessage and inventory removal project the server's saved result.
The client never removes a surface optimistically or chooses its material on the wire.

### Room tools appearance port

`features/room/tools/components/RoomToolsView.svelte` mounts in the room-stage-keyed
`RoomOverlaysView`, above the bottom toolbar at 55px. Its panel starts expanded on
room entry and releases its wheel subscription with the visit. Zoom calls the
existing camera facade; mouse-wheel changes also refresh the zoom caption.
`RoomToolsPanel` uses Border2, the original native-size icons and the compact
zoom/settings/chat history/share/history arrangement. Room sharing and visit history remain disabled until their owning flows are ported.
Settings opens the independent roomSettings window for the current room owner.
The panel accepts callbacks for those actions; it does not send packets.

`scripts/layouts/importRoomTools.ts` extracts geometry from the checked-in
`roomTools.xml` (`room_tools_toolbar`), and is included in layouts:import/check.
The 18px zoom-in icon comes from the room-tools export (1872), not the unrelated
43px camera icon (2675) that the React asset export had assigned that filename.
`room-tools-review.html` mounts the real panel with Dutch reference captions for
browser verification of artwork, collapsed state and zoom-label interaction.

Collapse retains the DOM and slides over 140ms with cubic ease-out, matching
RoomToolsToolbarCtrl; the main toolbar separately uses a 180ms grid collapse.
Collapsed content is inert and clipped. Reduced motion disables the transition.
Back and forward buttons use their distinct source backgrounds and arrow bitmaps.

Chat history opens from RoomTools into the room-scoped ChatHistoryView. Its 413px
tray and edge/handle art follow ChatHistoryTray; small viewports clamp its width.
ChatState keeps a separate 1,000-entry connection-scoped transcript while live
bubbles stay capped at 64 per room. Arrival timestamps use HH:mm:ss in the original
62px gutter. GetGuestRoomResult packets for entry or the active room create
room-name/icon dividers, including the enterRoom:false metadata refresh. Other
navigator previews do not. Late metadata inserts the heading before this visit's
messages. Room resets close the tray and clear live bubbles while
preserving history. Disconnect clears the transcript and its copied identities.
History reuses ChatBubble in normal flow without stage registration, tails or text
truncation. It follows incoming messages at the bottom, preserves a scrolled-back
position across closing, and closes with the edge handle or focused Escape.
The resize observer and pending tick callbacks release on unmount. Browser checks
use received-message fixtures; no server-driven room session was needed for review.

The shared `illuminaDark` scrollbar variant uses the original Illumina dark XML's
9px vertical/horizontal artwork, 4px thumb caps and arrowless tracks. The PNGs are
extracted from the source atlas at x0 (thumb) and x10 (track), each 9x9. Chat history
selects this variant explicitly; other scrollbar scopes retain their existing skin.


### Room settings window port

Navigator's room-info action and RoomTools both request core/room/roomSettings.
The independent lazy RoomSettingsView stays Navigator-owned and reuses its category
state without opening the Navigator window. The background packet bridge is active
before either entry point requests data. A new room-settings request or connection
reset clears the loaded form, errors and ban list; unrelated or post-close room-data
replies are ignored. The original ros_room_settings XML supplies the 341x477 frame
through importRoomSettings. The form uses frame3, tab3, the existing shared Select
with explicit 22/24px parent heights, and shared native-input RadioButton/Checkbox
with original bitmap frames. Browser grouping, labels and keyboard focus stay native.

RoomSettingsCtrl.onUnfocus saves text on blur and choices immediately. There is no
Save/Cancel footer. Exact duplicate submissions are suppressed; subsequent changes
send even while a previous acknowledgement is pending. Save acknowledgements leave
the window and edited values intact. Errors retain the form and permit retries.
The wire has room IDs but no revision IDs, so same-room reply ordering cannot be
correlated to an individual change. Password changes require matching nonempty fields;
Turbo currently also requires a password when editing an existing password room.
The save preserves all appearance, moderation, chat and dynamic-category fields.

The moderation pane follows the supplied three-dropdown layout and 171x156 ban list.
Client codecs implement roomId/count/(userId,name) bans, userId/roomId unban requests,
and roomId/userId acknowledgements. Only confirmed unbans remove rows. Turbo's ban
list/unban handlers and outgoing serializers are still empty; live bans require that
server work. The rights-management tab is not exposed while its packet codecs remain
stubs. The review page uses isolated fixture sends, not a connected server.


Room-object interaction resolves category through RoomStage.objects.categoryForObject,
using the actual registered object identity. Furniture names can exist in both floor
and wall catalogues and cannot identify an instance's category. RoomObjectRegistry
keeps the category in a WeakMap so final hover-out events remain classifiable after
removal without retaining disposed objects. Selection, pickup, use, cursor and pick
policies share this lookup; unknown objects resolve to Minimum, never a guessed type.
