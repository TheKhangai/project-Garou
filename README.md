# FF2FF

Shown to people as FF2FF. The repo, the address, the server, the storage keys and the Health Shortcut keep the first name, Garou: changing those would cut off installed apps and saved data.

Personal muscle, food, weight and strength tracker for iPhone, installed from the browser. No build step and no runtime dependencies. Everything works on the phone alone; an optional free Cloudflare Worker adds sync, automatic Apple Health import and the lock screen widget. How the parts fit together is in [ARCHITECTURE.md](ARCHITECTURE.md).

- `engine.js`: all calculations, exercise list and study list (pure, tested)
- `records.js`, `store.js`: what a valid record is, storage on the phone, sync and backup
- `coach.js`: the AI coach (a free model on the Worker, no key); it explains the engine's numbers and never replaces them
- `rise.js`: the rank ceremony
- `ui.js`, `style.css`, `index.html`: interface
- `server/`: the Worker, [how to deploy it](server/README.md)
- `widget/garou.js`: the Scriptable widget
- `sw.js`: offline use

```bash
node --test                    # all tests, the Worker's too (downloads wrangler on the first run)
python3 -m http.server 8765    # http://localhost:8765
```

Install on an iPhone: open the HTTPS address in Safari, Share, Add to Home Screen.

## How the numbers are made
- **Expenditure**: average logged intake minus the energy in the 28-day weight trend, blended with the Mifflin formula by how certain each is. Constant logging errors cancel out, because the target uses the same log.
- **Energy per kg of weight change**: Forbes/Hall partition from current fat mass (9441 kcal/kg fat, 1816 kcal/kg lean).
- **Sets per muscle**: direct set 1, indirect 0.5, only sets with RIR 4 or less (Pelland et al. 2026).
- **1RM**: from the reps-to-%1RM curves of the Nuzzo et al. meta-regression, separate for presses, leg press and the rest, with reps in reserve added to reps.
- **Rank**: strength (50%) is the percentile of 1RM / bodyweight^(2/3) among drug-tested raw lifters in OpenPowerlifting; muscle (25%) is the gain since the start; steadiness (25%) is sessions and food logs over eight weeks. The cut points and weights are our own.
- **A whole day** (red in the calendar, red wolf): 80% of the session's sets or a planned rest day, 90% of the protein target, and a weigh-in.
- **Own rules, not from a study**: the three daily goals, activity part of the starting guess, exercise-to-muscle table, 7 h sleep line, 5000 step line, 2.5% load step.

## Pictures
`art/` and the icon are other artists' work, chosen by the owner for a personal copy (`art/alpha.webp`: © Wizards of the Coast). Replace them before any public release.
