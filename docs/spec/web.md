# Spec: Web version

- **Status:** Implemented
- **Code:** `web/index.html`, `web/sw.js`, `.github/workflows/web.yml`
- **Related ADRs:** 0003, 0006, 0007, 0010

## Goal
A parent opens a browser, adds units and lets the child practise, with no install or account.

## Behavior
Home, unit editor, test, history and settings follow the other specs, except:

- **Units:** no photos or OCR. A tip suggests pasting text copied from a photo.
- **Home:** 全部成績 opens the history of all units. ⋮ opens a dialog with the unit actions.
- **Writing board:** the child writes, then presses 對答案. The board locks, the answer appears
  and ✓/✗ become available half a second later, so a double tap cannot mark the word. There is no recognition. Rotating keeps the writing in proportion.
- **Speech:** only offline Chinese voices by default (zh-TW, zh-CN, other; never Cantonese).
  允許連網語音 in settings (off by default) allows online voices when no offline one exists.
  Without a usable voice, a warning is shown and the test still works.
- **Backup:** 匯出備份 downloads all data. 匯入備份 checks the file, shows its counts and, after
  confirmation, **replaces** everything. A reminder appears after 30 days without a backup.
- **Saving problems:** a permanent warning with 立即匯出. The result screen says when a score
  could not be saved. Unreadable data shows a recovery screen and is left untouched.
- **Tabs:** each tab keeps its own current user; changes from other tabs are merged in.
- **iPhone/iPad:** Home suggests adding the page to the home screen before creating units.
- Reloading or closing during a round loses that round; the browser asks first if it can.

## Acceptance criteria
- [ ] After one online visit, the page works offline, including after a reload.
- [ ] `index.html` alone works when opened as a file in desktop Chrome.
- [ ] Exporting, clearing and importing restores the same data; a bad file changes nothing.
- [ ] A double tap on ✓ or 對答案 never skips a word, and a normal round is saved exactly once.
- [ ] Nothing is requested from another domain, and online voices are unused unless allowed.
- [ ] Phone portrait, phone landscape and tablet layouts are not clipped.

## Testing
```bash
node --test web/tests/core.test.mjs   # logic
node web/tests/ui.mjs                 # browser flows, needs Chrome
```
Real iPhone/iPad behavior and real voices must be checked by hand.
