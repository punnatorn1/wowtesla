# Afterglow architecture and implementation plan

## Baseline and choices

The starting directory contained no application, package manifests, tests or usable Git metadata. The inspected host runs NixOS 26.05 on x86-64 with Node 24 and Python 3.13. ARM64 remains a separate target.

- `flake.nix` supplies the same development tools on x86_64-linux and aarch64-linux.
- `frontend/` contains a SvelteKit client built with TypeScript, Tailwind and adapter-static. The SPA fallback allows deep links to arbitrary video IDs. JavaScript is required. Node runs only during development and build.
- `backend/` contains a uv project with one FastAPI worker. Its only external integration is YouTube Data API v3. There is no database, account system, server media pipeline or persistent search history.
- `deploy/` contains Nginx and systemd examples. Nginx serves the build and proxies same-origin /api/ requests. Vite mirrors that split in development.
- `docs/` records deployment, test boundaries and measurements.

## Data paths

1. A submitted query or topic opens `/?q=…&page=…`. FastAPI validates it and calls [search.list](https://developers.google.com/youtube/v3/docs/search/list) for embeddable videos. Return only video ID, title, channel, publication time, thumbnail and opaque navigation tokens. One call per page keeps requests bounded. Duration and view counts would need an additional lookup. Never return the key or upstream error body. Queries can appear in browser history.
2. `/watch/[id]` loads the [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) only on demand. The browser connects to YouTube directly for playback. Keep the frame visible, preserve controls, attribution, origin and referrer, and require user interaction. Surface failures. Never extract streams, emulate vehicle state or bypass playback restrictions. A web page cannot reliably detect motion. Use only when safely parked in a vehicle. See [YouTube player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality).
3. `/lab` is an independent desktop experiment. A user picks an authorized local file. No upload or remote URL input. For common containers, let the browser demux and synchronize tracks, route audio through Web Audio and draw presented frames on Canvas. For an explicit VideoDecoder path, read a narrow video-only IVF subset incrementally. This avoids a general-purpose container library. Measure frame cadence separately from system CPU and process memory.

## Delivery order and acceptance checks

1. Inspect tools and document the architecture and test boundaries.
2. Set up Nix, uv, FastAPI, SvelteKit, Tailwind and a same-origin health check.
3. Add search, result metadata, token navigation and loading, empty, failure and retry states. Verify request shaping and sanitized failures with mock responses.
4. Add the watch route. Test the journey from search through pagination to playback and back with a stub player. Separately check live search and an allowed embed on a configured host.
5. Add the desktop lab. Check header parsing, timestamps, frame disposal and cleanup. Validate representative files in a desktop browser.
6. Measure local workloads and record their scope. Repeat browser and server measurements on target hardware before making capacity claims.
7. Document the ARM64 build, runtime settings, reverse proxy, service, validation and rollback. Deployment requires separate authorization.
