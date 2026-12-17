# bingo-frontend

React browser client for Real-Time Bingo. Players create or join a game,
mark their card as numbers are called, and claim Bingo. The game updates
live.

It talks to [bingo-backend](https://github.com/lanceshaw25/bingo-backend)
through the same public interface as any other client: the REST API
(`API.md` there) and live game events over STOMP WebSockets
(`EVENTS.md`). Design notes for the whole project are in that repo's
`DEVELOPMENT.md`.

Built with React, TypeScript, and Vite.

## Requirements

-   Node 22+
-   bingo-backend running (by default on <http://localhost:8080>)

## Run

``` bash
npm install
npm run dev       # http://localhost:5173
```

To use a backend somewhere else, set `VITE_BINGO_URL`, either in the
environment or in a `.env.local` file (not committed):

``` bash
VITE_BINGO_URL=http://192.168.1.20:8080 npm run dev
```

The WebSocket address is derived from it (`ws://.../ws`). The backend
must allow the page's origin; see `bingo.web.allowed-origins` in
bingo-backend.

Set it to empty for a build that talks to whatever server the page came
from, as when deployed, where one address serves the page, `/api` and
`/ws`:

``` bash
VITE_BINGO_URL= npm run build
```

bingo-backend's `compose.prod.yaml` runs such a build locally behind
nginx, the way it runs when deployed.

## Playing locally

Each browser keeps its player ID for each game in `localStorage`, so
reloading the page offers **Rejoin**. Tabs in the same browser share
that storage and so are the same player: to play as a second person,
use a private (incognito) window or another browser.

Numbers are called every 5 seconds by default. For a quick game, start
the backend with faster timers:

``` bash
./mvnw spring-boot:run -Dspring-boot.run.arguments="--bingo.call-interval=1s --bingo.last-chance=5s"
```

To watch the STOMP frames, open the browser's developer console and
show the Verbose (debug) level.

## Test, build, and lint

``` bash
npm test          # run the tests once (Vitest)
npm run test:watch
npm run build     # type-check, then bundle into dist/
npm run lint
```

## Layout

| Path | What is there |
|---|---|
| `src/api/` | Types for the API and events, and one function per REST endpoint |
| `src/live/` | Following a game live: the sync rules as a pure reducer (`sync.ts`, tested) and the STOMP connection (`useLiveGame.ts`) |
| `src/game/` | The game screen and its parts: card, called numbers, players, event feed |
| `src/Lobby.tsx`, `src/JoinGame.tsx` | Finding, creating, and joining games |
| `src/session.ts` | What the browser remembers per game: player ID and marks |
