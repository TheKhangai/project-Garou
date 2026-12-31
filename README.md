# project-Garou

Personal muscle, food and weight tracker. A static PWA: no server, no build step, no dependencies. Data stays in the phone's `localStorage`.

- `engine.js`: all calculations, exercise list and study list (pure, tested)
- `app.js`, `style.css`, `index.html`: interface
- `sw.js`: offline use

```bash
node --test                    # engine tests
python3 -m http.server 8765    # http://localhost:8765
```

Installing on an iPhone needs an HTTPS address: open it in Safari, Share, Add to Home Screen.

## How the numbers are made
- **Expenditure**: average logged intake minus the energy in the 28-day weight trend, blended with the Mifflin formula by how certain each is. Constant logging errors cancel out, because the target uses the same log.
- **Energy per kg of weight change**: Forbes/Hall partition from current fat mass (9441 kcal/kg fat, 1816 kcal/kg lean).
- **Sets per muscle**: direct set 1, indirect 0.5, only sets with RIR 4 or less (Pelland et al. 2026).
- **1RM**: Epley, with reps in reserve added to reps.
- **Own rules, not from a study**: activity part of the starting guess, exercise-to-muscle table, 7 h sleep line, 5000 step line, 2.5% load step.
