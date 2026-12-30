# RESET Universal 1.1.0

**[Open or install RESET Universal](https://syedaddu834-lab.github.io/RESET/)** — Android, iPhone and desktop.

An installable, offline-capable web app (PWA) for Android, iPhone, Windows and other modern browsers. This is an additional edition, not a replacement for the existing Android APK or iOS Xcode project.

## What's included

- First launch: Male selects the original dark sage-green RESET design, Female selects a softer dark blush-pink design, or choose Prefer not to say (Classic). Only the theme preference is stored. Switch freely in Settings.
- Wake-up / sleep logging starts the movement countdown. Default 25 minutes; editable from 1 minute to 24 hours. The chosen interval applies on the **next** countdown. At 0, the timer waits for **I walked**; Snooze postpones the reminder by five minutes, never resets the timer. No new movement alerts after local midnight; log wake-up again next day.
- Study and exercise session timers (start, pause, resume, end and save, discard active timer), manual logs, sleep, rehabilitation twice daily, pain score and symptoms, eight weekly vitamin D logs, custom build/avoid habits and setbacks, 7/30-day statistics, manual screen-time logging, JSON export/import.
- No sign-in, advertising or analytics. Local data uses IndexedDB; a backup is portable from RESET's compatible schema-1 Android/iOS records. Active timers, subscriptions and personal theme do not transfer on restore. Do not upload personal backup files to GitHub.
- Completed session deletion is deliberately not included in this release, consistent with the deferred Android change.

Only follow your clinician's prescribed exercises and medication schedule. Adjusting the reminder interval is not a change to the clinician's advice.

## 1. Get the installation link with GitHub Pages

1. Unzip this package. Open the **RESET-Universal** directory.
2. Create a new GitHub repository (e.g. `reset-universal`) with branch `main`. For free GitHub Pages, use a public repository; keep it free of backups, private keys or personal records.
3. Upload **all** files/directories from inside RESET-Universal, including the hidden `.github` folder. Use GitHub Desktop or Git, or the repository upload UI. If using GitHub Desktop, copy the extracted files into the cloned repository, commit, and push.
4. In that GitHub repository, go to **Settings → Pages → Build and deployment → Source → GitHub Actions**.
5. Open the **Actions** tab, select **Deploy RESET Universal**, and run it with **Run workflow** (if it hasn't automatically run). Wait for the green success check.
6. The public installation URL is shown in the deployed Pages environment / Settings → Pages. It should look like `https://YOUR-USERNAME.github.io/reset-universal/`. Use the actual URL GitHub reports.

The included workflow publishes only `web/`, not the backend or test scripts. It is also possible to upload the contents of `web/` directly to the root of a separate static Pages repository and choose Deploy from a branch instead.

### Install on iPhone

Open the actual HTTPS link in Safari. Tap Share (or the menu containing Share), choose **Add to Home Screen**, and open RESET from its new Home Screen icon. Select the starting theme. Modern iOS/iPadOS versions (16.4 or later) support Web Push for installed Home Screen web apps; browser permission and the backend below are still needed. No Mac, USB cable, native iOS signing, or Apple Developer membership is required for the web app.

### Install on Android

Open the link in Chrome or another PWA-capable browser. Use Install app / Add to Home Screen in the menu, or Settings → Install RESET if the install prompt is available. Open RESET's new icon.

### Install on desktop

Open the link in Chrome/Edge and use the install icon or browser menu if available. It also works normally in a browser tab.

Once the first online load and service worker caching finish, the tracker works offline. Browser storage can be cleared or evicted; export regular backups. This is a web app, so it cannot automatically read system-wide screen time, detect sitting, or guarantee native-style background execution. Data on different devices is separate; transfer by JSON backup instead of uploading health data to GitHub.

## 2. Background notifications (optional but important)

**Without the backend:** countdowns and reminders work while RESET is open and running. If the browser suspends/closes it, a countdown still uses a real deadline, but there may be no alert until the next open. No exact background alarm is promised.

**With the backend:** an optional Cloudflare Worker + SQLite Durable Object schedules standard Web Push messages. This is intended to let the installed PWA receive alerts when closed, depending on internet access, OS notification permissions, focus mode, battery policies and browser support. Notification action buttons vary by platform: if only the notification body is tappable, open RESET and use Snooze or I walked in the app. Test on each real phone before relying on it. Web Push is not an emergency or medical alert service.

This code is included, but no Cloudflare account, live backend, or VAPID credentials have been created. The Worker has not been deployed or end-to-end push-tested. For a small private test, confirm your account's plan and quotas. It is not hardened or load-tested for broad anonymous public use; a public deployment should add abuse protections and monitoring.

### Deployment (site owner, one time)

1. Create/sign in to a Cloudflare account. Install Node.js (LTS) on your PC, then open PowerShell or a terminal inside the extracted `backend` directory.
2. Run:

   ```sh
   npm install
   npx wrangler login
   npm run keys
   ```

   Save the generated public/private VAPID key pair securely. Never post the private key or user data to GitHub. Keep the same pair for future deployments.
3. Edit `backend/wrangler.toml`. Replace `ALLOWED_ORIGIN` with the Pages **origin** (for example `https://YOUR-USERNAME.github.io`, no repository path or trailing slash), and `VAPID_SUBJECT` with a real contact email using the `mailto:` prefix. Change the worker name if necessary.
4. Store the two keys as Cloudflare secrets; the CLI prompts for the value:

   ```sh
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   npm run deploy
   ```

   If Wrangler asks to create a Worker before attaching secrets, run `npm run deploy` first, then set the two secrets and deploy again. Do not print or commit private credentials. Copy the Worker HTTPS URL reported by Wrangler.
5. In `web/config.js` set the public URL, for example:

   ```js
   globalThis.RESET_CONFIG={backendUrl:"https://reset-reminders.YOUR-SUBDOMAIN.workers.dev"};
   ```

   Commit and push the change to GitHub. Wait for Pages deployment.
6. Open the installed RESET app, go to Settings → Notifications → Enable notifications. Press Allow when the operating system asks. Check that Background push says Enabled and a schedule sync is shown.
7. Choose **Test in 1 minute**. Close the app or lock the phone. Look for the test notification. Open RESET again and confirm that the Last background test field is updated. Then set a short test movement interval, log a wake-up or confirm an early walk, close the app, see whether the actual movement notification appears, snooze, and confirm a walk. Restore your prescribed interval afterward.

The background service stores a random per-installation identifier, a push subscription, reminder job identifiers/times and delivery deduplication state. It does not receive the health notes, study sessions, gender/theme, habit names or relapse notes. A subscription identifies a browser and reminder times may reveal aspects of routine; consider whether you want to enable this. Disabling push unsubscribes the device and attempts to cancel its queue. Enabling a second phone creates a separate schedule. The service queues rehab reminders for the next 14 days, refilling during app visits/received reminders, and weekly doses when configured. Routine foreground reminders are offered near their scheduled times. Push can be delayed, lost, or stale; local records remain authoritative.

## 3. Develop locally

From the extracted RESET-Universal directory:

```sh
python -m http.server 8765 --directory web
```

Then open http://localhost:8765 in a normal browser. Do not open index.html directly as a file; service workers need a secure context (HTTPS or localhost).

Automated checks:

```sh
node tests/core.test.cjs
node tests/render.test.cjs
node tests/backend.test.mjs
```

The model, view-rendering smoke checks and backend schedule validation are tested in Node. For a real-browser integration test, install Playwright and Chromium and run the local server above:

```sh
npm install --no-save playwright
npx playwright install chromium
node tests/browser.test.cjs
```

The optional `CHROMIUM_PATH` environment variable specifies a custom browser binary. If using a separate test directory, set `TEST_URL` to the correct local URL. The browser test covers onboarding, themes, countdown/snooze, logs, stats and reload without network. The actual browser binary was unavailable in the build environment, so the browser test still needs execution on a suitable PC. iOS and Android installation and real push delivery also require device verification.
