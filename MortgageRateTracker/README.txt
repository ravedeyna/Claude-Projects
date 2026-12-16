MORTGAGE RATE TRACKER (Safari, macOS) v1.4

TO GET THE INSTALLER (about a minute, once)
1. Unzip this folder. Make sure Xcode (free, App Store) is installed and has been opened once.
2. Double-click:   START HERE - Build the Installer.command
   (If macOS blocks it: right-click it > Open > Open.)
3. There are no questions. When it finishes (about a minute), "Mortgage Rate Tracker.pkg" is on your
   Desktop and the macOS Installer opens. Click through it.
Why this step exists: the installer contains a compiled Mac app, and that can only be built on a Mac.

TO INSTALL ON ANOTHER MAC (macOS 14+, no Xcode needed)
Send them "Mortgage Rate Tracker.pkg" from your Desktop (or MortgageRateTracker-Installer-Mac.zip, which
holds the same installer). They double-click it and click through. The installer first removes any
previous copy (app, auto-updater, its files), then installs the new one. Saved addresses and settings
live in Safari and are kept. The first time,
macOS may say it can't verify the installer: right-click it > Open > Open.

THEN, IN SAFARI (every Mac, once)
1. Safari > Develop > Allow Unsigned Extensions. (No Develop menu? Settings > Advanced > "Show features
   for web developers".) This resets each time Safari quits, because the app isn't signed with a paid
   Apple Developer ID.
2. Safari > Settings > Extensions > tick "Mortgage Rate Tracker".
3. A setup page opens in Safari by itself. It (a) checks that rates can load and shows how to allow
   fred.stlouisfed.org if not, (b) asks for the primary and second-home addresses and ZIP codes,
   the second-home premium and optional target rates, and (c) shows how to pin the toolbar icon.
   If it doesn't appear, click the MT icon in the toolbar and press "Open setup".

WHAT YOU GET ON THE DESKTOP
  Mortgage Rate Tracker.pkg             the installer
  MortgageRateTracker-Installer-Mac.zip the same installer, zipped (email / AirDrop)
  Mortgage Rate Tracker Updates/        the auto-update channel

AUTO-UPDATE
- Rates refresh on their own every 6 hours.
- The app updates through an update channel: a folder or https address holding latest.json + the app zip.
  The build publishes each release to iCloud Drive (MortgageRateTracker-Updates); every installed copy
  checks it at login and every 6 hours, verifies a SHA-256 checksum, ignores downgrades, replaces the app
  and shows a notification. Quit and reopen Safari to use the new version.
- Release an update: raise "version" in support/extension/manifest.json, double-click START HERE again.
- Macs that aren't on your Apple ID: host the "Mortgage Rate Tracker Updates" folder on any https site and
  put that address on the first line of ~/Library/Application Support/MortgageRateTracker/channel
  on each of those Macs (create the file if it doesn't exist).
- Log: ~/Library/Application Support/MortgageRateTracker/updater.log

YOUR ADDRESSES
- No addresses are built into the app. Everyone, including you, enters their own on the setup page
  (or later with the pencil button in the popup). They are stored only in Safari on that Mac; the only
  network request is the rate download. The installer is the same for everyone, so it's safe to share.

SIGNING (optional)
If a "Developer ID Installer" certificate is in your Keychain (paid Apple Developer account), the build
signs the .pkg automatically so it opens without warnings. Notarizing is a separate Apple step.

WHAT IT DOES
- Toolbar badge: current 30-yr benchmark (green when either property reaches its target rate).
- Popup: 30-yr / 15-yr rates for two properties, week-over-week change, 3M/6M/1Y chart, per-property
  rate alerts, and a refinance calculator (payment change, break-even, interest + costs to payoff, LTV,
  jumbo / PMI / longer-term warnings).
- Primary rates = Freddie Mac weekly benchmark. Secondary rates are an ESTIMATE: benchmark + an editable
  premium (default 0.50 pts; commonly 0.5-0.75). Get a lender quote before deciding.

EXTRAS (support/other-tools/)
install.command (build and install straight from source on this Mac, no .pkg), uninstall.command (removes the app),
use-dark-icon.command (run first for the dark MT icon).

TROUBLESHOOTING
- Extension missing in Safari: quit and reopen Safari; confirm Allow Unsigned Extensions is on.
- Build log: ~/Library/Application Support/MortgageRateTracker/share-build/build.log
- Bundle IDs are forced to com.local.mortgageratetracker(.Extension) on every build.
