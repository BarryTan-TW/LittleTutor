# LittleTutor

[English](#english) | [繁體中文](#繁體中文)

---

<a name="english"></a>
## English

LittleTutor is an integrated Android dictation and learning companion designed for elementary school students, focusing on mastering Chinese vocabulary and characters. It combines on-device OCR text recognition, interactive handwriting tests with zhuyin (phonetics) assistance, and personalized progress tracking to bridge physical textbooks with digital learning.

This app aims to act as a "personal tutor," helping children review their lessons systematically while providing parents with clear learning data.

### 📸 Screenshots

| Home | Manage Units | Camera / OCR | Lasso Selection |
| :---: | :---: | :---: | :---: |
| ![Home](screenshots/home.png) | ![Manage](screenshots/home2.png) | ![Camera](screenshots/camera.png) | ![Lasso](screenshots/ocr_lasso.png) |

| Handwriting Test | Test Mode | Round Result | Analytics |
| :---: | :---: | :---: | :---: |
| ![Handwriting](screenshots/test.png) | ![Testing](screenshots/new_test.png) | ![Result](screenshots/test_result.png) | ![History](screenshots/history.png) |

### 🚀 Core Features

#### 📸 Rapid Textbook Digitization
*   **Text Recognition (OCR):** Powered by Google ML Kit Chinese text recognition, capture textbook photos to recognize text directly on-device.
*   **Lasso Selection for Question Banks:** Use "tap" or "lasso" selection to precisely pick words from photos, allowing for quick creation or expansion of lesson units.
*   **Structured Management:** Custom lesson titles to organize vocabulary systematically; duplicate titles are rejected, and photos can be picked from a grid of previous captures.

#### ✍️ Interactive Dictation Tests
*   **AI Handwriting Recognition:** Built-in digital writing board with a Tian-zi-ge (田字格) guide where students practice handwriting. The system automatically evaluates handwriting strokes on-device and provides instant feedback.
*   **Multiple Testing Modes:**
    *   **Writing Board:** AI automatically evaluates correctness on screen.
    *   **Manual Confirm:** For paper-based dictation or self-assessment; parents or students can reveal answers and score with large ✓/✗ buttons.
*   **Zhuyin Phonetic Assistance:** Automatically displays Zhuyin alongside vocabulary to guide young learners.
*   **Speech Synthesis Support:** Integrated TTS technology automatically reads questions, with adjustable speech rates (0.5x - 2.0x) to suit different learning stages. Tap "再聽一次" to hear a word again.
*   **Auto-save & Wrong-word Practice:** Each finished round is saved to history automatically, and "練習錯字" starts a practice round with only the words written wrong.

#### 📊 Learning Analytics
*   **Score History:** Detailed logs of every test, including timestamps, accuracy, and specific results.
*   **Weakness Analysis:** Automatically identifies "words needing improvement," sorted by error rate, helping students target difficult areas.
*   **Multi-User Management:** Supports multiple student profiles, keeping learning records and question banks separate for each child. Deleting a profile asks for confirmation, and the last profile cannot be deleted.

#### 📱 Phones & Tablets
*   Adaptive layouts for portrait, landscape, and tablets (two-pane writing test and history on wide screens).
*   The testing mode and speech rate are remembered between launches.

### 🌐 Web Version

[`web/index.html`](web/index.html) runs in a browser on phones, tablets and computers, with nothing to install and no account.

*   **Hosted:** once GitHub Pages is enabled (Settings > Pages > Source: GitHub Actions), it is published to <https://barrytan-tw.github.io/LittleTutor/>. After the first visit it also works offline.
*   **Single file:** download `index.html` and open it in a desktop browser.
*   **Different from the app:** no photo OCR, and on the writing board you check the answer and mark ✓/✗ yourself.
*   **Your data stays in that browser.** It is not synced between devices or with the app. Use 設定 > 匯出備份 regularly. On iPhone/iPad, add the page to the home screen before creating units, because Safari may clear data of sites that are rarely used.
*   Online voices are off by default, because they send the spoken words to the browser's speech provider.

### 🛠 Tech Stack

*   **Language:** Kotlin
*   **Architecture:** MVVM (Model-View-ViewModel) pattern.
*   **UI Framework:** Jetpack Compose (Modern declarative UI with Material 3).
*   **AI/ML Engines:** Google ML Kit (On-device Chinese Text Recognition for textbook OCR and handwriting stroke recognition).
*   **Data Storage:** Custom file-based persistence (CSV & Text storage).
*   **Speech:** Android TextToSpeech (TTS).
*   **Asynchronous:** Kotlin Coroutines & Flow.

### 🔧 Build & Test

Contributors and AI agents: start with [AGENTS.md](AGENTS.md), then [ADRs](docs/adr/README.md) and [feature specs](docs/spec/README.md).

```bash
bash gradlew testDebugUnitTest assembleDebug
```

---

<a name="繁體中文"></a>
## 繁體中文

LittleTutor（小老師）是一款專為小學生設計的整合式 Android 聽寫學習夥伴，專注於國語生字與詞彙的掌握。它結合了高精準度的本機 OCR 文字辨識、注音輔助、互動式手寫測試與個人化進度追蹤，將實體教科書與數位學習接軌。

本應用程式致力於扮演「個人家教」的角色，協助孩子有系統地複習課文，同時為家長提供清晰的學習數據。

### 📸 介面截圖

| 首頁 | 課文管理 | 拍照辨識 | 曲線圈選 |
| :---: | :---: | :---: | :---: |
| ![首頁](screenshots/home.png) | ![管理](screenshots/home2.png) | ![拍照](screenshots/camera.png) | ![圈選](screenshots/ocr_lasso.png) |

| 手寫測試 | 測試模式 | 單輪結果 | 歷史統計 |
| :---: | :---: | :---: | :---: |
| ![手寫](screenshots/test.png) | ![測試](screenshots/new_test.png) | ![結果](screenshots/test_result.png) | ![歷史](screenshots/history.png) |

### 🚀 核心功能

#### 📸 課文快速數位化
*   **照片文字辨識 (OCR)：** 使用 Google ML Kit 本機中文辨識技術，直接拍攝課文即可辨識文字。
*   **圈選建立題庫：** 提供「點擊」或「曲線圈選 (Lasso)」功能，讓使用者能從照片中精準選取需要的詞彙，快速建立或擴增課文單元。
*   **結構化管理：** 自定義課文名稱，將詞彙有系統地分類管理；課文名稱不可重複，也能從先前拍攝的照片中挑選。

#### ✍️ 互動式聽寫測試
*   **AI 手寫辨識：** 內建附有田字格的數位畫板，學生可直接在螢幕上手寫練習。系統會自動在裝置端比對書寫結果，提供即時回饋。
*   **多種測試模式：**
    *   **畫板書寫：** 由系統自動辨識筆畫並評分。
    *   **自行確認：** 適用於紙筆聽寫或自我評量，支援顯示答案切換，並提供顯著的「✓ 正確 / ✗ 錯誤」按鈕供家長或學生批改。
*   **注音符號輔助：** 題目提供生字注音輔助顯示，協助低中年級學童正確拼讀。
*   **語音朗讀輔助：** 結合 TTS 技術自動朗讀題目，並可調整語速（0.5x - 2.0x），適應不同學習階段；按「再聽一次」可重聽。
*   **自動儲存與練習錯字：** 每輪測驗完成後自動存入成績紀錄，按「練習錯字」即可只練習寫錯的字。

#### 📊 學習成效分析
*   **歷史成績記錄：** 詳細記錄每一次測試的時間、正確率與具體結果。
*   **弱點分析：** 系統會自動統計「需要加強的字詞」，根據失敗率排序，幫助學生針對難點進行重複練習。
*   **多使用者管理：** 支援多個學生檔案，每位孩子的學習記錄與題庫皆獨立保存。刪除前會再次確認，且至少保留一位使用者。

#### 📱 手機與平板
*   直向、橫向與平板皆有適合的版面（寬螢幕下聽寫與成績頁採雙欄顯示）。
*   測試方式與語速會在重新開啟 App 後保留。

### 🌐 網頁版

[`web/index.html`](web/index.html) 可在手機、平板與電腦的瀏覽器使用，免安裝、免帳號。

*   **網址版：** 啟用 GitHub Pages（Settings > Pages > Source 選 GitHub Actions）後，會發布到 <https://barrytan-tw.github.io/LittleTutor/>。第一次開啟後可離線使用。
*   **單一檔案版：** 下載 `index.html`，用電腦瀏覽器開啟即可。
*   **與 App 的差異：** 沒有拍照辨識；畫板書寫後由孩子或家長對答案，再按 ✓／✗。
*   **資料只存在該瀏覽器**，不會在裝置之間或與 App 同步，請定期使用「設定 > 匯出備份」。iPhone/iPad 請先加入主畫面再建立課文，因為 Safari 可能清除久未使用網站的資料。
*   連網語音預設關閉，因為它會把要唸的字詞傳給瀏覽器的語音服務商。

### 🛠 技術棧

*   **開發語言：** Kotlin
*   **架構：** MVVM (Model-View-ViewModel) 模式。
*   **UI 框架：** Jetpack Compose (現代化聲明式 UI，Material 3)。
*   **AI/ML 引擎：** Google ML Kit (本機中文文字辨識，應用於課文拍照 OCR 與手寫筆畫辨識)。
*   **資料儲存：** 基於檔案系統的自定義持久化方案 (CSV & Text 存儲)。
*   **語音技術：** Android TextToSpeech (TTS)。
*   **異步處理：** Kotlin Coroutines & Flow。

### 🔧 建置與測試

開發者與 AI 助手請先閱讀 [AGENTS.md](AGENTS.md)，再看 [架構決策 ADR](docs/adr/README.md) 與 [功能規格](docs/spec/README.md)。

```bash
bash gradlew testDebugUnitTest assembleDebug
```
