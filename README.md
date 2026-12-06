# Notepad

**Try the live website:** https://aditutama05-dev.github.io/Notepad/

A lightweight, responsive, dark-mode notepad website. Notes and attachments are stored locally in the browser using IndexedDB.

## Current features

- Create, edit, search, sort, and automatically save notes.
- Pin and favorite notes.
- Assign a folder label to a note.
- Archive notes and restore them.
- Move notes to Trash, restore them, or permanently delete them.
- Keep up to 30 previous text revisions per note.
- Focus Mode, writing statistics, font size, and line-spacing controls.
- Optional Indonesian voice dictation where the browser supports Web Speech API.
- Attach images, audio, video, PDF, DOCX, and other files. Browser preview depends on file type and browser support.
- Download an individual note as TXT, Markdown, HTML, or JSON.
- Export a complete JSON backup, including attachments, and import that backup.
- Import TXT, Markdown, HTML, JSON backups, PDF, and DOCX. PDF and DOCX are currently imported as downloadable/viewable attachments, not converted into editable text.
- Installable PWA shell with basic offline loading after the app has been cached.

## Storage and privacy

This is a local-first website. Notes and attachments are stored in the current browser profile and website origin. They are not synchronized to a server. Clearing browser data, changing browser, or changing device can make local data unavailable. Download a complete backup regularly and keep it somewhere safe.

The current version does not yet provide encrypted private notes or PIN protection. Do not store highly sensitive information in it until encrypted storage and recovery have been implemented and tested.

## Run locally

Serve the repository root with a local web server, for example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy with GitHub Pages

The workflow in `.github/workflows/pages.yml` checks the static site and deploys it to GitHub Pages when changes are pushed to `main`.

In repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

## License

MIT. See [LICENSE](LICENSE).
