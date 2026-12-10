# Personal Mobility & Stretching Coach

Offline-first PWA: one HTML file, vanilla JS/CSS, no backend, no accounts, no network APIs. All data stays in your browser (localStorage).

## Run
```bash
python3 -m http.server 8765
```
Open http://localhost:8765/ . Opening `index.html` directly (file://) also works, but without install/offline caching.

## Install / offline
Serve over http(s), open once, then use the browser's "Install app" / "Add to Home Screen". The service worker caches everything for offline use.

## Backup
Profile → Export downloads a JSON backup; Import restores it (validated; invalid files are rejected). Clearing browser data erases the app, so export regularly. Reset requires double confirmation.

## Develop
Sources are in `src/`; `node build.js` regenerates `index.html`.

## Notes
- Not medical advice. The app never diagnoses; sharp or worsening pain, neurological symptoms, new weakness or bladder/bowel changes trigger urgent-care guidance and pause routine generation.
- Exercise demos are schematic animated pose illustrations, not video.
- Recommendations are deterministic and rule-based; thresholds and priority decay are heuristic.

## Image credits
27 of the exercises show real photos (start/end positions) from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain (Unlicense). They are bundled in `img/` (resized) so the app stays offline. The remaining exercises use the built-in animated pose illustrations.
