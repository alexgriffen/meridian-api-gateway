# meridian-api-gateway

> Part of the [Meridian](https://github.com/alexgriffen/meridian) billing & revenue platform — split out as its own repository.

Public-facing REST API. Handles auth, tenant resolution, and request fanout to the other services.

**Type:** service · **Owner:** @platform-api

## Depends on

Imports the following Meridian packages (cross-repo edges):

- [`@meridian/billing-engine`](https://github.com/alexgriffen/meridian-billing-engine)
- [`@meridian/db`](https://github.com/alexgriffen/meridian-db)
- [`@meridian/otel`](https://github.com/alexgriffen/meridian-otel)
- [`@meridian/shared-types`](https://github.com/alexgriffen/meridian-shared-types)

## Development

This repository is consumed as a git submodule of the [`meridian`](https://github.com/alexgriffen/meridian) umbrella repo,
which provides the pnpm workspace, Postgres, migrations, and docker-compose to run it end to end:

```bash
git clone --recurse-submodules https://github.com/alexgriffen/meridian
cd meridian && docker compose up --build
```
