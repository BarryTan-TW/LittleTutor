import test from 'node:test';
import assert from 'node:assert/strict';
import core from './load-core.mjs';

const record = (id, unitTitle, results, timestamp = 1) => ({
  id, unitTitle, timestamp,
  results: Object.entries(results).map(([word, isCorrect]) => ({ word, isCorrect })),
});

function sample() {
  let data = core.createData('guest');
  data = core.saveUnit(data, { id: 'a', title: '第一課', words: ['山', '水'] });
  data = core.saveUnit(data, { id: 'b', title: '第二課', words: ['火'] });
  data = core.addRecord(data, 'guest', record('r1', '第一課', { 山: true, 水: false }, 1));
  data = core.addRecord(data, 'guest', record('r2', '第二課', { 火: true }, 2));
  return data;
}
const titles = (data) => core.currentUser(data).units.map((u) => u.title);

test('words are split, trimmed and de-duplicated', () => {
  assert.deepEqual(core.parseWords(' 春天、花朵，春天;\n山 '), ['春天', '花朵', '山']);
  assert.equal(core.chars('𠮷').length, 1);
});

test('unit titles must be present and unique', () => {
  assert.equal(core.titleError('  ', []), '請輸入課文名稱');
  assert.equal(core.titleError(' A ', ['A']), '已有同名課文，請換一個名稱');
  assert.equal(core.titleError('B', ['A']), null);
});

test('renaming a unit renames its records without mutating the input', () => {
  const before = sample();
  const after = core.saveUnit(before, { id: 'a', title: '新名稱', words: ['山'] });
  assert.deepEqual(core.currentUser(after).records.map((r) => r.unitTitle), ['新名稱', '第二課']);
  assert.deepEqual(titles(after), ['新名稱', '第二課']);
  assert.deepEqual(before, sample());
});

test('deleting a unit deletes only its records', () => {
  const user = core.currentUser(core.deleteUnit(sample(), 'a'));
  assert.deepEqual(user.units.map((u) => u.id), ['b']);
  assert.deepEqual(user.records.map((r) => r.id), ['r2']);
});

test('moving a unit stops at both ends', () => {
  assert.deepEqual(titles(core.moveUnit(sample(), 'b', -1)), ['第二課', '第一課']);
  assert.deepEqual(titles(core.moveUnit(sample(), 'a', -1)), ['第一課', '第二課']);
  assert.deepEqual(titles(core.moveUnit(sample(), 'b', 1)), ['第一課', '第二課']);
});

test('users are unique ignoring case and the last one is kept', () => {
  let data = core.addUser(sample(), ' Amy ', 'amy');
  assert.equal(core.currentUser(data).name, 'Amy');
  assert.equal(core.isDuplicateUserName(data, ' amy '), true);
  data = core.deleteUser(data, 'amy');
  assert.equal(data.currentUserId, 'guest');
  assert.deepEqual(core.deleteUser(data, 'guest'), data);
});

test('history sorts words by error rate, then wrong count, then word', () => {
  let data = sample();
  data = core.addRecord(data, 'guest', record('r3', '第一課', { 山: false, 水: false, 乙: false, 丁: false }, 3));
  const all = core.historyFor(core.currentUser(data), null);
  assert.deepEqual(all.words.map((w) => w.word), ['水', '丁', '乙', '山', '火']);
  assert.deepEqual(all.records.map((r) => r.id), ['r3', 'r2', 'r1']);
  assert.deepEqual(all.summary, { count: 3, latest: 0, average: 50, best: 100 });
  assert.equal(core.historyFor(core.currentUser(data), '第二課').records.length, 1);
  assert.equal(core.latestPercent(core.currentUser(data), '第一課'), 0);
  assert.equal(core.latestPercent(core.currentUser(data), '沒有'), null);
});

test('clearing one unit keeps the other history', () => {
  assert.deepEqual(core.currentUser(core.clearRecords(sample(), '第一課')).records.map((r) => r.id), ['r2']);
  assert.deepEqual(core.currentUser(core.clearRecords(sample(), null)).records, []);
});

test('a double tap answers once and unanswered words count as wrong', () => {
  let round = core.newRound(['山', '水'], false, () => 0.99);
  assert.deepEqual(round.words, ['山', '水']);
  round = core.answer(core.answer(round, true), false);
  assert.deepEqual(round.answers, [true]);
  round = core.advance(round);
  assert.equal(round.index, 1);
  round = core.advance(round);
  assert.equal(round.finished, true);
  assert.deepEqual(core.roundResults(round), [{ word: '山', isCorrect: true }, { word: '水', isCorrect: false }]);
});

test('backups round-trip and malformed data is rejected', () => {
  const data = sample();
  assert.deepEqual(core.parseData(JSON.stringify(data)), { ok: true, data });
  const broken = (change) => {
    const copy = structuredClone(data);
    change(copy);
    return core.parseData(JSON.stringify(copy)).ok;
  };
  assert.equal(core.parseData('not json').ok, false);
  assert.equal(core.parseData('null').ok, false);
  assert.equal(broken((d) => { d.version = 2; }), false);
  assert.equal(broken((d) => { d.users[0].units = {}; }), false);
  assert.equal(broken((d) => { d.users = []; }), false);
  assert.equal(broken((d) => { d.currentUserId = 'nobody'; }), false);
  assert.equal(broken((d) => { d.users.push(d.users[0]); }), false);
  assert.equal(broken((d) => { d.users[0].units[1].id = 'a'; }), false);
  assert.equal(broken((d) => { d.users[0].units[1].title = '第一課'; }), false);
  assert.equal(broken((d) => { d.users[0].records[0].results[0].isCorrect = 'yes'; }), false);
  assert.equal(broken((d) => { d.settings.speechRate = 9; }), false);
});

test('backup file name uses the local date', () => {
  assert.equal(core.backupName(new Date(2026, 0, 5)), 'littletutor-backup-20260105.json');
});

test('offline voices win and online voices need permission', () => {
  const voice = (lang, localService) => ({ lang, localService });
  const cn = voice('zh-CN', true);
  const tw = voice('zh_TW', true);
  const online = voice('zh-TW', false);
  assert.equal(core.pickVoice([online, cn], true).voice, cn);
  assert.equal(core.pickVoice([cn, tw], false).voice, tw);
  assert.deepEqual(core.pickVoice([online], false), { status: 'ONLINE_BLOCKED', voice: null });
  assert.equal(core.pickVoice([online], true).voice, online);
  assert.equal(core.pickVoice([voice('zh-HK', true), voice('yue-HK', true), voice('en-US', true)], true).status, 'UNAVAILABLE');
});
