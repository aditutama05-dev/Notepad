# Security Policy

## Supported versions

Security fixes are applied to the latest version on the `main` branch and the currently deployed website/PWA.

## Reporting a vulnerability

Please do not publish exploitable security details in a public issue. Use GitHub's private vulnerability reporting for this repository when it is available, or contact the repository maintainer privately through GitHub.

Include the affected website version, browser and operating-system environment, reproduction steps, and potential impact. Do not include real personal notes or private attachments.

## Security design and limitations

- Notes and attachments are stored locally in the browser's IndexedDB. The optional Google Drive backup stores a single JSON archive in the account's private appDataFolder using the narrow drive.appdata OAuth scope.
- Google Drive access tokens are held only in page memory, not persisted in IndexedDB or localStorage. OAuth may require reconnecting after a page reload or browser data removal.
- Cloud backups contain the full note contents and attachment data. They are not end-to-end encrypted by this application; protect the Google account and device accordingly.
- A cloud/local revision mismatch pauses automatic uploads. The user must explicitly choose whether to keep the device copy or replace it with the cloud copy.
- A compromised device, malicious browser extension, or malicious script running in the same origin may access data while the site is open.
- The Content Security Policy restricts script execution to same-origin external scripts. Inline JavaScript is not used; inline styles remain allowed for the existing interface.
- The Service Worker caches the application shell for offline use. Cached application code is not a substitute for keeping the browser and device updated.
- A Google Drive backup is a second copy, not a substitute for account security or a tested recovery path. Clearing browser/site data removes the local copy; cloud recovery requires a valid configured OAuth client and Google authorization.
