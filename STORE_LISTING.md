# Sight Time Chrome Web Store listing

- **Name:** Sight Time
- **Short description:** Help kids see how much website time they have left with daily limits and a parent dashboard.
- **Category:** Productivity
- **Audience:** Parents managing a child's personal browser.
- **Version:** 0.1.0

## Detailed description

Sight Time helps kids see how much time they have left on sites like YouTube. Set a daily allowance together so everyone knows when it’s time to move on.

- Choose a daily time allowance for each website.
- Protect local settings with a parent PIN.
- Count playing video or audio even in a background tab; pause the timer when media pauses.
- View daily site totals and manage paired devices in your parent dashboard.
- Grant extra time for a particular day.
- Keep enforcing the last saved limits offline.
- See a removal alert in the dashboard when Chrome opens the uninstall link online.

Setup: install the extension, create a parent PIN in Parent settings, and add website limits. To connect the dashboard, save your deployment's API address, generate a pairing code in the dashboard, then enter it in the extension. Pairing codes expire after five minutes.

This is a cooperative parental tool. It cannot prevent uninstalling, profile changes, developer-tool tampering, clock changes, or use of another browser. It does not monitor Chrome internal pages. Embedded cross-origin media and browser throttling may affect timing. It does not send email alerts.

## Permissions justification

| Permission               | Purpose                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| storage                  | Save local PIN hash, settings, usage, device credentials, and a short unlock session.                                                |
| alarms                   | Refresh paired rules, overrides, and upload usage about every five minutes.                                                          |
| tabs                     | Associate reports with the sender's real top-level website.                                                                          |
| identity                 | Optional parent Google sign-in from the options page.                                                                                |
| scripting                | Inspect custom media player state in the page's main JavaScript world.                                                               |
| Host access to all sites | Allow parents to choose any HTTP(S) domain and display its blocking overlay. No page contents or full browsing history are uploaded. |

The extension bundles all executable code; no remotely hosted code is loaded.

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
