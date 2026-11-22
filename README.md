# Sight Time

<img src="design/branding/sight-time-logo-concept-v4.png" alt="Sight Time logo" width="400">

**Make time visible.** Sight Time helps kids see how much website time they have left and gives families a clear point to move on to the next activity.

A TypeScript monorepo for a Manifest V3 Chrome extension, a Cloudflare Workers + D1 API, and a React parent dashboard served by the same Worker.

The extension enforces local daily domain limits with a parent PIN. A paired browser downloads parent-managed rules and daily extra-time grants and uploads aggregate usage. Media playback counts in background tabs; paused media pauses the timer. Removing a paired extension can produce a dashboard alert.

## Requirements and quick start

- Node.js 22.23+ and pnpm 12.22.0 (the package manager is pinned).
- Python 3 for generating icons, ZIP packaging, and package verification; no Python packages needed.
- A personal Chrome/ChromeOS 127+ browser for extension testing.
- A Cloudflare account for remote D1 and deployment; Google OAuth clients for live authentication.

```sh
git clone https://github.com/irlevesque/sight-time.git
cd sight-time
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm build
pnpm package
```

`pnpm build` builds dashboard assets first, then the extension, then performs a Worker deployment dry run. `pnpm package` builds and validates `extension/dist.zip`. Builds work with configuration placeholders; sign-in deliberately stays unavailable until configured.

Use separate terminals for development:

```sh
pnpm --filter worker db:local
pnpm dev:worker                 # API and built dashboard: http://localhost:8787
pnpm dev                       # React + /api proxy: http://localhost:5173
pnpm dev:extension             # extension Vite development build
```

For a production-like extension, run `pnpm --filter extension build` and load `extension/dist/` as an unpacked extension on a desktop Chrome development profile. Refresh open website tabs after installing or rebuilding content scripts. A supervised Chromebook may require a Store-distributed build; see device policy notes below.

The local Worker uses its local D1 database by default. It does not use your remote family records. The dashboard can be served directly by Wrangler after a dashboard build. `/privacy.html` is a generated static asset; Cloudflare may redirect it to `/privacy` as its canonical URL.

## Configuration to finish later

No OAuth secrets or production tokens belong in this repository. Client IDs, extension IDs, Worker URLs, and D1 database IDs are public configuration values.

| Location                                       | Configure                                                                                                                                                                   |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dashboard/.env.local`                         | `VITE_GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com`                                                                                                       |
| `worker/wrangler.toml` → `[vars]`              | `GOOGLE_CLIENT_ID`: same web client ID; `GOOGLE_EXTENSION_CLIENT_ID`: Chrome extension client ID; `APP_ORIGIN`: exact dashboard origin, without a trailing slash.           |
| `extension/manifest.json` → `oauth2.client_id` | Chrome extension client ID targeting the stable Store extension ID.                                                                                                         |
| Extension → Parent settings → API address      | Your Worker origin, e.g. `https://YOUR-WORKER.workers.dev`. Local development accepts `http://localhost:8787`. Default is intentionally `https://CONFIGURE-WORKER.example`. |
| `PRIVACY_POLICY.md`                            | Replace `CONFIGURE_OPERATOR_NAME` and `CONFIGURE_SUPPORT_EMAIL`, then rebuild the dashboard to regenerate the public policy.                                                |
| Store developer console                        | Public privacy URL, developer identity, support email/URL, screenshots, declarations, and review instructions from `STORE_LISTING.md`.                                      |

Copy `dashboard/.env.example` to `dashboard/.env.local` to start. Google client IDs are build-time values in the SPA, so rebuild after changing them. Wrangler's Google values apply to the API. The extension API address is saved from its options page rather than embedded in its manifest.

### Google OAuth setup

1. Create a Google Cloud project and configure its OAuth consent screen for the appropriate audience. Add test users while the app is in testing.
2. Create a **Web application** client. Add your dashboard's exact origin to authorized JavaScript origins and `https://YOUR-WORKER.workers.dev/login` to authorized redirect URIs. For Vite development add `http://localhost:5173` and `http://localhost:5173/login`; add port 8787 equivalents if testing the built SPA directly through Wrangler.
3. Set that web client ID in both the dashboard environment and Worker vars. The dashboard uses the planned implicit redirect flow, one-use random state, a ten-minute callback window, and expiring session-only tokens. The API verifies token audience, expiry, verified email, and identity with Google's tokeninfo endpoint. A 401 clears the dashboard session and returns it to sign-in.
4. Upload an initial extension package to the Chrome Web Store developer console to obtain its stable extension ID. Create a **Chrome extension** OAuth client targeting that ID. Put its client ID in the manifest and the Worker's `GOOGLE_EXTENSION_CLIENT_ID`. Rebuild and upload the final package. Desktop unpacked builds need a stable development extension ID with a matching OAuth client if testing `chrome.identity`.
5. The options page's Google sign-in verifies the current Chrome identity. Pairing is a separate operation and is what connects a child's browser to the parent's dashboard. The child's Chrome account need not be the parent's Google account. No device credential is issued just for signing in as a parent.

Reference: [Google browser OAuth flow](https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow), [Chrome identity API](https://developer.chrome.com/docs/extensions/reference/api/identity). Consider migrating the dashboard to Google's authorization-code flow before a broad public release; the current flow follows this project's supplied plan.

### D1 and deployment

The requested database was created and its schema applied remotely during implementation:

- Database: `site-time-limiter`
- Binding: `DB`
- Database ID: `380c0483-c87d-4de5-8f75-93e0325e198b`

This ID is in `worker/wrangler.toml`. If deploying from another Cloudflare account, create your own database and replace the ID:

```sh
pnpm --filter worker exec wrangler d1 create site-time-limiter
pnpm --filter worker exec wrangler d1 execute DB --remote --file src/db/schema.sql
```

The schema uses `IF NOT EXISTS` for initial setup. It is not a migration mechanism for changing existing table definitions. Back up populated databases and use versioned migrations for future schema changes.

After configuring the Google IDs, public origin, and policy contact details:

```sh
pnpm build
pnpm --filter worker deploy
```

Wrangler serves `/api/*` and `/uninstall` through Hono and the dashboard through the `ASSETS` binding. SPA navigation routes fall back to `index.html`; API errors return JSON. The policy is bundled at `/privacy.html`. A first deployment can establish the workers.dev URL; update `APP_ORIGIN` and Google redirect registrations to that exact URL before using sign-in. This implementation created the D1 database but did not publish a Worker or submit a Store listing.

Reference: [Cloudflare asset binding](https://developers.cloudflare.com/workers/static-assets/binding/) and [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/).

## Pairing and everyday use

1. Install the extension. Open **Parent settings**, create and confirm a 4–12 digit PIN, add local site rules, and save settings.
2. To pair, save your Worker API address in Parent settings. Sign into the dashboard as the parent, select **Pair a device**, and enter the six-character code and device name in the extension within five minutes.
3. Pairing issues a random per-device API credential. Once paired, the dashboard controls site rules; local rule editing is disabled. An initial sync imports the dashboard's rules (a new device starts with no cloud rules).
4. Add websites and save their daily minutes from the dashboard's device page. The extension syncs about every five minutes, or immediately via **Sync now** in unlocked Parent settings. Overrides arrive on the same schedule.
5. Use **Disconnect dashboard** in unlocked Parent settings to clear local pairing credentials and reconnect if needed. Local rules and usage remain. Delete the old device in the dashboard to erase its cloud records and revoke the previous credential.

The popup shows today's aggregate minutes and progress for each configured site. Match rules include subdomains; a more specific configured subdomain wins. `www.` is normalized away. Overlapping tabs on the same rule share wall-clock usage rather than charging twice. The tracker samples once per second and reports/checks with the service worker every ten seconds; very short visits may not be persisted before navigation. Machine suspension gaps are discarded. Enforcement uses the last successful rule sync while offline.

## Data and security model

- Local extension storage holds the PIN hash/salt, settings, credentials, and up to 30 calendar days of usage. Chrome Sync is deliberately not used: copying an entire settings object would duplicate device identity between browsers. Content scripts cannot access local storage directly; they receive only rules, usage, and overrides from the service worker.
- PIN/settings/pairing actions require an extension options-page sender and a five-minute unlock session. PIN checks have a three-second retry delay. As specified in the plan, PIN hashing uses salted SHA-256; a short PIN is an interface lock and does not resist offline cracking by someone with profile access.
- The service worker derives domains from Chrome's actual sender tab URL. A serialized write queue and merged intervals deduplicate retries and overlapping tabs. Usage totals use monotonic MAX upserts in D1.
- Device tokens grant access only to their own device's rules/overrides and usage writes. Parent OAuth identity grants access only to devices belonging to that parent. API lists never expose credentials. Pairing consumes a code atomically. Stored device and uninstall credentials are SHA-256 hashes of high-entropy random tokens.
- Uninstall handling uses a separate one-purpose URL credential. Successful receipt records removal and invalidates device API access. Alerts appear in the dashboard; there is no email/SMS provider configured. Removal, a disabled extension, a closed browser, or loss of connectivity can prevent delivery.
- Dates use each browser's local calendar; API date defaults are UTC for callers omitting a date. The clients explicitly send their local day. Keep parent and child devices in the same time zone; centrally configured per-device time zones are not implemented.
- Cloud records persist until device/account deletion. Device deletion cascades rules, usage and overrides. Account deletion is an operator-assisted request. Cloud retention and scheduled purging can be added later.

## Device support and limits

Test on a personal supervised Chromebook before distribution. Family Link may require the parent to approve a Store extension; school or enterprise device administrators control installation and permissions. Follow the current Family Link and device-admin guidance for that device. No school-management bypass is provided.

The extension cannot prevent removal, disabling, clock changes, cleared storage, another browser/profile, developer-tool tampering, or a hostile website removing its overlay. Internal Chrome pages and other extensions cannot be tracked. Only top-level HTTP(S) pages report time; cross-origin embedded media and deeply nested/custom/shadow-DOM players may not be detected. Hidden-tab throttling and browser suspension can affect accuracy. Incognito requires explicitly enabling the extension where policy allows it; it uses the same daily totals rather than a separate allowance. PIN unlock sessions are extension-wide within the current browser session.

## Project map

- `extension/`: manifest, tracker, service worker, popup/options, and unit/DOM tests.
- `worker/`: Hono routes, auth/ownership middleware, D1 schema, and real local-D1 integration tests.
- `dashboard/`: React pages, OAuth session helpers, and interaction tests.
- `scripts/`: icon generation, policy rendering, ZIP packaging/validation.
- `docs/VALIDATION.md`: automated results and manual device release checks.
- `STORE_LISTING.md`, `PRIVACY_POLICY.md`: publishing drafts.

`pnpm format` formats source files. Generated bundles, the lockfile, and rendered policy HTML are excluded from Prettier. The CI workflow runs install, formatting, type checks, tests, build, and package validation; it does not deploy.
