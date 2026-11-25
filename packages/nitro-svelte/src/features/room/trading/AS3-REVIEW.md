# Historical AS3 trading port review

This references the original AS3 wire format. The current Turbo contract is described in [the trading README](README.md).

Reviewed against the supplied `C:/Users/mato/Desktop/habbo-decomp/out` on
2026-09-07. This is a furniture trading implementation, with the client wire
adapter disabled until Turbo supports it. It is not yet complete Flash parity.

## Source coverage

The review follows `inventory/trading/TradingModel.as`, `TradingView.as`, their
incoming-message handling, `inventory/furni/FurniModel.as`,
`inventory/items/GroupItem.as`, `CreditTradingItem.as`, `inventory/ItemPopupCtrl.as`,
the `trading/namescam/` classes, and trading/main, minimized, name-warning and
item-popup XML. The main XML is retained in `scripts/layouts/sources/trading.xml`.

| Area | AS3 behavior and current Nitro result |
| --- | --- |
| Main geometry | 478px body; two 200×200 offers at (17,29) and (263,29); 40×40 thumbnails with 4px spacing; lock container at (45,164), 32×34. Locked artwork is 16×20 and unlocked artwork 22×23, centered without stretching. Trading is composed below inventory; opening it resets the source frame to its 300px minimum. Visible sections have a 7px gap. |
| Locks and animation | `updateUserInterface` swaps static locked/unlocked images. There is no custom lock or furniture tween in `TradingView`. The confirmation timer has three one-second ticks. Nitro uses a deadline to retain the full three seconds and disposes it on reset or invalidation. `GroupItem.removeIntervalProcedure` clears the thumbnail input procedure; its name does not establish an image animation. |
| Thumbnail contents | Native icon dimensions are clipped inside the slot, not scaled to fit. Counts use the existing inventory counter style. Removing an own group removes one actual item ID. Peer/locked items can be inspected but cannot be removed. The invented green acceptance outline was removed. Empty slots and the trade background use the nine asymmetric bitmap pieces of source skin 102, including its native inner shadows; these pieces are not colorized. |
| Grouping | Up to nine groups; additional copies can share a group. Sprite, category, floor/wall and groupability matter. Posters retain their legacy-string variant. Guild furniture compares StringData fields 1–4, ignoring unrelated trailing fields and state. External-image wall furniture is not grouped in trade. |
| Inventory selection | Batch quantity is an integer; at most 1,500 individual items per participant. Already offered, placed, rented and non-tradeable items are excluded. Photos offer only the selected image. Offering does not remove inventory locally. Room placement is blocked during the trade. |
| Item popup | Immediate inspection, 100ms delayed pointer exit; static full furniture snapshot when available, clipped to 180×200, with icon fallback. Poster names, category-10 creation dates and limited serial/series are displayed. Snapshot results are ignored after disposal. Reusable UI ItemTooltip uses source border 0, a 203px body and the original 6×11 arrow. Both offer sides open to the right with a -5px offset, centered vertically without viewport flipping. Theme owns these assets/metrics. The original limited badge artwork is not yet ported. |
| Restrictions | Account restriction text replaces that account's grid; editing/acceptance is gated. Both-account help wording and original external help-link behavior remain an integration detail. |
| Acceptance | No local success or local lock mutation. Server acceptance flags lead into the server confirmation event, countdown, explicit confirmation, then waiting. A one-sided gift warns while still sending acceptance, as AS3 does. Empty exchanges are blocked. Offer or silver changes invalidate locks/countdown. |
| Silver | Original 156×28 arrows, 24×24 currency icon and 22×22 plus/minus atlas states; contributions and combined fee shown separately. Plus is blocked at the fee total or own wallet balance; minus at zero. Values come from server events. The panel appears for a positive fee. Zero-fee Web3 messaging is outside this furniture-only port. |
| Credit value | The two server-reported item/credit totals remain authoritative; credit furniture triggers an orange warning. This is a furniture value display, not a request to transfer the credit wallet. Flash additionally has a config-gated synthetic peer credit-summary tile; Nitro does not yet insert that tile. Warning visibility currently follows actual offered credit value rather than the legacy `trading.warning.enabled` switch. |
| Lifecycle | Room/connection reset clears trade state and timers. Cancel waits for acknowledgement. Completion after a confirm/cancel race still honors the server commit. Completion/cancellation collapses the trading subview and restores normal inventory height/actions. Closing the inventory requests cancellation. Errors use a dismissible alert. |

## Remaining client parity work

These are explicit gaps, not implemented or silently represented by stub packets:

- **Name impersonation warning:** AS3 compares the peer's name with room users
  and friends using defined confusable characters, at most two case deviations
  and two inserted/deleted small punctuation marks. It shows a separate warning
  with matching names, avatar/profile context and continue/cancel. That detector
  and warning window remain to be ported. Account IDs already identify the trade;
  a display name must never identify an account in Turbo.
- **Special item media:** external camera photos need the configured photo/story
  service path; Trax song discs need song metadata and asynchronous title/author
  updates. The popup currently falls back to furniture imagery/name. LTD numbers
  are present, but the original badge widget is not.
- **Legacy credit-summary tile and config:** integrate the decorative credit tile
  without letting it count as an actual offered item or hiding a ninth group.
  Keep warning settings and footer totals consistent with hotel configuration.
- **Inventory presentation:** original category-switch minimization/resume,
  name-warning skin is not reproduced. The item popup skin and arrow now use reusable UI/theme primitives. Trading now uses
  the original inventory subview structure; the separate window and invented Add
  items action have been removed. Category switching awaits the other inventory
  categories, which are not implemented by the furniture inventory feature.
- **Collectibles/NFTs and wired trading:** separate models, slots and services in
  AS3; unsupported here. Do not enable those server paths against these codecs.
  The unrelated unregistered obfuscated `class_1547Message` stub has not been
  assigned a guessed meaning or header.

The furniture review fixture uses sample artwork and a simulated server. It can
verify layout/state transitions but cannot establish live room-engine image
parity, photo-service behavior or a real atomic exchange.

## What Nitro owns

- `nitro-api`: `ITradingItem`, `TradingLimits`, close/open-failure reason enums.
  Existing `RoomTradeModeEnum` already covers disabled/controller/free room modes.
- `nitro-packets`: real parsers/composers, payload types and header registration.
  Trade records have their own parser; they are not inventory-list records.
  The misspelled open-failure class/export was replaced. Signed wall inventory IDs
  remain signed; permissions and acceptance use int32 rather than byte booleans.
- `nitro-svelte`: display, grouping, client affordances, timers, intent dispatch,
  incoming event orchestration, pending/error handling and visit cleanup.

Client gates are useful feedback, **never proof of authorization**. Every request
can be forged or sent without the UI. The renderer does not own trading rules.

## Turbo checks and transaction behavior

### Opening

Authenticate from the connection, resolve the target room object to its account,
and check both are actual eligible users in the same live room. Reject self,
bots/pets/spectators, unavailable targets and a second trade for either account.
Enforce hotel trading configuration, room trade mode and relevant controller
rights, account trading permissions, locks/bans and any hotel eligibility policy.
The client avatar-menu visibility is not authorization. Reserve both participants
atomically so simultaneous open requests cannot create overlapping trades.

### Every add/remove, including bulk adds

1. Confirm the authenticated account is a participant in the current trade and
   the command is legal in its current phase; the sender does not supply its own
   trusted participant ID.
2. Validate payload length and integer IDs. Convert signed floor/wall inventory
   IDs according to the agreed protocol, preserving the furniture type; do not
   confuse account ID, room object ID, inventory ID and room-item reference.
3. Load every actual item. Verify current ownership, inventory availability,
   tradability, rental/expiry restrictions and any locked/bound status. It must
   not be placed, sold, recycled, redeemed, reserved by another transaction or
   offered twice. Removal must reference the sender's own offer.
4. Enforce **1,500 individual items and nine display groups per participant**
   after the change. Compute grouping from trusted item data, including poster,
   guild and external-image variants. Stack count is not slot count. A hotel may
   enforce a lower limit; the present client contracts do not negotiate limits.
5. Validate the whole batch before applying it, reserve items against concurrent
   mutations, clear both acceptances/confirmations, and broadcast canonical offers
   and totals to both players. Never copy client-supplied groupability or values.

### Values and silver

Calculate credit-furniture values from trusted server definitions and item data,
using checked arithmetic. Calculate any fee on the server. A contribution must be
nonnegative, within the participant's available silver, and must not exceed the
remaining required fee. Reserve that balance against other spending. Any change
to items, fee or contributions invalidates acceptance of the previous snapshot.
Before accepting, require a nonempty exchange and a fully covered fee if applicable.
One-sided gifts are allowed by AS3; the warning is not a separate server permission.

### Acceptance and commit

Maintain a server trade ID and monotonically increasing offer revision internally.
Accept and confirm must apply only to the current immutable offer snapshot. Both
participants must first accept; then the server sends the confirmation transition.
Do not trust the client's countdown or its phase. If the three-second review delay
is a hotel requirement, enforce the earliest confirmation time on the server too.
For legacy wire compatibility, reject phase-invalid packets and serialize events;
an explicit wire trade ID/revision would require a coordinated codec change.

When both confirm, lock trade, items and balances in a consistent order. Revalidate
ownership, reservations, availability, permissions, limits and balances, then
transfer **all** items and charge the fee in one database transaction. Never send
completion before commit. Use idempotency so duplicate confirms, retries, crashes
or concurrent cancels cannot transfer twice. Preserve stuff data, LTD identity,
photo/song metadata and item identity. On failure, roll back the whole operation
and release reservations. A cancel racing an already committed trade must return
the committed outcome; it must not pretend to undo that transaction.

### Cleanup and client synchronization

Cancel on departure, disconnect, timeout or other invalidation according to server
policy, and release all item/balance/participant reservations. Notify the surviving
participant. Order offer/accept/confirmation/close events consistently for both
players and do not replay old events into a later trade. The legacy payload has
no trade ID, so client visit tokens alone cannot distinguish every same-room replay.
After commit, publish canonical inventory removals/additions and wallet updates;
the completed event itself is not an inventory mutation. Reconnect must restore
truth from persistent inventory/balances rather than resurrect a stale UI trade.
Rate-limit malformed and repeated commands and retain an audit record of the
participants, item IDs, values, revisions and final outcome.

### Server acceptance tests before enabling the adapter

| Case | Required outcome |
| --- | --- |
| Ninth/tenth unique group; 1,500/1,501 copies | Boundary allowed; excess rejected without partial mutation. |
| Poster variants, guild fields, unique photos | Server grouping matches the client display and never hides offered items. |
| Duplicate IDs, mixed-validity bulk request, nonowned/placed/rented item | Reject the batch; no partial reserve or offer. |
| Place/sell/redeem while offered; two simultaneous trades | Reservations prevent double use; one consistent winner. |
| Forged user/room target, self, wrong room, missing rights | Reject from server state regardless of UI. |
| Negative/overflow amount, depleted wallet, fee already covered | No overcharge or overspend; canonical balance retained. |
| Mutation after acceptance or during countdown | Both locks and confirmations invalidated; old confirmation cannot commit. |
| Confirm before phase/delay, duplicate confirm, out-of-order command | No premature or repeated transfer. |
| Cancel/disconnect versus final confirm | Exactly one final outcome; no lost/duplicated furniture or leaked reservation. |
| Database failure or process crash during exchange | All-or-nothing persistence and recoverable, idempotent result. |
| Reconnect or immediate next trade with delayed events | No stale offer/close/completion contaminates the new session. |

Turbo now implements the furniture protocol, and the adapter is enabled by
default. Set boolean `trading.protocol.enabled: false` to disable it. The server
uses custody-version checks instead of reserving offered furniture: a concurrent
placement, consume or transfer wins or causes the entire settlement to roll back.
The three-second review countdown remains client UX. Silver fees, wallet exchange
and moderator trade-lock packets are not part of this furniture implementation.
