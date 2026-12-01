# Sight Time Chrome Web Store listing

- **Name:** Sight Time
- **Short description:** Help kids see how much website time they have left with daily limits and a parent dashboard.
- **Category:** Productivity
- **Audience:** Parents managing a child's personal browser.
- **Version:** 0.1.0

## Detailed description

Sight Time helps kids see how much time they have left on sites like YouTube. Set a daily allowance together so everyone knows when it’s time to move on.

- Choose a daily time allowance for each website.
- Get a heads-up at 50%, 75%, and 90% of a site’s daily time.
- Protect local settings with a parent PIN.
- Count playing video or audio even in a background tab; pause the timer when media pauses.
- View daily site totals and manage paired devices in your parent dashboard.
- Grant extra time for a particular day.
- Keep enforcing the last saved limits offline.
- See a removal alert in the dashboard when Chrome opens the uninstall link online.

Setup: install the extension, create a parent PIN in Parent settings, and add website limits. The 4–12 digit PIN is stored only in that browser and is separate from the Google account used for the dashboard. To connect the dashboard, save your deployment's API address, generate a pairing code in the dashboard, then enter it in the extension. Pairing codes expire after five minutes.

This is a cooperative parental tool. It cannot prevent uninstalling, profile changes, developer-tool tampering, clock changes, or use of another browser. It does not monitor Chrome internal pages. Embedded cross-origin media and browser throttling may affect timing. It does not send email alerts.

## Permissions justification

| Permission                   | Purpose                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| storage                      | Save local PIN hash, settings, usage, device credentials, and a short unlock session.                                                |
| alarms                       | Refresh paired rules, overrides, and upload usage about every five minutes.                                                          |
| identity                     | Optional parent Google sign-in from the options page.                                                                                |
| scripting                    | Inspect custom media player state in the page's main JavaScript world.                                                               |
| Host access to HTTP(S) sites | Allow parents to choose any HTTP(S) domain and display its blocking overlay. No page contents or full browsing history are uploaded. |

The extension bundles all executable code; no remotely hosted code is loaded.

## Privacy practices

Use these answers on the **Privacy practices** tab of the developer dashboard. Chrome requires disclosure even for data handled only on the device, so the local PIN and local usage totals are included below.

**Single purpose:** Help a parent or guardian set and enforce daily time limits for specific websites in a child’s Chrome browser, with a local parent PIN and an optional synced parent dashboard.

### Host permission justification

Sight Time is a parental-control extension. A parent chooses arbitrary websites after installation — for example youtube.com, roblox.com, or a school site — and sets a daily allowance for each one. The extension must detect when the child opens any of those sites, count active and media time, pause media, and show the blocking overlay at the limit. That has to happen automatically on navigation and in background tabs, without a user gesture. Because the list of sites is chosen later and can change from the paired dashboard, it cannot be expressed as fixed host patterns in the manifest. `activeTab` is insufficient because enforcement must run without user action, and per-site optional permissions cannot be requested when rules arrive from the dashboard. Access is limited to HTTP(S) pages. The extension reads only the hostname and media play state, and it stores or uploads usage only for parent-configured domains.

### Data usage

Select these categories:

- **Personally identifiable information.** The optional dashboard stores the parent’s Google account email and display name to authenticate the parent and label the account. Parents choose a name for each paired browser, such as “Child’s Chromebook.” No child names, addresses, phone numbers, or government identifiers are collected.
- **Authentication information.** The extension stores a salted hash of the parent’s locally chosen 4–12 digit PIN and never transmits the PIN. The dashboard keeps a short-lived Google OAuth session token in browser session storage. Paired browsers use a device credential; the backend stores only hashes of the device and uninstall credentials. Google OAuth tokens are sent to the backend for verification and are not saved in its database.
- **Web history.** The extension checks the hostname of the active top-level page locally to see whether it matches a parent-configured site. It stores and uploads only the configured domain, calendar date, and aggregate minutes. It does not store or transmit URLs, paths, page titles, search terms, or usage for unconfigured sites.
- **User activity.** For configured sites only, the extension measures time the page is visible and whether video or audio is playing, so the timer pauses when media pauses. Only aggregate daily minutes are stored and synced. No clicks, keystrokes, mouse movement, scrolling, or screenshots are recorded.

Leave these categories unselected:

- **Health information**, **financial and payment information**, **personal communications**, and **location** are not collected.
- **Website content** is not collected. The extension inspects whether a media element on a configured site is playing, but it does not read, store, or transmit page text, images, video, audio, or links.
- **User-generated content** is not collected.

### Limited use certifications

Select all three certification checkboxes:

1. The extension does not sell or transfer user data to third parties outside the approved use cases.
2. The extension does not use or transfer user data for purposes unrelated to its single purpose.
3. The extension does not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** the deployed `/privacy.html` address, for example `https://sight-time.example.com/privacy.html`. Confirm `PRIVACY_OPERATOR_NAME` and `PRIVACY_SUPPORT_EMAIL` are set for that deployment before submitting.

## Before submission

- Configure both Google OAuth clients and your Worker origin; see README.md.
- Set a public privacy URL: `https://YOUR-WORKER.workers.dev/privacy.html`.
- Set the developer identity, support email, homepage, and support URL in the store console.
- The repository includes 16/48/128 PNG icons. Screenshots must be captured from a configured build: popup, PIN-protected options, device list, and device detail.
- Declare collection of parent name/email, configured website domains, daily aggregate site usage, device names/identifiers, and removal status for app functionality. Declare no sale, advertising, or unrelated use of data.
- Explain optional dashboard use and local-only operation to the reviewer. Supply a working review deployment and test instructions; do not publish private credentials in this repository.
- Complete the manual release checks in docs/VALIDATION.md, including a personal supervised Chromebook.
- Publish unlisted or public as appropriate, record the stable extension ID, and ensure the Chrome OAuth client targets that ID. Rebuild after updating the client ID.
- Family Link and organization policy may restrict installation or incognito access. Verify the current policy on the target device rather than promising universal support.

## Store assets

Ready-to-upload images are in [`design/store/`](design/store). They use illustrative sample data and the example API origin.

| Asset            | File                             | Size     |
| ---------------- | -------------------------------- | -------- |
| Screenshot 1     | `screenshot-1-popup.png`         | 1280×800 |
| Screenshot 2     | `screenshot-2-settings.png`      | 1280×800 |
| Screenshot 3     | `screenshot-3-devices.png`       | 1280×800 |
| Screenshot 4     | `screenshot-4-device-detail.png` | 1280×800 |
| Small promo tile | `promo-tile-440x280.png`         | 440×280  |
| Marquee tile     | `promo-marquee-1400x560.png`     | 1400×560 |

Screenshots show the popup, PIN-protected parent settings, the paired device list, and one device's limits and activity. Upload them in that order. The PNGs are 24-bit with no alpha channel.

## Package

Run `pnpm package`. Upload `extension/dist.zip`; `manifest.json` is at the archive root. Do not upload the source repository or a zip containing a surrounding `dist/` folder.
