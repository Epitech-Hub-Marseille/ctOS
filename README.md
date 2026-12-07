# ctOS console

React console to monitor and control devices (Buddy robots and others), including live camera feeds.
Stack: React, Vite, Tailwind CSS and shadcn/ui, styled after my.epitech.eu.
It talks to [ctos-server](../ctos-server) through the API described in [ctos-api-contract](../ctos-api-contract).

    cp .env.example .env     # set LOCAL_USERS and, if used, the directory settings
    docker compose up -d --build
    # http://localhost:8080

For https on a local network see the manual, section "https on a local network".

Development without Docker: run `ctos-server` (`npm run dev`), then `npm install && npm run dev` here. Vite proxies `/api` to port 8080.

    npm test
    npm run build

The manual (sign-in setup, enrollment, connecting a device) is in [docs/MANUAL.md](docs/MANUAL.md).
