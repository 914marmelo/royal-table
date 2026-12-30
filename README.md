# ROYAL TABLE — Social Casino

A browser-based multiplayer social casino prototype. It uses virtual play coins only; coins have no cash value and cannot be redeemed.

## Included
- Private rooms with 4-digit invite codes (up to 9 players)
- Blackjack: shared round, hit / stand, automatic settlement
- European roulette: red / black and selected straight-up number bets
- Real-time room updates with Socket.IO
- Responsive casino-inspired interface

## Run locally
1. Install Node.js 18 or later.
2. In this folder, run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in a browser.
5. For local testing, open the address in multiple browser tabs.

## Publish online
Deploy this repository as a Node.js web service on a host that supports persistent WebSocket connections (for example, Render).
- Build command: `npm install`
- Start command: `npm start`
- The host should provide `PORT`; the app uses it automatically.
- Share the deployed URL with friends.

## Prototype notes
- Rooms and balances are stored in server memory and reset when the server restarts.
- This is a playable prototype, not a production-grade casino platform.
- Blackjack is currently a simplified shared round: all players receive hands and can act; the dealer resolves after all players stand or reach 21.
- Roulette uses a European wheel (0–36). The interface exposes a small set of number bets plus red/black.
- Add persistent storage, reconnection handling, anti-cheat hardening, and more complete game rules before broader public use.
