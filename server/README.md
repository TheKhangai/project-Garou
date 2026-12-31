# Garou server

Cloudflare Worker + D1, free plan, no npm dependencies. It imports `../engine.js` and `../records.js`, so deploy again after changing either.

## Deploy (once, from this folder)
```bash
npx wrangler login
npx wrangler d1 create garou --location apac      # answer no if it offers to edit the config, then put the printed database_id into wrangler.jsonc
npx wrangler d1 execute garou --remote --file schema.sql
npx wrangler deploy                               # prints https://garou.<name>.workers.dev
node create-user.mjs --remote                     # prints the user id and the app token, once
```
Enter the address and the token in the app under Тохиргоо. The app then makes the Shortcut and widget tokens itself.

Lost token: `node create-user.mjs --remote --user <id>`. Later updates: `npx wrangler deploy`.

## Endpoints
`Authorization: Bearer <token>`. Errors are `{ "error": "<Mongolian text>" }`.

| Route | Token | |
|---|---|---|
| `POST /v1/sync` | app | `{ since, offset, changes: [{ kind, id, value, at, src? }] }` -> `{ settled, records, seq, more }`. `settled[i]` is what the server now holds for `changes[i]`, null if invalid. Up to 500 changes, 1 MB |
| `POST /v1/health` | ingest | the Shortcut's plain text -> `{ days, count, changed }` |
| `GET /v1/widget` | widget | the engine's `widget()` for today at the user's own clock (UTC+8 until the phone sends its offset) |
| `POST /v1/tokens` | app | `{ ingest, widget }`, the old pair stops working |
| `GET /v1/export` | app | a backup file the app can import |
| `DELETE /v1/me` | app | removes the records, tokens and user |

## Rules
- Health fills empty fields and refreshes its own earlier values, but never replaces or brings back what was typed or deleted by hand (`src: 'import'` marks imported records; the order is `beats()` in `../records.js`).
- Otherwise the newest `at` wins, clamped to the server's clock.

## Test
`node --test` in the project root. `worker.test.mjs` starts the real Worker with a local D1 in a temporary folder.
