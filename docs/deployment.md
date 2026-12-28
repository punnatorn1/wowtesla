# Raspberry Pi production guide

Target a trusted private network and a 64-bit Linux installation with systemd, Nginx, uv and a system Python 3.12–3.14. Confirm `uname -m` reports `aarch64`. Provision a trusted HTTPS certificate and DNS name. The desktop lab needs a secure origin for [VideoDecoder](https://developer.mozilla.org/en-US/docs/Web/API/VideoDecoder). The example uses standard Linux paths. On NixOS configure the equivalent service and virtual host declaratively, using store paths for binaries and keeping secrets outside the store.

## Prepare a release

1. On a connected development machine follow the README, review and commit all three lockfiles, then run the test suite. Build with `cd frontend && npm ci && npm run check && npm run build`. The [SvelteKit SPA](https://svelte.dev/docs/kit/single-page-apps) output can be built on x86-64.
2. Create an unprivileged system user and group named `afterglow` without login access. As a release owner, create a fresh directory such as `/srv/afterglow/releases/r1` on the Pi. Copy only `frontend/build/`, `backend/app/` excluding bytecode, `backend/pyproject.toml` and `backend/uv.lock` with their relative paths intact. Keep the service user read-only on releases and allow Nginx to traverse the parent directories and read only static files. No Node, FFmpeg or browser is needed on the server.
3. On the Pi, inside the new release’s backend directory, run `uv sync --locked --no-dev --no-managed-python --python /usr/bin/python3`. Build the virtual environment in place. A copied x86 virtual environment or a Python installation under a private home directory will fail. Check the installed imports with `.venv/bin/python -c 'import app.main'`.
4. Create a root-owned, mode 0600 file at `/etc/afterglow/api.env` with one assignment of the form `YOUTUBE_API_KEY=<server key>`. Supply the value locally. Keep it out of the static build, repository, shell history and logs. Restrict the key to YouTube Data API v3 and the server’s egress IP when practical.
5. Point `/srv/afterglow/current` at the release directory. Install [the unit](../deploy/afterglow.service) under `/etc/systemd/system/`. Run `systemctl daemon-reload` and `systemctl enable --now afterglow.service` as the administrator. Verify `curl -fsS http://127.0.0.1:8000/api/health`. A successful response verifies the worker only.

## Serve the UI

Adapt [nginx.conf](../deploy/nginx.conf) to your DNS name, certificate paths and trusted subnet. Include it once in the Nginx http context with the system’s MIME types loaded. Keep the API bound to loopback. The [proxy_pass directive](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) preserves the /api prefix. The SPA fallback serves deep links. Preserve the origin referrer for the YouTube player. Limit requests and restrict network access. Anyone with access can spend the shared search quota. The sample has no user authentication and is unsuitable for direct public exposure.

Run `nginx -t` before reloading Nginx. Check the following from an allowed client using your actual hostname.

```sh
curl -fsS https://media.example.org/api/health
curl -fsSI https://media.example.org/lab
curl -fsSI https://media.example.org/watch/aB3456789_-
```

Run the live checks in the README. Observe the worker under repeated requests with `systemctl status afterglow` and `journalctl -u afterglow`. A 503 can indicate missing configuration, API access or quota. A 429 can indicate the per-client proxy limit. A 502 can indicate an unavailable worker or upstream service. A 504 can indicate an upstream timeout.

## Upgrade or roll back

Prepare a fresh release and virtual environment alongside the current one. Record the previous symlink target. Switch the symlink atomically using a temporary symlink and `mv -T` on the same filesystem, restart the service and repeat the checks. On failure switch back, restart and verify again. Keep the previous build until validation is complete. Reload Nginx only for validated configuration changes. No database migration is needed.
