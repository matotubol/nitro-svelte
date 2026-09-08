# Room trading

Furniture trading ported from `TradingModel.as` and `TradingView.as` under
`C:/Users/mato/Desktop/habbo-decomp/out/scripts/scripts/com/sulake/habbo/inventory/trading/`.
The original XML is checked in at `scripts/layouts/sources/trading.xml`;
`importTrading.ts` generates its geometry. Both lock PNGs come from that
decompilation's images directory.

Trading is an inventory subview, composed by `app/features/InventoryFeature.svelte`.
It uses the original skin-102 shadows and native lock artwork. It has no separate
window or Add items button.

The player can offer inventory furniture in quantities, remove a copy, lock or
modify an offer, review it for three seconds, confirm, and cancel. Offers, locks,
item/credit totals, silver contributions, restrictions and completion belong to
the server. Pending commands never remove inventory or invent a successful
exchange. State and timers expire with the room visit, including reconnects.

## Package ownership and Turbo integration

- `nitro-api`: `ITradingItem`, `TradingLimits` (nine groups / 1,500 items),
  `TradingOpenFailureReason` and `TradingCloseReason`.
- `nitro-packets`: AS3 incoming parsers, outgoing composers and payload shapes.
  The misspelled `TradeOpenFailedEventPaserMessage` is replaced throughout exports
  and the registry by `TradingOpenFailedEventMessage`.
- `nitro-svelte`: window phases, three-second countdown, inventory integration,
  command actions and Room session handlers.

The adapter in Room's `handlers/trading.handler.svelte.ts` is session-owned, so
closing inventory does not unsubscribe. Turbo furniture trading is **enabled by
default**. The boolean config `trading.protocol.enabled: false` disables the
adapter. The avatar menu already provides the Trade button and sends the selected
user's room object ID. While disabled, that action opens an unavailable message
and emits no trading packet.

OpenTrading uses the target room object ID; participants use account IDs. Both
add and remove use signed inventory item IDs. A trade item's separate
`roomItemId` is its room-object reference. The codecs preserve negative wall
inventory IDs. Permissions/acceptance are int32 fields, not byte booleans.
The trade furniture record differs from the inventory record: groupable precedes
stuff data; creation day/month/year follow it; only floor items have the extra int.

The adapter normalizes participant order, checks the room and connection epoch,
and retains `trading.visitToken` for updates. Room resets invalidate that token.
The legacy wire protocol has no trade-session identifier: Turbo must serialize
trade responses and avoid replaying old events into a new trade. Inventory
ownership changes remain with the existing inventory update handlers.

Codecs validate list lengths, duplicate IDs and offer totals. The adapter checks
the nine-group display limit after applying photo grouping rules. Server updates
use `applyOpen`, `applyOffers`, `applyAccepted`, `applyConfirmation`,
`applyRestriction`, `applySilver`, `applyCompleted`, `applyClosed` and
`rejectCommand`. The injectable `attachTransport` seam exists for the isolated
review; its callback returns whether an intent was queued and must deliver
responses asynchronously. Its disposer resets the trade.

## Review

Run `bun run dev`, then open `/scripts/reviews/trading.html`. The isolated
fixture uses a simulated server and never connects a game socket. Exercise
inventory offers, peer acceptance, the countdown, confirmation, restrictions,
fees, cancellation and room reset. The inventory host is lazy-loaded by FeatureHost and composes the Room-owned trading view.

See [the AS3 review and Turbo checklist](./AS3-REVIEW.md) for corrected UI details,
remaining parity gaps, server authority, limits and server acceptance tests.
Turbo's `Turbo.Tests/Trading` covers its database migration, permission checks,
packet records, offer limits, concurrent sessions, cancellation and atomic item
transfers. Furniture trading has no silver fee or wallet exchange in Turbo.
