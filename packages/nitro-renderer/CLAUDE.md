# nitro-renderer

Binding for any change under `packages/nitro-renderer`. Sits under the root
`PACKAGE-CONTRACT.md` (which decides what belongs in this package at all); this file
decides how code inside it manages lifetime. A client must survive a week: the bar for
every rule here is "does this hold at hour 160", not "does it work in a demo".

## The ownership model

Every GPU-backed or decoded-pixel resource has exactly one owner with a named release
path. The sanctioned paths, and the only ones:

| resource                      | owner / release                                                                                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| per-frame render targets      | `GpuService.lease()` → refcounted `TextureLease`, freed through the reclaim queue                                                                                                                                                                 |
| one-off render targets        | `TextureUtils.createRenderTexture()` + `TextureUtils.destroyTexture()` on the creator's dispose path                                                                                                                                              |
| imager render targets         | `TexturePool` (self-arms its idle cleanup on first release)                                                                                                                                                                                       |
| asset atlases + their bitmaps | `GraphicAssetCollection`, evicted by `AssetManager`'s budgeted sweep (below)                                                                                                                                                                      |
| downloaded page images (URL)  | `AssetManager`'s reference-dropping LRU — never destroyed, only dereferenced; GC + pixi's texture GC do the rest                                                                                                                                  |
| throwaway scene trees         | `gpu.reclaimTree()` (destroys children, never textures)                                                                                                                                                                                           |
| the on-screen avatar frame    | `AvatarVisualization._presentedImage` — survives every reset; disposed only at the replacement's first successful compose, or with the visualization. The sprite's texture only ever advances (nothing → placeholder → real), never back to empty |
| pixels leaving the GPU        | `TextureReadback` — mapped-buffer copy on WebGPU, pixi `readPixels` on WebGL, one reusable encode canvas; the hosts' `extract`, snapshots and hit-mask readbacks all route here                                                                   |

pixi facts these paths encode — do not relearn them the hard way: RenderTextures and
`generateTexture` results are never auto-freed (atlas sources additionally opt out of
pixi's texture GC); `Texture.from(resource)` without `skipCache` writes into a global
cache keyed by the resource; `sprite.destroy()` keeps its texture; `createImageBitmap`
pins decoded pixels until `close()`. pixi's managed-texture hash
(`GCManagedHash`, behind the `renderer.texture.managedTextures` getter) NULLS a
slot on unload and only compacts once 10 000 nulls accumulate
(`GCSystem.runOnHash`), while the getter rebuilds an array over every slot — so
its `.length` measures eviction debris plus an allocation per read, never the
live count. Stock pixi caches the WebGPU batcher's
texture-batch BindGroups in an immortal module-level map (and `BindGroupSystem`
keeps every `GPUBindGroup` wrapper it ever minted), so a feed of churning
render-target uids grows the GPU descriptor heap without bound until the device is
removed. Our pixi is therefore installed patched — `patches/pixi.js@8.20.1.patch`
via bun `patchedDependencies` — which alone is sufficient for descriptor
boundedness: the batcher cache becomes a 4096-entry uid-verified LRU (a 32-bit FNV
collision overwrites, never serves a wrong group) with a bySource eviction index, a
two-flush graveyard for LRU evictees (flushed by `GpuService.flushFrame`), a strip
of the `'change'` listeners padding slots attach to immortal `Texture.EMPTY`, and a
clear on every device restart; `BindGroupSystem._hash` entries carry lastUsed
stamps and a `postrender()` sweep prunes keys unused over 60 s at a 30 s cadence.
The patch's control surface is reached ONLY through
`stage/gpu/BatchGroupCacheControl.ts` (lint-fenced). The steady-state win is that
batch keys draw from a stable pool of source uids, so FNV keys repeat and the
bounded cache converges to hits — instruction rebuilds are NOT eliminated (the
shared RenderLayer's depth re-sort still permutes batch membership in an animating
room); the overlay's miss/rebuild counters are the ground truth, never a rebuild
assumption. Upgrading pixi: `bun install` refuses a version drift under
`patchedDependencies`, and `BatchGroupCache.test.ts` / `BindGroupHashPrune.test.ts`
run against the installed module, failing red on an unpatched build — re-apply via
`bun patch pixi.js`, re-edit both builds (`.mjs` and `.js`) of
`getTextureBatchBindGroup` and `BindGroupSystem`, `bun patch --commit`, and keep
those suites green. Cached groups hold a `'change'` listener on each live member
source and style — that listener chain is pixi's ONLY self-repair channel
(`'change'` → group re-key → cache miss → loud fail-fast on a destroyed member)
and is never severed: the `sourceOffChange` lint bans `.off('change')` repo-wide
with no owner file (group-side `BindGroup.destroy()` — a retiring group detaching
its OWN listeners — is sanctioned pixi teardown and a different thing entirely).
Texture death goes through `TextureUtils.destroyTexture` / `destroySource`, which
evict the dying source's cached batch groups first
(`BatchGroupCacheControl.evictBySource` — the groups are genuinely destroyed, so a
sanctioned death is warn-free) and record the death in the `TextureDeathAudit`
ring (last 64 deaths: uid, label, stack; `NitroStage` dumps it on GPU validation
errors and beside the pixi bind-group warn, and a dev displayed-probe walks the
active rooms' sprite records to name the owner of a texture destroyed while still
on screen). Any remaining "[BindGroup] ... destroyed while still bound to a
shader" warn is therefore a TRUE positive for the destroy-while-displayed bug
class — the signal we hunt with, never muted; `TextureDestroy.test.ts` pins the
fix against pixi upgrades.
One more: pixi's entire extract surface (`extract.image/base64/canvas/pixels`,
`texture.generateCanvas`, WebGPU `texture.getPixels`) creates a NEW `<canvas>` and
configures a NEW WebGPU context (swap-chain + descriptor allocations) per call, then
abandons it to the JS GC — which never feels the GPU-side weight, so sustained
extraction (one chat-bubble face per message) exhausts the D3D12 descriptor heap,
removes the device, and keeps `requestDevice` failing until the canvases are finally
collected. Pixels leave the GPU only through `TextureReadback` (mapped-buffer copy on
WebGPU, pixi's plain `readPixels` path on WebGL, one reusable module-owned encode
canvas), and hosts expose it as `extract()` returning a data URL plus readback-time
dimensions.

## Collections are the unit of asset memory

Every loaded library is double-pinned (decoded ImageBitmap + GPU copy), so the
collection map is a byte-budgeted cache, not a permanent registry:

- Use through the manager **touches** the collection (`getCollection`, `getAsset`).
- A minute-cadence sweep unloads collections that are **unreferenced**
  (`referenceCount <= 0`), **cold** (untouched ≥ 5 min) and over budget
  (`renderer.asset.cacheBudgetBytes`, default 512 MB). `unload()` destroys frames and
  source, closes the bitmap, and purges every manager index in the same step.
- The six boot-time base collections are pinned by exact name — `room`,
  `tile_cursor`, `selection_arrow`, `place_holder`, `wall_place_holder`,
  `pet_place_holder` — because nothing re-downloads them after boot, so eviction
  would be permanent for the session (`room` is additionally read outside the
  manager). Everything else is evictable.
- Anything that remembers "library X is loaded" must derive that from
  `getCollection(X)` presence, never from a sticky flag — eviction relies on the
  re-download self-triggering (`AvatarAssetDownloadLibrary.isLoaded` is the model).

## Frames, reclaim and the device

- `FrameDriver` owns the ONE shared-ticker callback; every frame ends in
  `gpu.flushFrame()` (arena idle-evict + double-buffered destroy flush). A timer pump
  backs it for hidden tabs and dead devices — rAF stops there while socket-driven
  disposals keep queueing, so reclaim must never depend on frames alone.
- Device restart (`GpuService.restart`) destroys the replaced renderer BEFORE creating
  the new one — the old `SchedulerSystem` (static `Ticker.system`) and `EventSystem`
  (document listeners) are page-lifetime pins, and `EventsTicker` is a pixi module
  singleton the new renderer must re-initialize. The teardown then goes device-deep:
  when `renderer.destroy()` throws (pixi's reversed destroy runner aborts before the
  view teardown), the view texture is hand-destroyed so the canvasCache eviction
  still fires; the old canvas's WebGPU context is unconfigured (a configured-but-dead
  context can never be reconfigured); `GPUDevice.destroy()` runs — spec-guaranteed to
  free every device allocation regardless of stranded JS wrappers — and
  `ReleaseRenderer` empties the module slot, so `GetRenderer()` returns `undefined`
  after a failed restart, never the corpse (`RequireRenderer()` is the throwing
  accessor for paths that cannot proceed without a device); module caches never
  cross devices — `BatchGroupCacheControl.clear()` destroys the patched batcher
  cache's groups immediately (no graveyard: there is no next flush for a dead
  device's groups to be held for). Every attempt mints a
  fresh canvas and releases it on throw — a canvas is never reused across attempts.
  A failed restart leaves frames paused (nothing to draw with), schedules a backoff
  retry, and lets the pump drain reclaim. On device loss, `NitroStage`-wired
  callbacks release bound preview canvases (`PreviewerService.handleDeviceLost`) and
  drop the shared composed-frame L2
  (`AvatarRenderManager.clearSharedComposedFrames`) — both hold only dead-device
  state.

## The leak rules (numbered; code comments cite them)

1. **Every lease mint sits in a try/finally** that releases on throw — retry loops
   (raster signatures, avatar repaints) turn a single stranded lease into a per-tick
   leak amplifier. `PlaneRasterizer.buildMergedMask` and
   `AvatarImage.composeBodyParts` are the models.
2. **`dispose()` subsumes `tearDown()`** (`RoomObjectLogicBase`) — logic replacement
   reaches only dispose, and a surviving listener pins its closure in the room
   dispatcher for the room's life.
3. **Async settle callbacks re-check their owner** (`_disposed`, URL identity) before
   creating anything — downloads and image loads outlive visualizations.
4. **Caches state their bound where they are declared** — an entry cap, a byte
   budget, an idle window, or a WeakMap key. A collection with none of these is a
   finding, not a cache.
5. **Nothing outside the owner files below registers on the shared ticker, mints
   RenderTextures raw, writes cache-keyed `Texture.from` entries, or decodes
   ImageBitmaps.** Enforced by lint; widening an exemption means adding the matching
   release path first.

## Enforcement map

| invariant                                                                                                                                                                                                                                                                                                                                                                                       | enforced by                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ticker / RenderTexture / Texture.from / ImageBitmap / GifSprite patterns                                                                                                                                                                                                                                                                                                                        | `eslint.config.js` `no-restricted-syntax` (owner files: `FrameDriver`, `DeferredGpuDisposal`, `TexturePool`, `TextureArena`, `TextureUtils`, `TextureReadback`)               |
| texture death routes through `TextureUtils` with evict-before-destroy; pixi's `'change'` repair channel never severed                                                                                                                                                                                                                                                                           | eslint `textureDestroyTrue`/`sourceDestroy` (owner: `TextureUtils`) + `sourceOffChange` ban (no owner file); `stage/__tests__/TextureDestroy.test.ts` (pins the fix)          |
| batch bind-group cache bounded (4096 + graveyard + uid-verify + clear-on-restart); control surface confined to `BatchGroupCacheControl`                                                                                                                                                                                                                                                         | patch drift + behavior: `stage/__tests__/BatchGroupCache.test.ts`; eslint import ban on `getTextureBatchBindGroup`                                                            |
| `BindGroupSystem._hash` time-pruned (30 s sweep / 60 s max-unused)                                                                                                                                                                                                                                                                                                                              | `stage/__tests__/BindGroupHashPrune.test.ts` (also a drift pin)                                                                                                               |
| pixel readback routes through `TextureReadback` (extract-canvas churn)                                                                                                                                                                                                                                                                                                                          | `eslint.config.js` `no-restricted-syntax` (`.extract`, `getPixels`, `generateCanvas` banned; `getPixels` owner: `TextureReadback`), `stage/__tests__/TextureReadback.test.ts` |
| every renderer submit sits in a lint-named owner file and is tallied (`SubmitTally.note()` beside each `renderer.render` + `TextureReadback`'s copy submit; avatar composes counted by `ComposeTally`; `NitroStage.getGpuStats()` assembles the overlay surface — live managed sources counted in place with `sourceTombstones` reported beside them, atlas struct all-zero until `AtlasArena`) | eslint `rendererRender` rule; `stage/__tests__/GpuStats.test.ts` (`GpuStats` type + counter pins + the live/tombstone split)                                                  |
| lease refcount misuse                                                                                                                                                                                                                                                                                                                                                                           | `TextureLease` throws in dev (`TextureLease.test.ts`, `TextureArena.test.ts`)                                                                                                 |
| collection eviction semantics                                                                                                                                                                                                                                                                                                                                                                   | `stage/__tests__/AssetEviction.test.ts`                                                                                                                                       |
| gif downloads store one self-contained frame; the other decoded frames destroyed at decode                                                                                                                                                                                                                                                                                                      | `stage/__tests__/AssetEviction.test.ts`                                                                                                                                       |
| gif URL textures GC-eligible after dereference (kept frame opts into pixi's texture GC)                                                                                                                                                                                                                                                                                                         | `stage/__tests__/AssetEviction.test.ts`                                                                                                                                       |
| restart: replaced device `destroy()`ed; `GetRenderer()` never returns a corpse; per-attempt canvas released; module caches cleared per device; loss callbacks fire; never resumes dead                                                                                                                                                                                                          | `stage/__tests__/GpuRestart.test.ts`, `stage/__tests__/PreviewerService.test.ts` (device-loss case)                                                                           |
| reclaim drains without frames (hidden tab / dead device)                                                                                                                                                                                                                                                                                                                                        | `stage/__tests__/FrameStallPump.test.ts`                                                                                                                                      |
| avatar lease balance across figure churn and dispose                                                                                                                                                                                                                                                                                                                                            | `stage/__tests__/AvatarImageLifecycle.test.ts`, `SharedFullImageCache.test.ts`                                                                                                |
| avatar frame only advances; retired image disposed at swap or dispose                                                                                                                                                                                                                                                                                                                           | `stage/__tests__/AvatarVisualizationSwap.test.ts`                                                                                                                             |
| raster lease swap and signature self-heal                                                                                                                                                                                                                                                                                                                                                       | `stage/__tests__/PlaneRasterizer.test.ts`, `PlaneRasterSignature.test.ts`                                                                                                     |

Keep this file and the eslint rules in sync in the same change, per the root
`CLAUDE.md` rule.
