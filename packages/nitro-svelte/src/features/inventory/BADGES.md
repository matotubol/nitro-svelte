# Inventory badges

The Inventory domain owns the list, filters, selection and confirmed equipment. It
loads on first opening the badge tab, keeps grants while closed, and resets on
connection changes. Session handlers assemble fragments before replacing the list.
Equipment changes wait for the authoritative selected-badges response, including
rejections. A 15-second unanswered request exposes Retry. An uncertain equip stays
pending until the authoritative read returns; Retry reads equipment and any missing
list, never replays the mutation. Connection reset cancels outstanding deadlines.
Furniture trading keeps the furniture tab active.

## Wire contract

All integers are signed int32; strings use existing EvaWire string encoding.
Headers are the existing production headers, not new custom IDs.

| Direction | Header | Payload |
| --- | --- | --- |
| Client GetBadges | 3616 | empty |
| Server Badges | 1091 | totalFragments, zero-based fragmentNo, count, then (inventory badge ID, badge code, owner count, rarity) per badge |
| Server BadgeReceived | 3402 | inventory badge ID, badge code, owner count, rarity |
| Client GetSelectedBadges | 2316 | target player ID |
| Server HabboUserBadges | 1968 | target player ID, count, then (one-based slot, badge code, owner count, rarity) per equipped badge |
| Client SetActivatedBadges | 2073 | exactly five (one-based slot, badge code) pairs, no count prefix; empty strings clear slots |

The server must return the authoritative HabboUserBadges selection to the caller
after SetActivatedBadges, also for rejected selections. Validate ownership, duplicate
slots/codes and the five-slot bound; persist the whole selection atomically before
publishing. The handler replies directly to the owner. The room outbox broadcasts
to other occupants, excluding the owner so delayed room packets cannot overwrite
a newer acknowledgement.
An empty list is one fragment (1, 0, 0). Rarity IDs: common 0, uncommon 1, rare 2,
epic 3, mythical 4, legendary 5, unique 6.

Rarity belongs to the badge code globally. The server stores sparse overrides in
badge_rarities, independently of player_badges ownership and equipment. A missing
override or explicit rarity 0 sends rarity 0 and owner count 0. For a non-common
override, the server counts distinct owners only up to 1,000: below that threshold
it sends the exact count and global rarity; at or above it, it sends rarity 0 and
count 0 while retaining the override. This applies to inventory, grants and selected
badges for every player. The client treats those fields as authoritative: zeroes
render Common, omit the owner count and disable glow, and incoming refreshes update
the available rarity filters. The client does not recalculate rarity from counts.

Badge images use badge.asset.url from public/config/nitro-config.json, replacing
%badgename% with the encoded code. badge_rarity.uncommon controls whether rarity 1
has its own filter/label/glow. It defaults to false, matching AS3.

## AS3 and XML sources

Sources are under C:/Users/mato/Desktop/habbo-decomp/out:

- inventory/badges/BadgesModel, BadgesView, BadgeGridView, Badge.
- A27/8g and A27/xt: inventory and grant records.
- Q12/N2D and 41W/R23: selected records.
- G5/7v: five fixed slot/code pairs.
- communication/enum/614: rarity IDs, labels, tag colors and uncommon gating.
- window/widgets/BadgeImageWidget and InfoStandUserView.setBadge: one-shot glow.
- The checked-in scripts/layouts/sources/inventory.xml badge branch provides
  dimensions through importInventory.ts; inventoryThumbnail.xml supplies shared tiles.

The badge list uses 200-item pages, case-insensitive localized name/description
search, ACH_ achievement detection and owned rarity options. Page counts use ceiling
division to avoid the original empty extra page at exact multiples of 200.
Search updates live and Escape clears it.

Shared UI uses existing Border, ItemTile, Select, ScrollArea and Button controls.
BadgeImage is shared with the infostand. Its glow follows the AS3 Timer: 31 discrete
16ms ticks, restoring the original artwork at 496ms. The pulse starts after artwork
loads; an image still pending after five seconds loses that request. SVG convolution
uses fractional box kernels: two outer passes, then one inner pass reading the
outer result. Source-atop composition preserves the input alpha. Byte alpha,
FIXED8 strength, FIXED16 blur, easing and the final color-tint matrix follow the
source. Browser filter rasterization can still differ from Flash pixel rounding.
No permanent glow or interval is retained.
Identical infostand data does not restart the pulse; changed player/code/rarity/owner
count does. Hover and keyboard focus replay it and show the source badge details
popup, including rarity and owner count; Escape dismisses the popup. Reduced-motion
preference disables the visual animation.

The development inventory review includes replay and fixed-frame controls. The
separate badge-glow-reference.html review compares browser convolution with pinned
[Flash Player reference captures](https://github.com/ruffle-rs/ruffle/tree/548ea3bade4b4cb9b63fecb533919b3a8c40dd71/tests/tests/swfs/visual/filters).
Its fixture metadata documents provenance and comparison limits.

