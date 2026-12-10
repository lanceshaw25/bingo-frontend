# bingo-frontend

React browser client for Real-Time Bingo. It talks to
[bingo-backend](https://github.com/lanceshaw25/bingo-backend) through its
REST API and live WebSocket events; see `API.md`, `EVENTS.md`, and
`DEVELOPMENT.md` there.

## Requirements

-   Node 22+

## Run

``` bash
npm install
npm run dev       # http://localhost:5173
```

The backend must be running on <http://localhost:8080>.

## Build

``` bash
npm run build     # type-check, then bundle into dist/
npm run lint
```
