# Sight Time

<img src="design/branding/sight-time-logo-concept-v4.png" alt="Sight Time logo" width="400">

**Make time visible.** Sight Time helps kids see how much website time they have left and gives families a clear point to move on to the next activity.

A TypeScript monorepo for a Manifest V3 Chrome extension, a Cloudflare Workers + D1 API, and a React parent dashboard served by the same Worker.

The extension enforces local daily domain limits with a parent PIN. A paired browser downloads parent-managed rules and daily extra-time grants and uploads aggregate usage. Media playback counts in background tabs; paused media pauses the timer. Removing a paired extension can produce a dashboard alert.

## Setup for working from source

Run the commands below from the repository root. You’ll need Node.js 22.23+ and pnpm 12.22.0. Packaging the extension also requires Python 3.

```sh
git clone https://github.com/irlevesque/sight-time.git
cd sight-time
pnpm install --frozen-lockfile
```

## Production deployment

### 1. Deploy the Cloudflare backend

The backend deployment includes the API in `worker/`, the React dashboard in `dashboard/`, and a remote D1 database. The dashboard and API share one public HTTPS origin. You can skip this section if you already have the URL of a working Sight Time deployment.

#### Keep deployment values out of Git (optional)

`worker/wrangler.toml` is the committed template and contains placeholders only, so the repository stays safe to publish with your deployment running elsewhere. To keep your database ID, Worker origin, Google client ID, and privacy contact out of a public repository, edit an untracked copy instead.

```sh
cp worker/wrangler.toml worker/wrangler.local.toml
```

Make the edits in `worker/wrangler.local.toml` wherever the steps below mention `worker/wrangler.toml`, and add `--config wrangler.local.toml` to each Wrangler command. For example:

```sh
pnpm --filter worker exec wrangler d1 execute DB --config wrangler.local.toml --remote --file src/db/schema.sql
pnpm --filter worker run deploy --config wrangler.local.toml
```

`worker/wrangler.local.toml` is listed in `.gitignore`. Keep the copy in `worker/`, because Wrangler resolves `main` and the assets directory relative to the configuration file. When the committed template changes, re-copy it and reapply your values. `.dev.vars` and `.env` files only configure local development; Wrangler ignores them on deploy.

The extension likewise takes its deployment values from an untracked environment file at build time, so the committed manifest and defaults stay generic. Copy the example and fill in your Worker origin and, if you use Google sign-in inside the extension, its OAuth client ID:

```sh
cp extension/.env.example extension/.env.local
```

`extension/.env.local` is listed in `.gitignore`. The build reads `VITE_API_BASE_URL` into the extension defaults and `VITE_GOOGLE_EXTENSION_CLIENT_ID` into the packaged `manifest.json`, so you do not edit `extension/src/types.ts` or `extension/manifest.json` for a deployment.

None of the values above are secrets, so they do not need `wrangler secret put`. OAuth client IDs are public by design, and the privacy contact is meant to be published.

1. Sign in to the Cloudflare account that will own the Worker. Every deployment needs its own D1 database. If you already created one, keep its UUID; otherwise create one now.

   ```sh
   pnpm --filter worker exec wrangler login
   pnpm --filter worker exec wrangler d1 create sight-time --update-config=false  # only if you need a new database
   ```

   Put that UUID in the `DB` entry of your Wrangler configuration. The committed [Wrangler configuration](worker/wrangler.toml) ships with the placeholder `YOUR_D1_DATABASE_UUID`. If you made an untracked copy, edit `worker/wrangler.local.toml` instead, and add `--config wrangler.local.toml` to every Wrangler command in this section. The Worker looks up the binding named `DB`. If Wrangler already added a separate entry with a binding such as `sight_time`, use its UUID in the `DB` entry.

   ```toml
   [[d1_databases]]
   binding = "DB"
   database_id = "YOUR_D1_DATABASE_UUID"
   ```

   Check that `DB` resolves to your database before applying the schema. Run both commands from the repository root. The `--filter worker` flag runs Wrangler from `worker/`, so `--config wrangler.toml` selects `worker/wrangler.toml`.

   ```sh
   pnpm --filter worker exec wrangler d1 execute DB --config wrangler.toml --remote --command 'SELECT 1'
   pnpm --filter worker exec wrangler d1 execute DB --config wrangler.toml --remote --file src/db/schema.sql
   ```

   If Wrangler says it cannot find `DB`, check the config path and the exact binding name. If it finds the binding but cannot access the database, run `pnpm --filter worker exec wrangler d1 list --config wrangler.toml` to verify the UUID and Cloudflare account.

   The schema can be reapplied to create missing tables, and future changes to existing tables need migrations. [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/)

2. **Get your Worker URL from the account subdomain.** In the [Cloudflare dashboard](https://dash.cloudflare.com/), select the account that owns your D1 database and open **Workers & Pages**. Scroll past the application list to the **Account details** card. Copy the value on the **Subdomain** row, which ends in `.workers.dev`. If Cloudflare prompts you to register a subdomain, choose an available name and save it. [Cloudflare workers.dev setup](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

   Put `https://sight-time.` in front of that value. For example, `my-family.workers.dev` becomes `https://sight-time.my-family.workers.dev`. The `sight-time` part comes from the Worker name in `worker/wrangler.toml`. Use that full URL, with no trailing slash or path, as your **Worker origin** in step 3.

   Once you have the URL, continue directly to Google Cloud in step 3. The terminal command in step 5 creates the `sight-time` application and makes it appear in the list. If your account has no subdomain and you can only register one through Wrangler, run step 5 once to get the URL it prints, then return to steps 3 and 4 before deploying again. [Cloudflare CLI deployment](https://developers.cloudflare.com/workers/get-started/guide/#4-deploy-your-project)

   To serve the app from a domain you own instead, follow the `workers.dev` steps first, then switch the origin with [Serve on your own domain](#serve-on-your-own-domain-instead-of-workersdev-optional).

3. **Set up Google sign-in for the parent dashboard.** Open the [Google Cloud Console](https://console.cloud.google.com/) in your browser and sign in with the Google account you want to use to administer sign-in. A Google Cloud project holds the sign-in settings. Cloudflare still hosts the app and database.

   1. Use the project selector at the top of the console to select a project, or open [New Project](https://console.cloud.google.com/projectcreate). Name the new project **Sight Time**, select **No organization** if you’re using a personal account and that option is shown, then click **Create**. Once it’s created, select it in the project selector. [Google Cloud project setup](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects)
   2. Open **Google Auth Platform → [Branding](https://console.cloud.google.com/auth/branding)**. If prompted, click **Get started**. Under **App Information**, enter **Sight Time** and choose your support email. Click **Next**, choose **External** under **Audience** for a personal Google account, then click **Next** and enter your contact email. On the **Finish** screen, review the terms and advance to **Create**. [Google consent screen setup](https://developers.google.com/workspace/guides/configure-oauth-consent)
   3. In **Google Auth Platform → [Audience](https://console.cloud.google.com/auth/audience)**, if the publishing status is **Testing**, open **Test users**, click **Add users**, enter the Google email you’ll use to sign in to the parent dashboard, and save. [Google test-user setup](https://developers.google.com/workspace/guides/configure-oauth-consent)
   4. In **Google Auth Platform → [Clients](https://console.cloud.google.com/auth/clients)**, click **Create client**. Choose **Web application** and enter **Sight Time Dashboard** as the name. In each field below, click **Add URI**. Substitute your Worker origin for the example. [Google OAuth client setup](https://developers.google.com/workspace/guides/create-credentials#web)

      | Field                         | Example                                          |
      | ----------------------------- | ------------------------------------------------ |
      | Authorized JavaScript origins | `https://sight-time.my-family.workers.dev`       |
      | Authorized redirect URIs      | `https://sight-time.my-family.workers.dev/login` |

   5. Click **Create** and copy the **Client ID**, which ends in `.apps.googleusercontent.com`. This app uses the client ID for dashboard sign-in. Leave the client secret in Google Cloud.

4. **Put the client ID and Worker origin in the repo’s local configuration.** Create `dashboard/.env.production.local` with the line below, replacing the example with the complete client ID you copied.

   ```dotenv
   VITE_GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com
   ```

   In the existing `[vars]` section of `worker/wrangler.toml`, replace these two values. Use the same client ID and your Worker origin without `/login` or a trailing slash.

   ```toml
   GOOGLE_CLIENT_ID = "YOUR_WEB_CLIENT_ID.apps.googleusercontent.com"
   APP_ORIGIN = "https://sight-time.my-family.workers.dev"
   ```

   The dashboard reads its ID at build time. `GOOGLE_EXTENSION_CLIENT_ID` is needed only for Google sign-in inside the extension. See the [publishing steps](#4-publish-to-the-chrome-web-store) for that client.

5. **Set the public privacy contact, then build and deploy.** Add these two lines to the existing `[vars]` section of `worker/wrangler.toml`. Use the name of the person or organization running the service and an email address that can receive privacy questions and deletion requests. Both values appear on the public policy page.

   ```toml
   PRIVACY_OPERATOR_NAME = "Your name or organization"
   PRIVACY_SUPPORT_EMAIL = "privacy@example.com"
   ```

   The Worker adds these details when someone opens `/privacy.html`. The [policy text](PRIVACY_POLICY.md) is shared across deployments. Run these commands from the repo root.

   ```sh
   pnpm --filter dashboard build
   pnpm --filter worker run deploy
   ```

   Keep `run` in the second command. It invokes the Worker's Wrangler script. The built-in `pnpm deploy` command copies a workspace package to a local directory and asks for that directory as an argument.

6. **Verify the deployment.** Open the HTTPS URL printed by Wrangler and sign in with the parent Google account. If the URL differs from the one you registered, update both URI fields in the Google OAuth client and `APP_ORIGIN` in Wrangler, then deploy again. Open `/privacy.html` and confirm it shows the operator and email you set. Check that an unauthenticated request to `/api/auth/me` returns HTTP 401.

#### Serve on your own domain instead of workers.dev (optional)

A Worker can answer on a hostname you own instead of its `*.workers.dev` URL, with no code changes: the API and dashboard keep sharing one origin. The hostname's zone must be active in the same Cloudflare account that owns the Worker and D1 database. If the domain is registered elsewhere, add it to Cloudflare and point its nameservers there first. [Cloudflare custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

Pick the hostname, for example `sight-time.example.com`, and add these lines at the top level of `worker/wrangler.toml` (or your untracked `worker/wrangler.local.toml`):

```toml
routes = [
  { pattern = "sight-time.example.com", custom_domain = true }
]
workers_dev = false
```

`custom_domain = true` makes Wrangler create the DNS record and certificate for the hostname. Use a bare hostname with no path or wildcard. `workers_dev = false` disables the `*.workers.dev` URL; remove that line to keep both addresses working.

Use the custom domain as the **Worker origin** everywhere the steps above use the `*.workers.dev` URL:

- In step 4, set `APP_ORIGIN = "https://sight-time.example.com"`.
- In step 3, register `https://sight-time.example.com` as the authorized JavaScript origin and `https://sight-time.example.com/login` as the redirect URI in the Google OAuth client.
- In the extension, enter the same origin under **Parent settings → API address**, or set it as the default before packaging.
- In the Chrome Web Store listing, use `https://sight-time.example.com/privacy.html` as the privacy policy URL.

Build and deploy with the configuration file you edited:

```sh
pnpm --filter dashboard build
pnpm --filter worker run deploy --config wrangler.local.toml
```

Omit `--config wrangler.local.toml` if you edited the committed `worker/wrangler.toml`. Wrangler prints the custom domain when the deployment finishes. Open it and repeat the checks in step 6. A hostname can serve only one Worker at a time, and DNS changes can take a few minutes to propagate.

### 2. Install the Chrome extension

- **From a local build.** Run `pnpm --filter extension build`. On desktop Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select `extension/dist/`. Pin the extension from Chrome’s Extensions menu. [Chrome’s unpacked installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)
- **From the Chrome Web Store.** After an item is published, open its listing URL on the device you want to set up and select **Add to Chrome**. An unlisted item requires its direct URL. This repository currently provides a [listing draft](STORE_LISTING.md). Use the [publishing steps](#4-publish-to-the-chrome-web-store) to produce an installable listing. Family Link or device administrators can restrict installation on a supervised Chromebook. [Chrome Web Store visibility options](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution)

An unpacked build can connect to the production Worker. The choice of backend is made in the extension’s settings.

### 3. Connect the extension to the production backend

The source build ships with the placeholder `https://CONFIGURE-WORKER.example`. There is no shared backend URL configured in this repository. Use the HTTPS origin of the Worker you deployed or the origin your operator provides.

1. Open the extension popup and choose **Parent settings**. Create or unlock the 4–12 digit parent PIN.
2. Under **Connect to your dashboard**, enter the Worker origin in **API address** and select **Save settings**. Enter the origin without `/api` or `/login`. If the extension already shows the correct address, continue to pairing.
3. Open the dashboard at that same origin, sign in as the parent, and select **Pair a device**. In the extension, enter the six-character code within five minutes, give the device a name, and select **Pair device**. Google sign-in inside the extension is optional for this flow.
4. Open the paired device in the dashboard, add and save its site limits, then select **Sync now** in the extension to apply them immediately. After pairing, edit limits in the dashboard. A new device starts with empty dashboard rules.

If you only want limits on one browser, create the PIN, add sites under **Daily site limits**, and select **Save settings**. Local limits work without pairing. If you want to point an already paired extension at a different server, use **Disconnect dashboard** first, then save the new address and pair again.

## Development

### 1. Build and test the extension locally

The extension tests and build work independently of Cloudflare and Google OAuth.

```sh
pnpm --filter extension test
pnpm --filter extension build
```

Load `extension/dist/` using the [unpacked installation steps](#2-install-the-chrome-extension). After rebuilding, click **Reload** for the extension at `chrome://extensions`, then refresh any open pages where you want to test the content script.

For a quick manual check, set a one-minute limit for a test site under **Parent settings**, save, and visit that site. Confirm that the popup shows usage and the site is blocked at the limit. See the [release checklist](docs/VALIDATION.md) for playback and override checks.

### 2. Build and test the backend locally

Build the dashboard before running Wrangler so the local Worker can serve its assets. The Worker tests use local D1 and mock Google verification. You can run the tests and check the local API without an OAuth client.

```sh
pnpm --filter dashboard test
pnpm --filter dashboard build
pnpm --filter worker test
pnpm --filter worker build
pnpm --filter worker db:local
pnpm dev:worker
```

`pnpm --filter worker build` performs a deployment dry run. `db:local` initializes Wrangler’s local D1 database. The running Worker serves both the API and the built dashboard at `http://localhost:8787`. [Cloudflare local D1 development](https://developers.cloudflare.com/d1/best-practices/local-development/)

In another terminal, run `curl -i http://localhost:8787/api/auth/me`. Expect HTTP 401 for an unauthenticated request. Open `http://localhost:8787/` to check the dashboard. For dashboard UI development with live reload, run `pnpm dev` in another terminal and open `http://127.0.0.1:5173`. Vite proxies API calls to the Worker on port 8787.

### 3. Connect the locally built extension to a local backend

Use this workflow to try synced limits, usage, and overrides with your local D1 data. Run Chrome and the Worker on the same machine and use the Worker’s built-in dashboard on port 8787 for pairing.

1. In Google Cloud, create a development **Web application** OAuth client. Register `http://localhost:8787` as an authorized JavaScript origin and `http://localhost:8787/login` as an authorized redirect URI. Add your test account to the consent screen if required. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow)
2. Create `worker/.dev.vars` with the development client ID and local origin. Wrangler reads this file during local development. [Wrangler local environment variables](https://developers.cloudflare.com/workers/local-development/environment-variables/)

   ```dotenv
   GOOGLE_CLIENT_ID=YOUR_DEV_WEB_CLIENT_ID.apps.googleusercontent.com
   APP_ORIGIN=http://localhost:8787
   ```

3. Rebuild the dashboard with the same development client ID and start or restart the Worker. Set the ID on the build command so it takes precedence over any production dotenv file.

   ```sh
   VITE_GOOGLE_CLIENT_ID=YOUR_DEV_WEB_CLIENT_ID.apps.googleusercontent.com pnpm --filter dashboard build
   pnpm --filter worker db:local
   pnpm dev:worker
   ```

4. In the locally loaded extension, open **Parent settings**, unlock with the PIN, enter `http://localhost:8787` as the **API address**, and select **Save settings**. If you are switching this copy from another backend, disconnect it first.
5. Sign in at `http://localhost:8787/`, create a pairing code, and enter it in the extension. Set a site limit on the device page, select **Sync now** in the extension, and check that the limit appears in its popup. The API origin stays on port 8787 even when you run the Vite dashboard on port 5173.

### 4. Publish to the Chrome Web Store

This is the extension release workflow. For a release with dashboard pairing, deploy the [production backend](#1-deploy-the-cloudflare-backend) first so reviewers and users have an API and a privacy policy to open.

1. Update the display name and version in [the extension manifest](extension/manifest.json). For a build preset to your production backend, put your public HTTPS Worker origin in `extension/.env.local` as `VITE_API_BASE_URL`; users can also enter the origin manually before pairing.
2. Run `pnpm package` from the repository root. It builds and validates `extension/dist.zip`, with `manifest.json` at the ZIP root.
3. In the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), register a developer account if needed, then create an item and upload the ZIP to its draft. If you want Google sign-in inside the extension, use the draft’s extension ID to create a **Chrome extension** OAuth client in Google Cloud. Put that client ID in `extension/.env.local` as `VITE_GOOGLE_EXTENSION_CLIENT_ID` and as `GOOGLE_EXTENSION_CLIENT_ID` in the production Worker. Rebuild the ZIP, update the draft, and redeploy the Worker with the new client ID. [Chrome identity setup](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth)
4. Complete the listing, screenshots, privacy disclosures, and support details using [the listing draft](STORE_LISTING.md). Set the privacy policy URL to your deployed `/privacy.html`. Choose the visibility you want and submit for review. After approval and publication, use the resulting Store URL to install the extension. [Chrome Web Store publishing guide](https://developer.chrome.com/docs/webstore/publish)
5. For later releases, increment the manifest version, run `pnpm package` again, and upload the new ZIP to the existing item. [Chrome Web Store update guide](https://developer.chrome.com/docs/webstore/update)

## Daily use

The popup shows today's aggregate minutes and progress for each configured site. While browsing, a small in-page heads-up appears at 50%, 75%, and 90% of a site's daily allowance. Match rules include subdomains; a more specific configured subdomain wins. `www.` is normalized away. Overlapping tabs on the same rule share wall-clock usage rather than charging twice. The tracker samples once per second and reports/checks with the service worker every ten seconds; very short visits may not be persisted before navigation. Machine suspension gaps are discarded. Enforcement uses the last successful rule sync while offline.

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
