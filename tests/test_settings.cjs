/* Runs the real preference module with a small in-memory Chrome storage adapter.
   These checks do not claim to validate browser rendering or extension loading.
   Run: node --test tests/test_settings.cjs */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const settingsSource = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const asPlain = value => JSON.parse(JSON.stringify(value));
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function createStore(initial = {}, delay = 0) {
  let data = structuredClone(initial);
  let failNextRead = false;
  let failNextWrite = false;
  const adapter = {
    async get(key) {
      if (delay) await sleep(delay);
      if (failNextRead) { failNextRead = false; throw new Error('Storage read unavailable'); }
      return Object.hasOwn(data, key) ? { [key]: structuredClone(data[key]) } : {};
    },
    async set(values) {
      if (delay) await sleep(delay);
      if (failNextWrite) { failNextWrite = false; throw new Error('Storage write unavailable'); }
      Object.assign(data, structuredClone(values));
    },
  };
  return {
    adapter,
    snapshot: () => structuredClone(data),
    rejectNextRead: () => { failNextRead = true; },
    rejectNextWrite: () => { failNextWrite = true; },
  };
}

function loadSettings(store) {
  const context = vm.createContext({ chrome: { storage: { local: store.adapter } } });
  vm.runInContext(settingsSource, context, { filename: 'settings.js' });
  return context.ThaanaSettings;
}

test('malformed saved preferences recover to complete usable defaults', () => {
  const api = loadSettings(createStore());
  for (const invalid of [undefined, null, '', 9, [], true]) {
    assert.deepEqual(asPlain(api.normalize(invalid)), asPlain(api.DEFAULTS));
  }
});

test('explicit disabled options survive normalization and font size is bounded', () => {
  const api = loadSettings(createStore());
  const disabled = api.normalize({ enabled: false, translateUI: false, styleMessages: false, showToolbar: false, showEnglishHints: false, keyboardEnabled: false, addReplyInstruction: false });
  for (const key of ['enabled', 'translateUI', 'styleMessages', 'showToolbar', 'showEnglishHints', 'keyboardEnabled', 'addReplyInstruction']) assert.equal(disabled[key], false);
  assert.equal(api.normalize({ fontScale: 9 }).fontScale, 1.3);
  assert.equal(api.normalize({ fontScale: -5 }).fontScale, 1);
  assert.equal(api.normalize({ fontScale: 1.23 }).fontScale, 1.23);
  assert.equal(api.normalize({ fontScale: NaN }).fontScale, api.DEFAULTS.fontScale);
  assert.equal(api.normalize({ fontScale: Infinity }).fontScale, api.DEFAULTS.fontScale);
  assert.equal(api.normalize({ enabled: 'false' }).enabled, true);
  assert.equal(api.normalize({ keyboardEnabled: 'false' }).keyboardEnabled, true);
  assert.equal(api.normalize({ addReplyInstruction: 'false' }).addReplyInstruction, false);
});

test('invalid glossary values are dropped and harmless literal wording is retained', () => {
  const api = loadSettings(createStore());
  const payload = JSON.parse('{"Settings":"  ތަޖުރިބާ  ","__proto__":"bad","constructor":"bad","prototype":"bad"}');
  Object.assign(payload, { '': 'blank', Copy: '', Save: {}, Delete: 'x'.repeat(401), Share: '<b>ހިއްސާ</b>' });
  payload['x'.repeat(161)] = 'too long';
  const cleaned = asPlain(api.normalize({ dictionaryOverrides: payload }).dictionaryOverrides);
  assert.deepEqual(cleaned, { Settings: 'ތަޖުރިބާ', Share: '<b>ހިއްސާ</b>' });
  assert.equal({}.polluted, undefined);
});

test('only preferences are persisted; unrelated data never enters saved state', async () => {
  const store = createStore();
  const api = loadSettings(store);
  await api.update({ enabled: false, conversation: 'private message', token: 'unused', dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } });
  const saved = store.snapshot().thaanaSettings;
  assert.equal(saved.enabled, false);
  assert.equal(saved.conversation, undefined);
  assert.equal(saved.token, undefined);
  assert.deepEqual(Object.keys(saved).sort(), Object.keys(api.DEFAULTS).sort());
});

test('preferences and glossary edits survive a fresh module instance', async () => {
  const store = createStore();
  const first = loadSettings(store);
  await first.update({ enabled: false, fontScale: 1.2, dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } });
  const reopened = loadSettings(store);
  const loaded = await reopened.read();
  assert.equal(loaded.enabled, false);
  assert.equal(loaded.fontScale, 1.2);
  assert.equal(loaded.dictionaryOverrides.Settings, 'ތަޖުރިބާ');
});

test('rapid independent option updates preserve all changes in the same page', async () => {
  const store = createStore({}, 5);
  const api = loadSettings(store);
  await Promise.all([
    api.update({ enabled: false }),
    api.update({ fontScale: 1.25 }),
    api.update({ showToolbar: false }),
    api.update({ dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } }),
  ]);
  const saved = await api.read();
  assert.equal(saved.enabled, false);
  assert.equal(saved.fontScale, 1.25);
  assert.equal(saved.showToolbar, false);
  assert.equal(saved.dictionaryOverrides.Settings, 'ތަޖުރިބާ');
});

test('queued glossary updater functions preserve consecutive edits', async () => {
  const store = createStore({}, 5);
  const api = loadSettings(store);
  await Promise.all([
    api.update(current => ({ dictionaryOverrides: { ...current.dictionaryOverrides, Settings: 'ތަޖުރިބާ' } })),
    api.update(current => ({ dictionaryOverrides: { ...current.dictionaryOverrides, Copy: 'ކޮޕީ ތަޖުރިބާ' } })),
  ]);
  assert.deepEqual(asPlain((await api.read()).dictionaryOverrides), { Settings: 'ތަޖުރިބާ', Copy: 'ކޮޕީ ތަޖުރިބާ' });
});

test('a storage read failure does not poison subsequent save requests', async () => {
  const store = createStore();
  const api = loadSettings(store);
  store.rejectNextRead();
  await assert.rejects(api.update({ enabled: false }), /read unavailable/);
  await api.update({ enabled: false });
  assert.equal((await api.read()).enabled, false);
});

test('a storage write failure preserves data and permits a retry', async () => {
  const store = createStore();
  const api = loadSettings(store);
  await api.update({ fontScale: 1.2 });
  store.rejectNextWrite();
  await assert.rejects(api.update({ fontScale: 1.3 }), /write unavailable/);
  assert.equal((await api.read()).fontScale, 1.2);
  await api.update({ fontScale: 1.3 });
  assert.equal((await api.read()).fontScale, 1.3);
});

test('reset restores both option values and bundled glossary behavior', async () => {
  const store = createStore();
  const api = loadSettings(store);
  await api.update({ enabled: false, fontScale: 1.3, dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } });
  await api.reset();
  assert.deepEqual(asPlain(await api.read()), asPlain(api.DEFAULTS));
});

test('normalizing and editing returned values never mutates frozen defaults', () => {
  const api = loadSettings(createStore());
  const normalized = api.normalize({});
  normalized.dictionaryOverrides.Settings = 'local edit';
  normalized.enabled = false;
  assert.equal(api.DEFAULTS.enabled, true);
  assert.deepEqual(asPlain(api.DEFAULTS.dictionaryOverrides), {});
  assert.ok(Object.isFrozen(api.DEFAULTS));
  assert.ok(Object.isFrozen(api.DEFAULTS.dictionaryOverrides));
});

test('old default-on requests do not opt anyone in after upgrade', async()=>{
  const api=loadSettings(createStore({thaanaSettings:{replyLanguageEnabled:true,fontScale:1.2,keyboardEnabled:false}}));
  assert.equal((await api.read()).addReplyInstruction,false);
  assert.equal((await api.read()).fontScale,1.2);
  assert.equal((await api.read()).keyboardEnabled,false);
  await api.update({addReplyInstruction:true});
  assert.equal((await api.read()).addReplyInstruction,true);
});
