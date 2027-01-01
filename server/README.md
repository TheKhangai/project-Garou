# Garou server

Cloudflare Worker + D1, free plan, no npm dependencies. It imports `../engine.js` and `../records.js`, so deploy again after changing either.

## Deploy (once, from this folder)
```bash
npx wrangler login
npx wrangler d1 create garou --location apac      # answer no if it offers to edit the config, then put the printed database_id into wrangler.jsonc
npx wrangler d1 execute garou --remote --file schema.sql
npx wrangler secret put VAPID < ../private/vapid.json   # notifications: a P-256 private key as JWK; its public half is PUSH_KEY in ui.js
npx wrangler deploy                               # prints https://garou.<name>.workers.dev
node create-user.mjs --remote                     # prints the user id and the app token, once
```
Enter the address and the token in the app under Тохиргоо. The app then makes the Shortcut and widget tokens itself and walks through adding both.

Lost token: `node create-user.mjs --remote --user <id>`. Later updates: `npx wrangler deploy`.

## Endpoints
`Authorization: Bearer <token>`. Errors are `{ "error": "<Mongolian text>" }`.

| Route | Token | |
|---|---|---|
| `POST /v1/challenge` | none | `{ challenge }`, good once for five minutes |
| `POST /v1/signup` | none | a new passkey -> `{ token }`; with an app token it adds the passkey to that account |
| `POST /v1/signin` | none | a signed challenge -> `{ token }`; the five newest app tokens stay valid |
| `POST /v1/sync` | app | `{ since, offset, changes: [{ kind, id, value, at, src? }] }` -> `{ settled, records, seq, more }`. `settled[i]` is what the server now holds for `changes[i]`, null if invalid. Up to 500 changes, 1 MB |
| `POST /v1/health/<token>` or `/v1/health` | ingest | the Shortcut's plain text -> `{ days, count, changed }` |
| `GET /v1/widget` | widget | the engine's `widget()` for today at the user's own clock (UTC+8 until the phone sends its offset) |
| `POST /v1/tokens?scope=ingest` | app | `{ ingest }` (or `widget`; both without `scope`); the old widget token stops working, the last ingest token stays good until the next one is made |
| `POST /v1/push` | app | a browser's push subscription -> `{ on: true }` once a first message was accepted; a cron then sends what `notices()` finds |
| `POST /v1/rest` | app | `{ sec, next? }` -> a notification after `sec` seconds, from a Durable Object alarm; `sec: 0` calls it off |
| `POST /v1/coach` | app | `{ system, messages: [{ role, content }] }` -> server-sent events as the model writes, on the account's free Workers AI allowance; 429 when it or the person's 15 questions a day are used up |
| `GET /shortcut` | none | the signed Shortcut, as a download |
| `GET /v1/export` | app | a backup file the app can import |
| `DELETE /v1/me` | app | removes the records, tokens and user |

## What the free plan holds (measured 2026-12-31 on a local D1, one year of data per person)
| | Rows read | Rows written |
|---|---|---|
| a set logged | 9 | 4 |
| Health import, nothing new / one value new | 28 / 31 | 0 / 3 |
| widget, first of the day / after a change / unchanged | 18,500 / 1,800 / 2 | 1 / 1 / 0 |

A busy day with a widget is about 55,000 reads, so the 5 million a day carry about 90 such people; without widgets many more. A coach question is about 70 neurons, so the 10,000 a day are about 140 questions for everybody together. `MAX_USERS` and `ASKS` in `worker.js` keep one crowd or one person from using it all. Past that: Workers Paid.

## Rules
- Health fills empty fields and refreshes its own earlier values, but never replaces or brings back what was typed or deleted by hand (`src: 'import'` marks imported records; the order is `beats()` in `../records.js`).
- Otherwise the newest `at` wins, clamped to the server's clock.

## Changing the Shortcut
`python3 shortcut/build.py unsigned.shortcut`, then sign it. On a Mac: `shortcuts sign --mode anyone`. Without one: `curl -F "file=@unsigned.shortcut" https://sign.shortcuty.app/api/v1/sign -o shortcut/Garou.shortcut` (a third party sees the file, so it must never hold a token; the address is asked for while adding it). People who added the old one must add it again.

## Test
`node --test` in the project root. `worker.test.mjs` starts the real Worker with a local D1 in a temporary folder.
