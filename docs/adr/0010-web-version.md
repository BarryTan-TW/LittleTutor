# ADR-0010: Separate web version as one dependency-free HTML file

- **Status:** Accepted
- **Date:** 2026-12-31

## Context
Parents want to open a browser, set up units and let the child practise, without installing
an app. The Android app stays as it is.

## Decision
- The web version lives in `web/` and shares no code or data with `app/`.
- `web/index.html` holds all styles, markup and logic: plain HTML/CSS/JS with no framework,
  packages or build step. It must also work when downloaded and opened as a single file.
- Pure logic is in `<script id="core">` (no DOM) and is tested with `node --test`. The UI in
  `<script id="app">` has one `state` object. Stored data changes only through `commit()`,
  which applies each change to the latest stored data, so two tabs do not overwrite each other.
- Data is one validated JSON value in `localStorage` (`littletutor.v1`). Unreadable data is
  never overwritten without confirmation. Backups are exported and imported as files.
- `sw.js` makes the hosted page work offline. GitHub Actions publishes to GitHub Pages.
- A Content-Security-Policy blocks external requests. Online speech voices send words to a
  third party, so they are used only after a parent turns them on.
- There is no OCR. On the writing board the child compares with the answer, then marks ✓/✗.

## Consequences
- Behavior shared with the app has to be changed in both places.
- User text must be added as text nodes (`el()`), never as HTML.
- Browsers can clear site data, so backup stays prominent in settings.
- A new data format needs a new `version` and a migration in `parseData`.
- Adding OCR or cloud sync needs a new ADR.
