# Security Policy

## Supported versions

Security fixes are applied to the latest version on the `main` branch and the currently deployed website/PWA.

## Reporting a vulnerability

Please do not publish exploitable security details in a public issue. Use GitHub's private vulnerability reporting for this repository when it is available, or contact the repository maintainer privately through GitHub.

Include the affected website version, browser and operating-system environment, reproduction steps, and potential impact. Do not include real personal notes or private attachments.

## Security design and limitations

- Notes and attachments are stored locally in the browser's IndexedDB. There is no account service or remote notes database.
- A compromised device, malicious browser extension, or malicious script running in the same origin may access data while the site is open.
- The Content Security Policy restricts script execution to same-origin external scripts. Inline JavaScript is not used; inline styles remain allowed for the existing interface.
- The Service Worker caches the application shell for offline use. Cached application code is not a substitute for keeping the browser and device updated.
- Export important notes regularly. Clearing browser/site data or removing the browser profile can permanently remove locally stored notes.
