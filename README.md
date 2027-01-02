# My FODMAP

A fast, zero-build Progressive Web App (PWA) for looking up FODMAP ratings, tracking personal tolerances, and working offline on iPhone.

**Live app:** https://aabatangle.github.io/my-fodmap/

## Goals

* **Fast, focused lookup:** Tier-first search ranking puts exact and prefix food matches (like `"garlic"`) ahead of foods that only mention a term in swaps, subtypes, or notes.
* **Personal tolerance tracking:** Save per-food overrides (`Safe for me`, `Caution`, `Trigger`, `Untested`), personal notes, custom foods, and JSON backup exports/imports locally in the browser (`localStorage`)—no account or backend required.
* **iPhone-first offline reliability:** Relative paths (`./`), safe-area layout support, custom Home Screen icons, and a service worker (`sw.js`) keep the catalog usable in Airplane Mode or on spotty connections.
* **Simple maintenance:** Static HTML, CSS, JavaScript, and `fodmap.json` with no bundler or build step.

## Install & Use

### Option 1: Install on iPhone (Fastest)

1. Open **https://aabatangle.github.io/my-fodmap/** in Safari (not an in-app browser).
2. Let the page finish loading once so the service worker caches the app shell and `fodmap.json`.
3. Tap **Share** → **Add to Home Screen**, confirm the icon preview, and tap **Add**.
4. Launch **My FODMAP** from your Home Screen.

> **Updating an existing iPhone install:** If an old Home Screen icon or cached build sticks after an update, export a JSON backup first (if you want an extra copy), remove the Home Screen app, clear Safari **Website Data** for `aabatangle.github.io`, reopen the URL in Safari, and re-add it.

### Option 2: Run Locally (Editing or Testing)

Because `fetch()` and service workers require HTTP(S) rather than `file://`, serve the folder over a local web server:

```bash
git clone [https://github.com/aabatangle/my-fodmap.git](https://github.com/aabatangle/my-fodmap.git)
cd my-fodmap
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser.

### Option 3: Host Your Own Copy on GitHub Pages

1. Fork this repository (or create a new repo with these files).
2. Keep relative `./` paths in `manifest.json`, `index.html`, `app.js`, and `sw.js` if hosting under a subdirectory.
3. In GitHub **Settings → Pages**, deploy via GitHub Actions (using `.github/workflows/static.yml`) so the site publishes to `https://<your-username>.github.io/<repo-name>/`.

## Data & Privacy

* **Base catalog (`fodmap.json`):** Shared reference data shipped with the repository.
* **Personal data (`localStorage`):** Overrides, trigger filters, and custom foods stay on your device. Use the app's JSON export/import controls to back up or move your data between devices.

## Project Structure

* `index.html` — App shell, PWA meta tags, and safe-area setup
* `styles.css` — Layout, badges, and responsive styling
* `app.js` — Filtering, tier-first search ranking, overrides, custom foods, backup/restore, and service worker registration
* `sw.js` — Offline caching and cache cleanup
* `manifest.json` — PWA metadata and icon definitions
* `fodmap.json` — Base FODMAP food dataset
* `icons/` — App and Apple touch icons

## Keeping Data Up to Date

* **Automated weekly sync:** [`ts-sz/fodmap-data`](https://github.com/ts-sz/fodmap-data) typically syncs from upstream every Monday at 06:00 UTC. This repository runs `.github/workflows/sync-fodmap.yml` on Mondays at 07:00 UTC (and supports manual runs via **Actions → Sync Upstream FODMAP Data → Run workflow**) to pull, validate, and commit any updates to `fodmap.json`.
* **Offline cache refresh:** Because `sw.js` uses a network-first strategy for `fodmap.json`, opening the app while online generally fetches the latest deployed catalog and refreshes the iPhone offline cache without touching your `localStorage` overrides or custom foods.

## Attribution & Data Sources

* **Machine-readable dataset (`fodmap.json`):** Synced from [`ts-sz/fodmap-data`](https://github.com/ts-sz/fodmap-data) (MIT), which parses and mirrors the food database from [`gut-check/gut-check.github.io`](https://github.com/gut-check/gut-check.github.io) (MIT).
* **FODMAP classifications:** Originate from Monash University FODMAP research and are provided for informational purposes only. Tolerance varies by individual and serving thresholds can change as foods are retested. Consult a registered dietitian or the official Monash University FODMAP app for clinical dietary guidance.
* **Personal data:** Overrides, trigger selections, and custom foods are created locally on your device in `localStorage`.

## License

* **Application code:** MIT License — see [`LICENSE`](./LICENSE) for details.
* **Upstream JSON structure & extraction (`ts-sz/fodmap-data` / `gut-check`):** MIT License. Underlying FODMAP classifications originate from Monash University research and are included for informational reference.
