# Notepad

A lightweight, offline-first notes app for the web and Android. The application uses a dark interface and stores notes and attachments locally on the device.

- **Web app:** https://aditutama05-dev.github.io/Notepad/
- **Android APK:** download the latest `.apk` from [GitHub Releases](https://github.com/aditutama05-dev/Notepad/releases/latest).
- **Latest published Android release:** `v1.0.1` — larger mobile controls and corrected Android Back navigation.
- **Next release:** persistent release signing, stricter script policy, Android backup/network hardening, and automated security checks. The signed release is published after the two repository signing secrets are configured.
- **Source code:** this repository.

## Download and install on Android

1. Open the [latest Notepad release](https://github.com/aditutama05-dev/Notepad/releases/latest).
2. Download the file named `Notepad-<version>-android.apk`.
3. Open the downloaded APK on your Android device.
4. If Android asks, allow installation from this source, then confirm installation.

The currently published `v1.0.1` APK is debug-signed. The next production release (`v1.0.2`) uses a persistent release key. Configure the two encrypted repository secrets using [SIGNING-SETUP.md](SIGNING-SETUP.md) before starting that release; the workflow stops rather than publishing a temporary debug-signed APK if signing secrets are missing. Until a signed release is published, Android may require uninstalling the old APK before installing a differently signed build. **Uninstalling the app can delete its locally stored notes and attachments. Export important notes before uninstalling.**

## Features

- Create, edit, search, sort, and automatically save notes.
- Pin notes with a filled, highlighted pin indicator.
- Organize notes in folders. Removing a folder does not silently delete its notes.
- Trash with per-note restore and permanent deletion.
- Select multiple notes by long-pressing a card (800 ms) or using the home menu. Selected notes can be deleted, downloaded, or moved to the Private Space.
- Undo/redo and writing statistics.
- Attach images, audio, video, PDFs, documents, and other files. Attachment selection, preview, playback, replacement, ordering, deletion, and download depend on browser and device support.
- Export one or multiple notes as TXT, Markdown, HTML, or JSON. JSON exports include attachments.
- Import text, Markdown, HTML, JSON, PDF, DOCX, and other files. Unsupported document formats are retained as attachments.
- Private Space protected with AES-GCM encryption, PBKDF2-derived keys, a six-digit PIN for new Private Space vaults (existing vaults keep their current PIN until changed), a Recovery Key, PIN changes, and automatic locking after inactivity or when the app is left. The Recovery Key must be stored separately from the device.
- Installable PWA with a basic offline application shell.
- Android package built from the same web application using Capacitor.

## Storage and privacy

Regular notes and attachments are stored locally in IndexedDB in the browser profile or Android app sandbox. The application does not upload note contents to a server or synchronize them between devices.

Browser storage and Android app storage are separate. Notes created in the web app do not automatically appear in the APK, and vice versa. Clearing browser/site data, uninstalling the Android app, or changing devices can make local data unavailable. Export important notes before clearing data or uninstalling.

Private Space encrypts its contents before saving them to IndexedDB. The Recovery Key is shown when Private Space is created and should be kept in a safe, separate location. If both the PIN and Recovery Key are lost, Private Space data cannot be recovered. Security also depends on the device and operating system.

Camera access, recording, document previews, and media playback depend on Android permissions and WebView/browser support. The web app also applies a restrictive Content Security Policy and a no-referrer policy. See [SECURITY.md](SECURITY.md) for the security model and its limitations.

## Android APK releases

The Android wrapper uses Capacitor with application ID `com.aditutama.notepad`.

- APK releases are published on the [GitHub Releases page](https://github.com/aditutama05-dev/Notepad/releases).
- To create a release, run **Actions → Build Android APK and publish release → Run workflow** and enter a version tag such as `v1.0.0`.
- Pushing a version tag matching `v*` also starts the APK build and release workflow.
- The workflow packages the web app, generates the Android project, builds an installable APK, and attaches it to the GitHub Release.

The `v1.0.1` APK includes larger mobile headers, icons, touch targets, and improved Android Back handling for the note editor and folder dialogs. The Android workflow now pins its Capacitor build dependencies, runs an npm vulnerability audit, disables Android automatic app backups and cleartext network traffic, and verifies the APK signature before publishing. Production releases use a persistent private signing key. Follow [SIGNING-SETUP.md](SIGNING-SETUP.md) to add the two encrypted repository secrets. Never publish the keystore or its password in this repository.

## Testing

GitHub Actions validates the HTML structure, embedded JavaScript, manifest, and PWA files, then runs Playwright browser regression tests on mobile and desktop viewports. Tests cover note creation and autosave, Android Back handling in the editor, mobile header sizing, selection mode, long-press cancellation with browser Back, horizontal card gesture support, Trash navigation, import/export paths, attachment picker behavior, and offline PWA loading.

Automated browser tests do not replace physical-device testing on different Android versions and manufacturers.

## Run locally

Serve the repository with any static HTTP server. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Some browser APIs, including service workers and Web Crypto, require HTTPS or localhost.

## Deploy the website

The `.github/workflows/pages.yml` workflow validates and deploys the website to GitHub Pages after pushes to the `main` branch. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

## License

MIT. See [LICENSE](LICENSE).
