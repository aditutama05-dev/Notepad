# Security Policy

## Supported versions

Security fixes are applied to the latest version on the `main` branch and the latest published Android release.

## Reporting a vulnerability

Please do not publish exploitable security details in a public issue. Use GitHub's private vulnerability reporting for this repository when it is available, or contact the repository maintainer privately through GitHub.

Include the affected version, Android or browser environment, reproduction steps, and potential impact. Do not include real personal notes, recovery keys, PINs, or private attachments.

## Security design and limitations

- Regular notes and attachments are stored locally in browser IndexedDB or the Android application's private WebView storage. There is no account service or remote notes database.
- Private Space encrypts its serialized contents using AES-GCM with a 256-bit key derived through PBKDF2-HMAC-SHA-256 (310,000 iterations) and a random salt. AES-GCM uses a fresh random 96-bit IV for each encryption.
- New Private Space vaults require a six-digit PIN; existing four-digit vaults remain compatible until their PIN is changed. A PIN is a convenience unlock secret, not a strong account password. Anyone with a copy of the local encrypted database may attempt offline PIN guesses. Keep the Recovery Key private and store it separately.
- A compromised device, malicious browser extension, rooted device, modified application, or malicious script running in the same origin may access data while it is unlocked.
- The Content Security Policy restricts script execution to same-origin external scripts. Inline JavaScript has been moved to `app.js`; inline styles remain allowed for the existing interface.
- Android builds disable cleartext network traffic and Android automatic application backups. Export important notes yourself before uninstalling or changing devices.
- Android production APKs must be signed with the persistent private release keystore. The keystore must never be committed to this public repository or attached to a public release.

## Release signing

The repository Actions workflow expects the private signing material in encrypted repository Actions secrets named `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. See [SIGNING-SETUP.md](SIGNING-SETUP.md). Losing the keystore means future updates cannot retain the same Android signing identity.
