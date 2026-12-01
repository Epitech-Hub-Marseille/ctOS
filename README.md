# ctOS console

Web console to monitor and control a fleet of devices (Buddy robots, rovers) through the
[ctos-api-contract](../ctos-api-contract) REST and WebSocket API.

Stack: React, Vite, TypeScript, Mantine. The backend side of the contract is an Express reference server in the contract repo.

## Run

    # terminal 1: reference server with simulated devices
    cd ../ctos-api-contract && npm install && npm run build && npm run mock

    # terminal 2: console
    npm install
    npm run dev

Open the console and connect with `http://localhost:8080` and the token `dev-token`.

    npm test          # unit tests
    npm run build     # type check and production build

## How it works

- Control forms are generated from the actions a device advertises (`/capabilities`), so a new protocol does not need new screens.
- Orders (speak, set mood, move) are tracked until they finish. Direct control (drive pad) streams over the WebSocket every 100 ms and is not recorded.
- The WebSocket reconnects with backoff and re-subscribes. Commands fall back to REST when the socket is down. Direct control is dropped in that case on purpose.

## Design

Layout and Mantine styling follow my.epitech.eu (blue brand color, 8px radius, side navigation). The top bar, resource tables and status pills follow the Azure portal.
Dark panels, cyan profiler-style tags, corner brackets and button hints follow the ctOS interface in Watch Dogs. Styles live in `src/styles.css`.

The token is stored in `localStorage`. This is acceptable for a development console, a production deployment should use a short-lived session instead.
