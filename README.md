# Stockholm Football Asteroids — Web

Standalone browser edition of Stockholm Football Asteroids. This repository contains the Vue 3 and TypeScript frontend and the Netlify Function used by the public web version. The Quarkus/PostgreSQL local edition is kept separately in `../stockholm-football-asteroids`; the touch-enabled mobile edition is in `../stockholm-football-asteroids-mobile`.

Live site: https://stockholm-football-asteroids.netlify.app

## Run locally

```sh
npm install --cache .npm-cache
npm run dev
```

The local leaderboard API expects the Quarkus service at `http://localhost:8082`. The deployed Netlify site uses its own `/api/scores` function.

## Build and publish

```sh
npm run build
npx netlify deploy --prod
```

The Netlify build publishes `dist` and the function in `netlify/functions`.
