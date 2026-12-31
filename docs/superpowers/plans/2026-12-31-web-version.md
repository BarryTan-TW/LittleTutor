# LittleTutor 網頁版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出免安裝、可離線的 LittleTutor 網頁版，Android app 不變。

**Architecture:** `web/index.html` 內含全部樣式、畫面與邏輯。純邏輯在 `<script id="core">`（不碰 DOM，匯出 `globalThis.LittleTutorCore`），介面在 `<script id="app">`（單一 `state`，動作函式修改後重繪）。`sw.js` 提供離線快取，GitHub Actions 發布到 Pages。

**Tech Stack:** 原生 HTML/CSS/JS、Web Speech API、Canvas、localStorage、Service Worker、Node 22 內建 `node:test`、本機 Chrome（DevTools Protocol）。

**Spec:** `docs/superpowers/specs/2026-12-31-web-version-design.md`

## Global Constraints
- `app/` 不得有任何變更；不新增任何套件或建置步驟。
- `index.html` 單獨以 `file://` 開啟時必須可用；執行期間不得請求外部網域。
- 介面文字為繁體中文，沿用 `docs/spec/` 的文案；使用者輸入只能用 `textContent` 或 `value` 放入畫面。
- 儲存鍵 `littletutor.v1`；備份檔名 `littletutor-backup-YYYYMMDD.json`。
- 配色 `#425A8C`、`#2F6C5F`；正確 `#2E7D32`、錯誤 `#C62828`；觸控目標至少 48px，✓／✗ 為 72px；兩欄條件為寬度 ≥600px 或橫向。
- 語速 0.5–2.0，預設 1.0；`testingMode` 預設 `MANUAL_CONFIRM`；`allowOnlineVoice` 預設 `false`。
- 動到使用者資料的刪除、清除、匯入都要先確認，並說明會失去什麼。

## Review Focus
1. 瀏覽器停用 `localStorage`（存取即拋出例外）：app 仍可開啟與測驗，並持續顯示無法保存的警告。（Task 3）
2. 課文名稱或字詞含 `<img src=x onerror=…>`：原樣顯示為文字。（Task 3）
3. 兩個分頁同時使用：後存的成績不會蓋掉另一分頁新增的課文。（Task 4）
4. 語音清單晚載入或朗讀事件不觸發：測驗不會卡住。（Task 4）
5. 字詞含罕用字（surrogate pair，如「𠮷」）：只算一格，不顯示亂碼。（Task 1）

---

### Task 1: 純邏輯核心

**Files:** Create `web/index.html`（骨架與 `<script id="core">`）、`web/tests/load-core.mjs`、`web/tests/core.test.mjs`

**Interfaces — Produces**（`LittleTutorCore`；所有 `data` 函式回傳新物件，不修改輸入）：
- `parseWords(input): string[]`、`titleError(title, otherTitles): string|null`、`chars(word): string[]`、`zhuyin(char): string`
- `createData(id): Data`（使用者「訪客」）、`isDuplicateUserName(data, name): boolean`
- `addUser(data, name, id)`（並切換過去）、`switchUser(data, id)`、`deleteUser(data, id)`（最後一位時原樣回傳）、`currentUser(data): User`
- `saveUnit(data, {id, title, words})`（id 存在為編輯，改名同步成績；否則加到最後）、`deleteUnit(data, id)`、`moveUnit(data, id, delta)`
- `addRecord(data, userId, record)`、`clearRecords(data, unitTitle|null)`、`latestPercent(user, title): number|null`
- `historyFor(user, unitTitle|null): { records, words: {word,total,correct,wrong,errorRate}[], summary: {count, latest, average, best} }`（百分比無條件捨去取整數，同 app；沒有紀錄時為 null）
- `newRound(words, practice, random)`、`answer(round, isCorrect)`（已 `advancing` 或 `finished` 時原樣回傳）、`advance(round)`、`roundResults(round)`；`Round = {words, index, answers, practice, advancing, finished}`
- `parseData(text): {ok:true,data}|{ok:false,error}`、`backupName(date): string`
- `pickVoice(voices, allowOnline): {status:'READY'|'ONLINE_BLOCKED'|'UNAVAILABLE', voice}`

- [ ] **Step 1: 寫測試。** `load-core.mjs` 用正規表示式取出 `<script id="core">`，以 `vm.runInThisContext` 執行後匯出 `LittleTutorCore`。測試斷言：
  - `parseWords(' 春天、花朵，春天;\n山 ')` → `['春天','花朵','山']`；`chars('𠮷')` 長度為 1
  - `titleError('  ', [])` → `請輸入課文名稱`；`titleError(' A ', ['A'])` → `已有同名課文，請換一個名稱`
  - 改名後成績的 `unitTitle` 跟著改；刪課文只刪該課成績；移動到兩端以外時不變
  - `' amy '` 與 `Amy` 重複；最後一位使用者刪不掉；刪除目前使用者後切到第一位
  - 字詞分析依錯誤率降冪、錯誤次數降冪、字詞排序
  - `answer` 連續呼叫兩次只記錄第一次；最後一題 `advance` 後 `finished` 為 true；未作答算錯
  - `parseData` 可還原 `JSON.stringify(data)`；拒絕非 JSON、`version: 2`、`units` 非陣列、空的 `users`、`currentUserId` 不存在、重複的 id
  - `pickVoice`：本機 zh-CN 優先於連網 zh-TW；只有連網且未允許 → `ONLINE_BLOCKED`；只有 zh-HK → `UNAVAILABLE`；`zh_TW` 視同 `zh-TW`
- [ ] **Step 2:** `node --test web/tests/core.test.mjs`，預期失敗（缺 `index.html`）。
- [ ] **Step 3:** 實作核心。注音表由 `ZhuyinHelper.kt` 轉出。語音排序為本機 TW → CN → 其他中文，再來才是連網的同樣順序；排除 `zh-HK`、`yue*`。
- [ ] **Step 4:** 再跑一次，預期全部通過。
- [ ] **Step 5:** Commit `Web: core logic`。

### Task 2: 畫面測試工具

**Files:** Create `web/tests/ui.mjs`

**Interfaces — Produces:** `node web/tests/ui.mjs [名稱]`；內部提供 `test(name, {width, height, url, init}, async page => …)`，`page` 有 `eval(js)`、`click(選取器或按鈕文字)`、`type(選取器, 文字)`、`reload()`、`offline(bool)`、`screenshot(name)`、`requests`。`init` 在頁面載入前執行（用來假造語音或停用 storage）。

- [ ] **Step 1:** 以 Node 內建 `WebSocket` 連線 `google-chrome --headless=new --remote-debugging-port=0`，使用暫時的使用者資料夾，結束時清除。`url` 可為 `file` 或 `http`（內建靜態伺服器，localhost 可用 Service Worker）。截圖存到 `os.tmpdir()`。任何頁面例外都算失敗。
- [ ] **Step 2:** 加入 `opens`：以 `file` 開啟，`document.title === '小小家教'`。執行並確認通過。
- [ ] **Step 3:** Commit `Web: browser test harness`。

### Task 3: 首頁、課文編輯、使用者與設定

**Files:** Modify `web/index.html`（樣式與 `<script id="app">`）、`web/tests/ui.mjs`

**Interfaces — Produces:** `state`、`update(patch)`、`commit(fn)`（先重新讀取 storage，套用 `fn(data)` 再寫入；失敗時設 `state.saveError`）、`openDialog(name, params)`、`closeDialog()`、`confirmDialog({title, message, action, onConfirm})`、`toast(text)`、`el(tag, props, ...children)`（字串子節點一律轉成文字節點）

- [ ] **Step 1: 寫畫面測試**
  - `unit-crud`：新增、改名、移動、刪除（有確認），重新整理後仍在；同名時顯示錯誤且「儲存」停用
  - `users-settings`：新增使用者即切換；最後一位不可刪；模式與語速重新整理後仍在
  - `xss`：名稱為 `<img src=x onerror="window.bad=1">` 時，`window.bad` 為 undefined，畫面顯示原文
  - `no-storage`：`init` 讓 `localStorage` 拋出例外；可新增課文，並看到「無法保存」警告
  - `corrupt`：預先放入壞資料；看到錯誤畫面，原始內容未被改動，選擇重新開始並確認後才清除
  - `back`：開啟對話框後 `history.back()` 只關閉對話框
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 依 `home.md`、`unit-editor.md`、`settings.md` 與設計文件實作。對話框用 `<dialog>`；返回鍵用 `history.pushState`／`popstate`。編輯頁提示：`小技巧：用手機「從照片複製文字」，再貼到這裡。`
- [ ] **Step 4:** 執行，預期通過。
- [ ] **Step 5:** Commit `Web: home, unit editor and settings`。

### Task 4: 測驗、語音與畫板

**Files:** Modify `web/index.html`、`web/tests/ui.mjs`

**Interfaces — Consumes:** Task 1 的回合與語音函式；Task 3 的 `commit`、`confirmDialog`。**Produces:** `startTest(unitId)`、`speak(word)`

- [ ] **Step 1: 寫畫面測試**（以 `init` 假造 `speechSynthesis`）
  - `manual-test`：連點 ✓ 只前進一題；完成後只有一筆成績；答錯的字出現在「需要加強」；「練習錯字」不增加成績；其後「再測一輪」使用全部字詞
  - `board`：按「對答案」前沒有 ✓／✗；點一下畫布算一筆；按下後不能再畫；改變視窗大小後字跡仍在；下一題時清空
  - `zhuyin-hidden`：顯示答案前畫面沒有注音，顯示後才有
  - `speech`：每題朗讀一次；語音清單延遲載入可用；沒有語音時顯示警告且可做完；連網語音在開關關閉時從未被使用
  - `two-tabs`：測驗中由外部寫入新課文；完成後課文與成績都在
  - `exit`：測驗中按返回會詢問「結束測試？」
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 依 `writing-test.md` 與設計文件實作。筆畫以 0–1 的比例座標保存，用 Pointer Events 與 `touch-action: none`；換題以 400 毫秒計時，離開時取消。
- [ ] **Step 4:** 執行，預期通過。
- [ ] **Step 5:** Commit `Web: dictation test, speech and writing board`。

### Task 5: 成績與備份

**Files:** Modify `web/index.html`、`web/tests/ui.mjs`

- [ ] **Step 1: 寫畫面測試**
  - `history`：單課與全部成績數字正確；展開可看錯字；清除單課不影響其他課；空狀態文字為 `還沒有考試紀錄`
  - `backup`：匯出內容經 `parseData` 後與現有資料相同；清空後匯入可還原；壞檔案顯示錯誤且資料不變；確認視窗列出使用者、課文、成績數量
  - `backup-reminder`：最早成績已滿 30 天且從未匯出，或上次匯出已超過 30 天時顯示；匯出後消失；昨天才有第一筆成績時不顯示
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 依 `history.md` 與設計文件實作。`lastBackupAt` 為空時，從最早一筆成績起算 30 天。匯出用 Blob 下載，匯入用檔案選擇器。
- [ ] **Step 4:** 執行，預期通過。
- [ ] **Step 5:** Commit `Web: history and backup`。

### Task 6: 離線、版面與發布

**Files:** Create `web/sw.js`、`web/manifest.webmanifest`、`web/icons/icon-192.png`、`web/icons/icon-512.png`、`.github/workflows/web.yml`；Modify `web/index.html`、`web/tests/ui.mjs`

- [ ] **Step 1: 寫畫面測試**
  - `offline`：以 `http` 開啟並等 Service Worker 接手，離線後重新整理，仍可新增課文並完成測驗
  - `no-external`：走完全部流程，`requests` 只有同源、`file:`、`blob:`、`data:`
  - `layout`：360×640、800×360、1280×800 下，首頁、編輯、測驗、結果、成績、設定皆無水平捲動，主要按鈕可捲動到且未被遮住；逐張檢視截圖
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 實作。`sw.js` 的網頁請求網路優先、3 秒逾時改用快取，只刪除自己前綴的舊快取；只在 `https:` 或 `localhost` 註冊。圖示由 app 圖示放大或重繪。iPhone/iPad 且非主畫面模式時顯示可關閉的提示；支援時呼叫 `navigator.storage.persist()`。
- [ ] **Step 4:** 工作流程：`web/**` 有變更時跑 `node --test web/tests/core.test.mjs`；只有 `main` 才發布，且只上傳 `index.html`、`sw.js`、manifest、`icons/`。
- [ ] **Step 5:** 執行 `node --test web/tests/core.test.mjs && node web/tests/ui.mjs`，預期全部通過。
- [ ] **Step 6:** Commit `Web: offline support and Pages deployment`。

### Task 7: 文件

**Files:** Create `docs/adr/0010-web-version.md`、`docs/spec/web.md`；Modify `docs/adr/README.md`、`docs/spec/README.md`、`docs/spec/writing-test.md`、`AGENTS.md`、`README.md`

- [ ] **Step 1:** 寫 ADR 與 spec；修正 `writing-test.md` 的注音描述（顯示答案後才出現）；AGENTS 加入 `web/` 說明與測試指令；README 中英文加入使用方式與 iPhone/iPad 注意事項。
- [ ] **Step 2:** `git diff --stat main -- app/` 預期沒有輸出。
- [ ] **Step 3:** Commit `Docs: web version`。
