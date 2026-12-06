# Notepad

**Try the live website:** https://aditutama05-dev.github.io/Notepad/


A lightweight, responsive, dark-mode notepad website. The Alpha release focuses on writing notes with a minimal interface and local-first storage.

## Features

- Minimal black interface with responsive mobile and desktop layouts.
- Create, edit, and delete notes.
- Automatic saving to the browser using IndexedDB.
- Search notes by title and content.
- Sort by most recently or least recently updated.
- Export notes to JSON and import a JSON backup.
- No account, server database, or cloud synchronization.

## Run locally

This is a static website. Serve the repository root with any local web server, then open the local address in a modern browser.

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

IndexedDB requires a supported browser and a secure context (localhost is treated as secure). Notes are stored per browser and website origin. Clearing browser site data or changing browser/device can remove access to local notes, so export backups regularly.

## Deploy with GitHub Pages

The workflow in `.github/workflows/pages.yml` checks the static site and deploys it to GitHub Pages when changes are pushed to `main`.

In repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. After the workflow succeeds, the Pages URL appears in the repository's Pages settings.

## License

This project is released under the MIT License. See [LICENSE](LICENSE).
