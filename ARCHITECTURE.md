# Architecture

One rule: **the engine is pure, everything else plugs into it.** Phone and server import the same `engine.js`, so a number can never differ between the app and the lock screen.

```
Cronometer ┐                      ┌── Scriptable lock screen widget (read only)
OKOK scale ├→ Apple Health → iOS Shortcut ─POST /v1/health→ Worker + D1 ─GET /v1/widget┘
iPhone     ┘                                         ↑↓ POST /v1/sync
                              PWA: ui.js → store.js (phone first, works offline) → engine.js
                                        └→ coach.js → store.js → Worker → Workers AI (free, no key), or Gemini with the user's own key
```

| Part | Job | May import |
|---|---|---|
| `engine.js` | all calculations, exercise and study tables, import parsers. No DOM, storage, clock or network | nothing |
| `records.js` | what a valid record is, which of two wins, records → State. Shared by phone and server | engine |
| `store.js` | state, persistence, sync, backup | engine, records |
| `coach.js` | builds the AI prompt, sends it through the store | engine, store |
| `rise.js` | draws the rank ceremony on a canvas | nothing |
| `passkey.js`, `server/passkey.js` | Face ID sign-up and sign-in, browser half and server half | nothing |
| `server/push.js` | seals and sends a notification (Web Push); what is worth sending is `notices()` in the engine, a cron in the Worker asks it at 8, 14, 17 and 20 o'clock | nothing |
| `Rest` in `server/worker.js` | one alarm per person that rings the phone when a rest is over | nothing |
| `ui.js`, `style.css`, `index.html` | screens only. Never touches localStorage or fetch | engine, store, coach |
| `server/` | Cloudflare Worker + D1 | engine, records |
| `widget/garou.js` | Scriptable script | nothing |
| `shortcut/` | `build.py` writes the Health Shortcut, `Garou.shortcut` is the signed file the app hands out; it carries an iOS 27 automation that runs when Cronometer closes | nothing |

## State (what the engine takes)
```
{ days: { 'YYYY-MM-DD': { kg, fat, waist, arm, chest, thigh, kcal, protein, carbs, oil, steps, sleep } },
  sets: [{ id, date, ex, kg, reps, rir }],          // kg as the lifter writes it, see ex.load
  exercises: { id: {...} },                          // built in + custom
  goals: { exId: kg },                               // only what the user changed
  profile: { sex, born, age, height, goalKg, mode, smithBar, plan, baseline: { exId: { kg, reps } } } | null }
```

## Records (what is stored and synced)
Everything is a small record `{ kind, id, value, at, src? }`; `value: null` means deleted; `at` is ms; `src: 'import'` marks a value from Health or a CSV.
| kind | id | value |
|---|---|---|
| `day` | `2026-12-31:kg` | number. One record per field, so Health and a hand edit of another field never collide |
| `set` | uuid | `{ date, ex, kg, reps, rir, t? }` (`t`: ms when first logged, keeps the order after an edit) |
| `cardio` | `c-…` | `{ date, type: 'treadmill' \| 'stairs', min, speed, incline? }` (speed: km/h, or steps a minute) |
| `custom` | `c-uuid` | exercise |
| `goal` | exId | number |
| `profile` | `me` | profile without `age` (derived from `born`) |

A value typed or deleted by hand always beats an imported one; otherwise the newest `at` wins, per record. The server clamps `at` to its own clock and gives each accepted write a growing `seq`; a client asks for everything after its last `seq`.

## store.js
```
getState()                       // the State above, exercises merged, profile.age filled in
subscribe(fn) -> unsubscribe     // called after any change of state or sync status
put([{ kind, id, value }])       // saves on the phone at once, then syncs in the background. Throws Error(Mongolian text) if the phone is full
importHealth(text) / importCronometer(text) -> { days, count }   // throws Error(Mongolian text)
exportBackup() -> string         // JSON, no tokens or keys
importBackup(text) -> { days, sets }                             // validated, merged, throws Error(Mongolian text)
sync() -> Promise<void>          // safe to call any time
syncStatus() -> { state: 'off' | 'idle' | 'syncing' | 'offline' | 'error', at: ms | null, message, url }
connect(url, token) -> Promise   // checks the token, first full sync
disconnect()
token('ingest' | 'widget') -> Promise<string>   // a new narrow token; the old widget token stops working, the last Shortcut code stays good once more
healthAt() -> ms                 // when Health data last arrived, 0 = never
coach({ system, messages }) -> Promise<string>
deleteServerData() -> Promise
```

## coach.js
```
hasKey(), setKey(key), connectKey(key)           // optional Gemini key, on this phone only; without it or past its quota the Worker answers
briefOf(today), brief(state, today)              // the once-a-day summary
ask(state, messages: [{ role: 'user' | 'model', text }]) -> Promise<string>   // throws Error(Mongolian text)
```

## Going public later
The user id is on every row and every token has a scope, so more users need no data change. Sign-up is a passkey (no email, no password). Still to add then: a full privacy policy, own wolf art, and a native iOS shell (HealthKit, WidgetKit) in place of the Shortcut and Scriptable.
