/* Browser tests: node web/tests/ui.mjs [name]. Needs a local Chrome (or CHROME=/path/to/chrome). */
import assert from 'node:assert/strict';
import core from './load-core.mjs';
import { launch, serve } from './browser.mjs';

const KEY = 'littletutor.v1';
const tests = [];
const test = (name, options, run) => tests.push({ name, options, run });

const speech = (voices, delay = 0) => `
  window.spoken = [];
  const voices = ${JSON.stringify(voices)};
  let ready = ${delay} === 0;
  const synth = new EventTarget();
  synth.getVoices = () => (ready ? voices : []);
  synth.cancel = () => {};
  synth.speak = (u) => window.spoken.push({ text: u.text, voice: u.voice && u.voice.name, rate: u.rate });
  if (!ready) setTimeout(() => { ready = true; synth.dispatchEvent(new Event('voiceschanged')); }, ${delay});
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };`;
const LOCAL = { name: 'local', lang: 'zh-TW', localService: true };
const ONLINE = { name: 'online', lang: 'zh-TW', localService: false };
const DAY = 86400000;

function seed(change = (data) => data) {
  let data = core.createData('guest');
  data = core.saveUnit(data, { id: 'a', title: '第一課', words: ['山水', '太陽', '花朵'] });
  data = core.saveUnit(data, { id: 'b', title: '第二課', words: ['火'] });
  return change(data);
}
const record = (id, unitTitle, results, timestamp) => ({
  id, unitTitle, timestamp, results: Object.entries(results).map(([word, isCorrect]) => ({ word, isCorrect })),
});
const withRecords = (age = 1) => seed((data) => {
  const now = Date.now() - age * DAY;
  let next = core.addRecord(data, 'guest', record('r1', '第一課', { 山水: true, 太陽: false }, now));
  next = core.addRecord(next, 'guest', record('r2', '第一課', { 山水: true, 太陽: true }, now + 1000));
  return core.addRecord(next, 'guest', record('r3', '第二課', { 火: false }, now + 2000));
});
// Only seeds an empty store, so a reload keeps what the app saved.
const stored = (data, voices = [LOCAL], delay = 0) =>
  `${speech(voices, delay)} if (!localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(data))});`;
const board = (data) => ({ ...data, settings: { ...data.settings, testingMode: 'WRITING_BOARD' } });
const saved = (page) => page.eval(`JSON.parse(localStorage.getItem('${KEY}'))`);
const user = async (page) => core.currentUser(await saved(page));
const start = (page, title = '第一課') => page.click(`開始 ${title}`);
const at = (page, n, total) => page.sees(`${n} / ${total}`);
async function finishRound(page, total, isCorrect = () => true) {
  for (let i = 1; i <= total; i += 1) {
    await at(page, i, total);
    await page.click(isCorrect(i) ? '✓ 正確' : '✗ 錯誤');
  }
  await page.sees('回到首頁');
}
const ink = (page) => page.eval(`(() => { const c = document.querySelector('canvas');
  return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v === 255).length; })()`);

test('opens', {}, async (page) => {
  assert.equal(await page.eval('document.title'), '小小家教');
  await page.sees('還沒有課文');
});

test('unit-crud', {}, async (page) => {
  await page.click('新增課文單元');
  assert.equal(await page.eval(`document.querySelector('[data-key=save]').disabled`), true);
  await page.type('#unit-title', '第一課');
  await page.type('#unit-words', '春天、花朵，春天');
  await page.sees('2 個字詞');
  await page.click('儲存');
  await page.click('新增課文');
  await page.type('#unit-title', ' 第一課 ');
  await page.type('#unit-words', '山');
  await page.sees('已有同名課文，請換一個名稱');
  assert.equal(await page.eval(`document.querySelector('[data-key=save]').disabled`), true);
  await page.type('#unit-title', '第二課');
  await page.click('儲存');
  await page.sees('我的課文（2）');
  await page.click('更多操作 第二課');
  await page.click('上移');
  await page.click('更多操作 第一課');
  await page.click('編輯內容');
  await page.type('#unit-title', '改名');
  await page.click('儲存');
  await page.sees('改名');
  await page.reload();
  assert.deepEqual((await user(page)).units.map((u) => u.title), ['第二課', '改名']);
  await page.click('更多操作 改名');
  await page.click('刪除');
  await page.sees('刪除「改名」？');
  assert.equal((await user(page)).units.length, 2);
  await page.click('刪除');
  await page.sees('我的課文（1）');
});

test('users-settings', {}, async (page) => {
  await page.click('設定');
  await page.sees('至少要保留一位使用者。');
  await page.type('#user-name', '訪客');
  await page.sees('已經有這個名字了');
  await page.type('#user-name', '小明');
  await page.click('新增');
  await page.until(`JSON.parse(localStorage.getItem('${KEY}')).users.length === 2`);
  assert.equal((await user(page)).name, '小明');
  await page.click('[value=WRITING_BOARD]');
  await page.click('#online-voice');
  await page.click('完成');
  await page.sees('小明');
  await page.reload();
  const { settings } = await saved(page);
  assert.deepEqual(settings, { testingMode: 'WRITING_BOARD', speechRate: 1, allowOnlineVoice: true });
  await page.click('設定');
  await page.click('刪除 小明');
  await page.sees('刪除「小明」？');
  await page.click('刪除');
  await page.sees('至少要保留一位使用者。');
  assert.equal((await user(page)).name, '訪客');
});

test('xss', {}, async (page) => {
  const evil = '<img src=x onerror="window.bad=1">';
  await page.click('新增課文單元');
  await page.type('#unit-title', evil);
  await page.type('#unit-words', evil);
  await page.click('儲存');
  await page.sees(evil);
  assert.equal(await page.eval(`document.querySelectorAll('img').length`), 0);
  assert.equal(await page.eval('window.bad'), undefined);
});

test('no-storage', { init: `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });` }, async (page) => {
  await page.sees('無法保存');
  await page.click('新增課文單元');
  await page.type('#unit-title', '第一課');
  await page.type('#unit-words', '山');
  await page.click('儲存');
  await page.sees('我的課文（1）');
  await start(page);
  await finishRound(page, 1);
  assert.match(await page.text(), /成績無法保存/);
});

test('corrupt', { init: `if (!localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', '{broken');` }, async (page) => {
  await page.sees('資料無法讀取');
  assert.equal(await page.eval(`localStorage.getItem('${KEY}')`), '{broken');
  await page.click('重新開始');
  await page.click('取消');
  assert.equal(await page.eval(`localStorage.getItem('${KEY}')`), '{broken');
  await page.click('重新開始');
  await page.click('清除並重新開始');
  await page.sees('還沒有課文');
  assert.equal((await saved(page)).version, 1);
});

test('back', { init: stored(seed()) }, async (page) => {
  await page.click('設定');
  await page.sees('備份');
  await page.eval('history.back()');
  await page.until(`!document.querySelector('dialog[open]')`);
  await page.click('更多操作 第一課');
  await page.click('編輯內容');
  await page.sees('編輯課文');
  await page.eval('history.back()');
  await page.until(`!document.querySelector('dialog[open]')`);
  await start(page);
  await at(page, 1, 3);
  await page.eval('history.back()');
  await page.sees('結束測試？');
  await page.click('繼續測試');
  await at(page, 1, 3);
  await page.eval('history.back()');
  await page.click('結束');
  await page.sees('我的課文（2）');
  assert.equal((await user(page)).records.length, 0);
});

test('manual-test', { init: stored(seed()) }, async (page) => {
  await start(page);
  await at(page, 1, 3);
  await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.includes('正確')); b.click(); b.click(); })()`);
  await at(page, 2, 3);
  await new Promise((resolve) => { setTimeout(resolve, 500); });
  await at(page, 2, 3);
  await page.click('✗ 錯誤');
  await at(page, 3, 3);
  await page.click('✓ 正確');
  await page.sees('需要加強（1）');
  await page.sees('成績已自動儲存');
  let { records } = await user(page);
  assert.equal(records.length, 1);
  assert.deepEqual(records[0].results.map((r) => r.isCorrect), [true, false, true]);
  await page.click('練習錯字（1）');
  await finishRound(page, 1);
  await page.sees('錯字練習不列入成績');
  ({ records } = await user(page));
  assert.equal(records.length, 1);
  await page.click('再測一輪');
  await finishRound(page, 3);
  assert.equal((await user(page)).records.length, 2);
  await page.click('回到首頁');
  await page.sees('最近 100%');
});

test('board', { init: stored(board(seed())) }, async (page) => {
  await start(page);
  await page.sees('對答案');
  assert.doesNotMatch(await page.text(), /✓ 正確/);
  const blank = await ink(page);
  const box = await page.eval(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y }; })()`);
  await page.mouse('mousePressed', box.x + 40, box.y + 40);
  await page.mouse('mouseReleased', box.x + 40, box.y + 40);
  const dot = await ink(page);
  assert.ok(dot > blank, 'a single tap leaves a dot');
  await page.click('↶ 復原');
  assert.equal(await ink(page), blank);
  await page.mouse('mousePressed', box.x + 40, box.y + 40);
  await page.eval(`document.querySelector('[data-key=undo]').click()`); // another finger
  await page.mouse('mouseMoved', box.x + 90, box.y + 90);
  await page.mouse('mouseReleased', box.x + 90, box.y + 90);
  assert.equal(await ink(page), blank);
  await page.mouse('mousePressed', box.x + 40, box.y + 40);
  await page.mouse('mouseMoved', box.x + 150, box.y + 150);
  await page.mouse('mouseReleased', box.x + 150, box.y + 150);
  assert.ok(await ink(page) > dot);
  await page.resize(800, 360);
  await page.until(`document.querySelector('canvas').width > 300`);
  assert.ok(await ink(page) > blank, 'ink survives rotation');
  await page.click('對答案');
  await page.sees('✓ 正確');
  await page.eval('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))'); // board has resized
  const locked = await ink(page);
  const now = await page.eval(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y }; })()`);
  await page.mouse('mousePressed', now.x + 20, now.y + 60);
  await page.mouse('mouseMoved', now.x + 90, now.y + 60);
  await page.mouse('mouseReleased', now.x + 90, now.y + 60);
  assert.equal(await ink(page), locked);
  await page.click('✓ 正確');
  await at(page, 2, 3);
  assert.equal(await page.eval(`document.querySelector('[data-key=undo]').disabled`), true);
});

test('board-double-tap', { init: stored(board(seed())) }, async (page) => {
  await start(page, '第二課');
  await page.sees('對答案');
  const { x, y } = await page.eval(`(() => { const r = document.querySelector('[data-key=對答案]').getBoundingClientRect(); return { x: r.x + r.width * 0.75, y: r.y + r.height / 2 }; })()`);
  for (const wait of [150, 700]) {
    await page.mouse('mousePressed', x, y);
    await page.mouse('mouseReleased', x, y);
    await page.eval(`new Promise((done) => setTimeout(done, ${wait}))`);
  }
  await at(page, 1, 1);
  assert.deepEqual((await user(page)).records, []);
  await page.click('✓ 正確');
  await page.sees('回到首頁');
  assert.deepEqual((await user(page)).records[0].results, [{ word: '火', isCorrect: true }]);
});

test('zhuyin-hidden', { init: stored(seed((d) => core.saveUnit(d, { id: 'b', title: '第二課', words: ['火星'] }))) }, async (page) => {
  await start(page, '第二課');
  await page.sees('？');
  assert.doesNotMatch(await page.text(), /ㄏㄨㄛˇ|火/);
  await page.click('看答案');
  await page.sees('ㄏㄨㄛˇ');
});

test('speech', { init: stored(seed(), [LOCAL], 300) }, async (page) => {
  await start(page);
  await page.until('window.spoken.length === 1');
  await page.click('✓ 正確');
  await at(page, 2, 3);
  await page.click('🔊 再聽一次');
  const spoken = await page.eval('window.spoken');
  assert.equal(spoken.length, 3);
  assert.equal(spoken[1].text, spoken[2].text);
  assert.notEqual(spoken[0].text, spoken[1].text);
});

test('no-voice', { init: stored(seed(), []) }, async (page) => {
  await start(page, '第二課');
  await page.sees('由家長唸出題目');
  await finishRound(page, 1);
});

test('online-voice', { init: stored(seed(), [ONLINE]) }, async (page) => {
  await start(page, '第二課');
  await page.sees('允許連網語音');
  await page.click('🔊 再聽一次');
  await finishRound(page, 1);
  assert.deepEqual(await page.eval('window.spoken'), []);
  await page.click('回到首頁');
  await page.click('設定');
  await page.click('#online-voice');
  await page.click('完成');
  await start(page, '第二課');
  await page.until(`window.spoken.length === 1 && window.spoken[0].voice === 'online'`);
});

test('two-tabs', { init: stored(seed()) }, async (page) => {
  await start(page, '第二課');
  await at(page, 1, 1);
  const other = core.saveUnit(seed(), { id: 'c', title: '第三課', words: ['山'] });
  const text = JSON.stringify(JSON.stringify(core.saveUnit(other, { id: 'b', title: '新第二課', words: ['火'] })));
  await page.eval(`localStorage.setItem('${KEY}', ${text})`);
  await finishRound(page, 1);
  const current = await user(page);
  assert.deepEqual(current.units.map((u) => u.id), ['a', 'b', 'c']);
  assert.deepEqual(current.records.map((r) => r.unitTitle), ['新第二課']);
});

test('stale-tab', { init: stored(seed()) }, async (page) => {
  // Writing from the same page sends no storage event, like a tab that was suspended.
  const behind = (data) => page.eval(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(data))})`);
  await page.click('新增課文');
  await page.type('#unit-title', '第三課');
  await page.type('#unit-words', '山');
  const other = core.saveUnit(seed(), { id: 'c', title: '第三課', words: ['水'] });
  await behind(other);
  await page.click('儲存');
  assert.equal(await page.eval(`document.querySelector('#title-error').textContent !== ''`), true);
  assert.equal(await page.eval(`document.querySelector('#unit-words').value`), '山');
  assert.deepEqual((await user(page)).units.map((u) => u.id), ['a', 'b', 'c']);
  await page.type('#unit-title', '第四課');
  await page.click('儲存');
  assert.equal((await user(page)).units.length, 4);

  await page.click('設定');
  await page.type('#user-name', '小明');
  await behind({ ...core.addUser(other, '小明', 'ming'), currentUserId: 'guest' });
  await page.click('新增');
  await page.sees('已經有這個名字了');
  assert.equal((await saved(page)).users.length, 2);
  // Cancelling the file picker keeps settings open.
  await page.eval(`document.querySelector('dialog input[type=file]').dispatchEvent(new Event('cancel', { bubbles: true }))`);
  assert.equal(await page.eval(`document.querySelectorAll('dialog[open]').length`), 1);
});

test('history', { init: stored(withRecords()) }, async (page) => {
  await page.click('更多操作 第一課');
  await page.click('測試歷史');
  await page.sees('成績・第一課');
  await page.sees('75%');
  await page.click('details summary');
  await page.sees('全部答對 🎉');
  await page.click('字詞分析');
  await page.sees('錯 50%');
  await page.click('清除紀錄');
  await page.sees('「第一課」');
  await page.click('清除');
  await page.sees('還沒有考試紀錄');
  assert.deepEqual((await user(page)).records.map((r) => r.id), ['r3']);
  await page.click('關閉');
  await page.click('全部成績');
  await page.sees('考試紀錄（1）');
});

const captureExport = `const make = URL.createObjectURL; URL.createObjectURL = (blob) => { blob.text().then((t) => { window.exported = t; }); return make.call(URL, blob); };`;
const choose = (page, text) => page.eval(`(() => {
  const input = document.querySelector('#import-file'); const files = new DataTransfer();
  files.items.add(new File([${JSON.stringify(text)}], 'backup.json')); input.files = files.files;
  input.dispatchEvent(new Event('change')); })()`);

test('backup', { init: stored(withRecords(40)) + captureExport }, async (page) => {
  await page.click('設定');
  await page.sees('建議匯出備份');
  await page.click('匯出備份');
  await page.until('window.exported');
  await page.until(`!document.querySelector('dialog[open]').innerText.includes('建議匯出備份')`);
  const exported = await page.eval('window.exported');
  assert.deepEqual(core.parseData(exported).data, await saved(page));
  await choose(page, '{"version":1}');
  await page.sees('資料內容不完整');
  assert.deepEqual(core.parseData(exported).data, await saved(page));
  await page.eval(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(seed()))})`);
  await choose(page, exported);
  await page.sees('1 位使用者、2 個課文、3 筆成績');
  assert.equal((await user(page)).records.length, 0);
  await page.click('取代並匯入');
  await page.sees('已匯入備份');
  assert.deepEqual(core.parseData(exported).data, await saved(page));
});

test('backup-reminder', { init: stored(withRecords(1)) }, async (page) => {
  await page.click('設定');
  await page.sees('備份');
  assert.doesNotMatch(await page.text(), /建議匯出備份/);
});

test('offline', { http: true, init: speech([LOCAL]) }, async (page, server) => {
  await page.eval('navigator.serviceWorker.ready.then(() => true)');
  await page.until('!!navigator.serviceWorker.controller');
  await page.goto(`${server.url}icons/icon-192.png`);
  await server.stop();
  await page.goto(server.url);
  await page.click('新增課文單元');
  await page.type('#unit-title', '離線課');
  await page.type('#unit-words', '山');
  await page.click('儲存');
  await start(page, '離線課');
  await finishRound(page, 1);
  assert.equal((await user(page)).records.length, 1);
  assert.deepEqual(page.requests.filter((url) => !url.startsWith(server.url) && !/^(blob|data):/.test(url)), []);
});

for (const [name, width, height] of [['phone', 360, 640], ['landscape', 800, 360], ['tablet', 1280, 800]]) {
  test(`layout-${name}`, { width, height, init: stored(board(withRecords(40))) }, async (page) => {
    const check = async (screen) => {
      const wide = await page.eval(`(() => { const scope = [...document.querySelectorAll('dialog[open]')].at(-1) || document.documentElement;
        const out = [...scope.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); });
        return out.map((e) => e.tagName + '.' + e.className); })()`);
      assert.deepEqual(wide, [], `${screen} overflows`);
      const small = await page.eval(`[...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 47.5 || r.width < 47.5); }).map((b) => b.textContent)`);
      assert.deepEqual(small, [], `${screen} has small buttons`);
      await page.screenshot(`${name}-${screen}`);
    };
    await check('home');
    await page.click('更多操作 第一課');
    await page.click('編輯內容');
    await page.sees('編輯課文');
    await check('editor');
    await page.click('儲存');
    await page.click('設定');
    await page.sees('關於');
    await check('settings');
    await page.click('完成');
    await page.click('全部成績');
    await page.sees('考試紀錄（3）');
    await check('history');
    await page.click('關閉');
    await start(page);
    await check('board');
    await page.click('對答案');
    await page.sees('✓ 正確');
    await check('board-answer');
    for (let i = 1; i <= 3; i += 1) {
      await at(page, i, 3);
      if (i > 1) await page.click('對答案');
      await page.click(i === 1 ? '✗ 錯誤' : '✓ 正確');
    }
    await page.sees('回到首頁');
    await check('result');
    await page.click('回到首頁');
  });
}

const only = process.argv[2];
const browser = await launch();
let failed = 0;
try {
  for (const { name, options, run } of tests.filter((item) => !only || item.name.startsWith(only))) {
    const server = options.http ? await serve() : null;
    const page = await browser.open({ width: 360, height: 640, ...options, url: server ? server.url : browser.fileUrl });
    try {
      await run(page, server);
      assert.deepEqual(page.errors, []);
      console.log(`ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${name}\n${error.stack}\n${page.errors.join('\n')}\nscreenshot: ${await page.screenshot(`fail-${name}`)}`);
    } finally {
      await page.close();
      await server?.stop().catch(() => {});
    }
  }
} finally {
  await browser.close();
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exitCode = failed ? 1 : 0;
