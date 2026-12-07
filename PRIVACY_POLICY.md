# Sight Time privacy policy

Last updated: December 6, 2026

## Who operates this service

<!-- privacy-contact -->

This extension is intended for a parent or guardian to configure transparently with their family.

## Data used on your browser

The extension stores a salted parent PIN hash, site limits, API address, daily site usage totals, pairing credentials, and parent email in local Chrome extension storage. A short settings-unlock session is held in session storage. These values are not copied using Chrome Sync.

The extension reads the current site's hostname and media playback status to enforce limits. It observes video and audio elements and may inspect YouTube player state or Media Session playback state. It does not upload page content, video titles, search terms, URL paths, keystrokes, screenshots, or a complete browsing history. Only configured sites accumulate usage totals.

The PIN protects the extension's settings interface. It is not sent to the backend. Local data can be removed through browser controls; this extension does not prevent uninstalling or browser tampering.

## Optional paired dashboard

Local limits work without pairing. When you pair a browser, the configured backend stores the parent's Google account identifier, email and display name, device identifier and chosen name, site rules, daily aggregate minutes per configured site, extra-time grants, and pairing/removal timestamps, and the most recent settings check and completed sync times. The backend stores hashes of device and uninstall credentials, not the original credentials.

Paired browsers use HTTPS to upload aggregate usage and retrieve site rules and extra time about every five minutes while running. Uploads include the configured domain, calendar date, and total minutes. The extension retains up to 30 local calendar days of usage. Existing local rules continue to apply when the service is unavailable.

## Google and hosting services

Google authenticates the parent account. The application requests basic identity scopes: openid, email, and profile. Google OAuth tokens are sent to this deployment's backend for verification with Google, but are not saved in its database. The dashboard stores its expiring token in browser session storage until sign-out, expiry, or the tab session ends.

Cloudflare Workers processes API requests and serves the dashboard. Cloudflare D1 stores paired account and device data. Network providers necessarily process technical metadata such as IP addresses; the operator's hosting configuration and provider policies govern infrastructure logs. The application includes no advertising, analytics trackers, data sales, or third-party marketing sharing. Data is used for authentication, requested parental controls, and operating the service.

## Extension removal alerts

When paired, Chrome is given a removal URL containing the device identifier and a separate one-purpose removal credential. If Chrome opens it after uninstalling and can reach the backend, the backend records removal and the parent sees an alert in the dashboard. The URL does not contain the device's API credential or parent email. Alerts are best effort; no email or SMS is sent.

## Retention and deletion

Unpaired settings and usage stay on the browser. Removing the extension or clearing its storage removes that local data. Pairing codes expire after five minutes; expired unused device placeholders are removed when another pairing code is generated.

Cloud records remain until the parent deletes the device or the operator deletes the account. Deleting a device in the dashboard deletes its rules, usage, overrides, pairing information, and removal status and revokes its API credential. It does not erase an installed browser's existing local rules or credentials remotely. Parent account records remain until account deletion is requested. Use the privacy contact above to request deletion of the parent account and its linked devices. Hosting backups or infrastructure logs may persist under the hosting provider's retention practices.

## Your choices

Use local-only mode, choose the sites you configure, sign out of the dashboard, delete paired devices, clear local extension storage, or uninstall the extension. Incognito tracking requires explicitly enabling the extension in incognito, where Chrome and device policy permit it. Other browser profiles and browsers are outside this extension's scope.

## Limited use

Sight Time uses user data only to provide the parental controls and optional dashboard described in this policy. Its use of information received from Chrome extension APIs and Google APIs adheres to the Chrome Web Store User Data Policy and the Google API Services User Data Policy, including the Limited Use requirements. Data is not used for advertising, profiling, creditworthiness, or sale.

## Changes

The operator will update this policy and its revision date when data practices change. Review the policy at this deployment's /privacy.html address.
