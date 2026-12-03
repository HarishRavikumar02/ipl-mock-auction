# IPL Mock Auction — starter prototype

This is a frontend starter for the custom auction workflow:
- Admin manually enters each franchise's remaining purse, slots, and overseas slots after trades are finalized.
- Admin can lock/unlock the pre-auction setup.
- Preview screens for auctioneer live auction and franchise overview.

## Current limitation
This is a UI prototype only. It is **not yet a production multiplayer auction**: bids, owner accounts, live sync, database persistence, synchronized timer, and deployment are not connected. Those require a Supabase project and secure server-side policies/functions.

## Run locally
1. Install Node.js 20+.
2. Extract this folder.
3. In the folder, run `npm install`.
4. Run `npm run dev`.
5. Open the local URL Vite prints.

## Production implementation next
- Create Supabase project and configure secrets (never expose service-role key in frontend).
- Database schema for auction, franchises, owners, player pool, bids, roster purchases.
- Owner login/invite and franchise-level access policies.
- Server-authoritative bid validation and atomic bid/settlement operations.
- Real-time channels for bid updates and synchronized countdown.
- Admin import of official player list (CSV) and manually configurable team purse/slots.
- Deploy frontend and backend policies, then distribute owner join links.

## Suggested core tables
`auctions`, `franchises`, `franchise_members`, `players`, `bids`, `purchases`, `auction_state`.
