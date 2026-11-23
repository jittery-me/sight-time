# Sight Time validation and release checks

## Automated verification — November 21, 2026

The implementation was developed with failing-first tests for the extension utilities/tracking, backend routes, dashboard auth/interactions, and archive verification. UI scaffolds and documentation were verified with build/type checks. The final automated suite contains **81 tests**:

| Workspace | Tests | Coverage                                                                                                                                                                                                                                                                                                                |
| --------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extension | 50    | PIN hashing and retry delay, sender authorization, storage and retention, domain matching, duplicate/overlapping intervals, visible/background/paused activity, API validation/batching/failure, YouTube/Media Session inspection, override and midnight unblock, pairing recovery.                                     |
| Worker    | 19    | Real D1 schema/cascade behavior, unauthenticated requests, OAuth audience/expiry/verified-email rejection, hashed device tokens, parent sign-in, pairing/reuse/expiry, device deletion/revocation, tenant isolation, settings replacement/validation, monotonic usage batches, overrides, uninstall credentials/alerts. |
| Dashboard | 10    | Session token expiry, OAuth state replay/mismatch rejection, login configuration state, device list/pair-code UI, uninstall alerts, rule editing, extra-time requests, route protection, immediate auth-state updates, OAuth callback navigation.                                                                       |

Google network verification is mocked in automated tests. SQL runs in real local D1 through Miniflare. Chrome API behavior is mocked; content scripts and React pages use DOM tests where appropriate. These tests do not replace a real browser/device release pass.

Commands passing locally:

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm test
pnpm build
pnpm package
pnpm peers check
unzip -l extension/dist.zip
```

The Worker build is a **deployment dry run**, not a production deployment. Extension builds may print Rollup annotation warnings from the Zod dependency; they do not fail the build. No peer dependency issues remain.

Additional checks completed:

- D1 database provisioned in Cloudflare and referenced by ID in Wrangler. The initial schema was applied remotely and locally.
- `wrangler dev` started on port 8787; unauthenticated `/api/auth/me` returned 401 JSON.
- Vite started on port 5173 and returned HTTP 200.
- Local Worker served the privacy-policy asset with HTTP 200 after its canonical redirect.
- Package verifier confirmed the ZIP root manifest, all MV3 entry points, production rather than localhost manifest, and 16/48/128 PNG dimensions.

## Manual release pass — pending configuration and a target browser

These checks have **not** been performed in a real Chrome/ChromeOS session. Configure the placeholders listed in README.md before testing live OAuth or deploying publicly.

1. **Local setup and PIN:** Load the built extension on desktop Chrome. Confirm popup empty state. Create/confirm a PIN; reject mismatches and short/non-digit PINs. Add/remove site limits and save. Lock, reject a wrong PIN, unlock with the correct one, and verify session expiry. Confirm a website cannot change settings.
2. **Enforcement:** Give a test domain one minute. Browse actively; verify usage rises and the overlay blocks at the limit. Refresh/reopen and confirm usage survives. Test a subdomain and a specific subdomain rule. Open overlapping tabs and verify that usage is not doubled.
3. **Media:** On YouTube and an HTML audio/video site, verify foreground and background playback count, pausing stops the timer, ended media stops, and resuming restarts. Test single-page navigation, dynamically inserted video, fullscreen, and a player using Media Session. Record any custom/embedded player limitations.
4. **Pairing and ownership:** Sign in as the parent, generate a code, pair the child browser, and configure rules on the dashboard. Run Sync now and verify rules arrive. Reject expired/reused codes and access from another parent account.
5. **Usage and overrides:** Verify usage reaches the dashboard after sync. Grant extra time for the current local day; sync and confirm the blocking overlay clears. Verify the extra time does not apply the next day. Keep both devices in the same time zone.
6. **Offline and restarts:** Disconnect the network and verify last-saved rules and local usage still apply. Reconnect and sync; totals must not go backwards. Restart Chrome and allow the MV3 service worker to suspend/wake. Check alarms, storage persistence, and wake-from-sleep gaps.
7. **Removal:** Remove a paired extension while online. Confirm the opened removal page records an alert for that device. Test offline removal and document that delivery is best effort. Confirm normal device API credentials cannot trigger removal. No email/SMS is expected.
8. **Recovery and deletion:** Delete a device in the dashboard, verify credential rejection, and unlock/disconnect the extension locally before re-pairing. Confirm cloud rules/usage/overrides are removed by device deletion and local limits survive disconnect.
9. **Incognito and multiple profiles:** Explicitly enable incognito where permitted. Confirm shared totals and background media behavior. Verify that another browser profile is outside the extension's scope. Test with the actual Family Link approval/device policy.
10. **Publishing:** Set the privacy operator name and support email in Wrangler, deploy the Worker, and verify that its public policy shows those details. Test the stable Store extension ID with the Chrome OAuth client, capture real screenshots, and complete the listing declarations. Install the Store build on a personal supervised Chromebook and repeat checks 1–8.

## Deliberate implementation decisions

- Device credentials and PIN/settings are local rather than Chrome-synced so a browser identity cannot be copied to a second device. Cloud rules sync through the API after pairing.
- The service worker receives ten-second activity reports to keep blocking responsive; alarm-based cloud sync remains about five minutes. Timers are best effort and can be throttled.
- Google sign-in creates/updates the parent account. High-entropy device credentials are issued only after consuming a parent-generated pairing code. Parent sign-in does not mint an unpaired device credential.
- Removal notifications are dashboard alerts. Email/SMS, centrally configured device time zones, scheduled cloud retention, and rate-limiting infrastructure remain future improvements.
- The public policy is ready to be served by the single Worker project, but has not been published to a live URL because the deployment URL and operator details are not configured yet.
