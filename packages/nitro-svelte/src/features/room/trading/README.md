# Furniture trading

The client opens a trade using the other avatar’s room-object ID. Turbo assigns the trade ID. Both players receive complete trade snapshots through `TradeStateMessage`. Each snapshot identifies both players, the offer revision, the state version, the stage, and each side’s locks, confirmations, and signed furniture items.

Every subsequent request goes through `TradeActionComposer`. An action names the peer, trade ID, displayed revision and a unique request ID. A reply echoes the request ID. The view accepts state only for its authenticated hotel, account, connection and trade. It discards older state versions, and a new review restarts the confirmation countdown. Signed inventory IDs keep wall and floor furniture distinct. The view shows up to nine groups and supports up to 1,500 copies per side. Both offers together must fit the 1 MiB packet limit, including furniture data.

Before sending final consent, Nitro saves the trade and peer IDs in tab storage scoped to the hotel and player. A reconnect or lost response triggers a status request. The client displays the server’s settled result and clears the handle on a terminal reply. The inventory feature receives furniture changes from the ordinary authoritative inventory update.

Trading is enabled by default. Setting `trading.protocol.enabled` to false disables the feature’s subscriptions and transport. Run the server and client from paired releases.

## Review

Run `bun run dev` and open `/scripts/reviews/trading.html` to exercise the view with its simulated trade owner. The room trading and session-handler tests cover wire framing, stale offers, concurrent review, cancellation, and checking a settlement after reconnect.
