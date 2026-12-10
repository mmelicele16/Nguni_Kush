# Hosted client demo

A way to put the simulated storefront, checkout and delivery tracking online so the client can review it from a link. **It is synthetic only**: no payment processor, courier, address or real customer data is connected, and the regulated commercial gate stays fail-closed.

Do **not** point this at `ngunikush.co.za`. That is the client's existing site; use a separate address (for example `demo.ngunikush.co.za`, or the host's own `*.up.railway.app` / `*.fly.dev` address).

## How it is switched on (fail closed)

`src/server/runtime-mode.ts` is the single check for whether the local sign-in, simulation and management surfaces may run. They run when:

- `NODE_ENV=development` (`next dev`, the normal local mode), or
- the process is a production build **and** `NGUNI_KUSH_CLIENT_DEMO` is exactly `enabled` **and** `NGUNI_KUSH_DB_PATH` names a real file (not `:memory:`).

Anything else (unset, `true`, `1`, `ENABLED`) leaves every one of those routes returning 404, as before. First-run administrator bootstrap (`/api/dev/auth/bootstrap`) stays development-only: a public demo can never be claimed by the first visitor.

The same-origin and `Secure` cookie checks read `X-Forwarded-Proto` / `X-Forwarded-Host` **only** in this demo mode, because the host's proxy terminates HTTPS. Local development ignores those headers.

## What is deployed

The `Dockerfile` builds the app and runs `scripts/demo-start.mjs`, which:

1. refuses to start unless the opt-in, a persistent `NGUNI_KUSH_DB_PATH` / `NGUNI_KUSH_MEDIA_PATH` and both demo passwords are present;
2. applies the forward-only migrations and the labelled synthetic seed (catalogue, four branch placeholders);
3. creates two accounts if they do not exist (it never overwrites an existing password):
   - `demo-customer` (role `customer-preview`): browse, basket, simulated checkout, own orders;
   - `demo-reviewer` (role `head-office-reviewer`): review simulated payments and advance simulated deliveries;
4. starts `next start` on `$PORT` (default 3000) with `X-Robots-Tag: noindex, nofollow`.

Usernames can be changed with `DEMO_CUSTOMER_USERNAME` / `DEMO_REVIEWER_USERNAME`.

## Container image

A GitHub Action (`.github/workflows/demo-image.yml`) builds the `Dockerfile` on each push to `feature/client-demo-hosting` and publishes `ghcr.io/<owner>/nguni-kush-demo:latest`. The image contains code only; the host supplies the passwords at run time. Any host that can run a container image can use it.

## Settings on the host

| Setting | Value |
| --- | --- |
| Persistent volume | mounted at `/data` (holds the SQLite file and uploaded synthetic media) |
| `DEMO_CUSTOMER_PASSWORD` | 14+ characters, chosen by the project owner |
| `DEMO_REVIEWER_PASSWORD` | 14+ characters, chosen by the project owner |
| `NGUNI_KUSH_CLIENT_DEMO`, `NGUNI_KUSH_DB_PATH`, `NGUNI_KUSH_MEDIA_PATH` | set in the `Dockerfile`; change only if the volume path differs |

Keep the passwords in the host's secret store. They are not in the repository or the image.

## Running one instance

SQLite lives on one disk, so run **exactly one instance** with the volume attached. Do not scale horizontally. Back up `/data` before a client session if the data matters.

## Limits (be upfront with the client)

- It is a demonstration: prices are coins, stock and branches are placeholders, and everything is labelled as such in the UI.
- Anyone who has the link can see the storefront; only the two accounts can check out or review. Share the passwords only with the intended reviewers.
- Login throttling is the local, per-username limiter, not a production control. Do not reuse these passwords anywhere else.
- This is not production identity, and nothing here approves enabling cannabis-related commerce. That remains behind the documented regulated gate.

## Checks that were run

Production build with the flag, served locally behind simulated HTTPS-proxy headers: sign-in succeeds with `Secure` cookies; a customer completed a simulated checkout; the reviewer advanced the delivery; bootstrap returned 404; GET API routes are not frozen at build time. The `Dockerfile` itself could not be built on the development machine (Docker is not installed), so the first hosted deploy is its first real test.
