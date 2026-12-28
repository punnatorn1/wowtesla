# Afterglow

A self-hosted YouTube browser and a separate desktop lab for authorized local video. The Pi serves the static UI and handles discovery. Playback and experiments run on the viewer’s device.

[Architecture and plan](docs/architecture.md) · [Measurements](docs/benchmarks.md) · [ARM64 deployment](docs/deployment.md)

## Develop on NixOS

Use a networked development host with flakes enabled. The first setup resolves dependencies. The initial sandbox could not reach registries or the Nix daemon. Generate and review `flake.lock`, `backend/uv.lock` and `frontend/package-lock.json` on the connected host and commit them before deploying. If using a Git checkout, make the flake visible to Nix by tracking it or using the explicit path below.

```sh
nix develop "path:$PWD"
(cd backend && uv sync)
(cd frontend && npm install)
```

Run the API in the development shell. Set `YOUTUBE_API_KEY` only in the backend process environment. For an interactive Zsh session use a hidden prompt in a subshell.

```zsh
(
  cd backend || exit
  read -rs 'YOUTUBE_API_KEY?YouTube Data API v3 key: '
  echo
  export YOUTUBE_API_KEY
  uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
)
```

Enable YouTube Data API v3 for the key’s project and restrict it to that API. See [Google’s key instructions](https://cloud.google.com/docs/authentication/api-keys-use). The API sends the key in an HTTPS header. No frontend environment variables are required. Without a key, health and the lab remain available and search returns HTTP 503. No .env loader is installed.

In a second development shell, run the UI.

```sh
nix develop "path:$PWD"
cd frontend
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. Press `/` to focus search. Submit a query or choose a topic. The browser keeps one page of results in memory for five minutes to make returning from a watch page inexpensive. A direct watch link can play without the search metadata. Search terms and page tokens are in the address bar. YouTube receives queries through the server. Thumbnails and embedded players contact YouTube directly.

## Verify

From the project root inside the shell, after setup, run these checks.

```sh
(cd backend && uv run python -m unittest discover -v)
(cd frontend && npm test && npm run check && npm run build)
(cd frontend && npm run test:e2e -- --workers=1)
```

Stop any existing Vite process on port 5173 before running Playwright. The tests start their own dev server, stub YouTube search and the IFrame API, and use local FFmpeg fixtures for the lab. The flake sets `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the Nix Chromium executable. Outside Nix, install Playwright Chromium or set this variable to a compatible browser.

For a live check, start both services, open `/api/health` via Vite, then search for a topic, change pages, open an embeddable result and press play in the official player. Confirm controls, keyboard navigation, Back to results and a watch-page reload. Check a narrow touchscreen viewport and a desktop. Use a parked vehicle only. An unavailable embed must stay unavailable. Never route YouTube content into the lab.

The initial offline checks cover the adapter, UI logic and packet reader. Framework integration, live service access, browser rendering and target performance remain unverified. See [measurement scope](docs/benchmarks.md).
