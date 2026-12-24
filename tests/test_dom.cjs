/* Actual-script DOM integration using jsdom and a small Chrome API adapter.
   This does NOT validate Chrome extension loading, browser permissions, native
   editing, downloads, clipboard access, fonts, layout, or rendering.
   Run after npm install --prefix tests:
     node --test tests/test_dom.cjs
*/
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const fixture = fs.readFileSync(path.join(__dirname, 'chatgpt-fixture.html'), 'utf8');
const scripts = new Map(['data.js', 'settings.js', 'keyboard.js', 'reply-language.js', 'inline.js', 'content.js', 'popup.js', 'options.js','voice/speech.js','smart/index.js','smart/latin.js', 'corpus.js','language.js', 'export.js', 'media.js','voice/dictation.js','studio.js'].map(name => [name, fs.readFileSync(path.join(ROOT, name), 'utf8')]));
const extensionId = 'thaana-test-extension';
const THAANA = /[\u0780-\u07bf]/u;
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const plain = value => JSON.parse(JSON.stringify(value));

async function until(predicate, description, timeout = 3000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await delay(15);
  }
  throw new Error('Timed out: ' + description);
}

function environment(t) {
  const env = {
    storage: { thaanaSettings: { addReplyInstruction: false } }, listeners: [], messageListeners: [], windows: [], errors: [],
    downloads: [], objectUrls: new Map(), copyRequests: [], openedOptions: 0,
  };
  env.get = () => structuredClone(env.storage.thaanaSettings);
  env.set = async patch => {
    const oldValue = env.get();
    const newValue = { ...(oldValue || {}), ...patch };
    env.storage.thaanaSettings = structuredClone(newValue);
    setTimeout(() => {
      for (const [window, listener] of env.listeners) {
        if (window.document) listener({ thaanaSettings: { oldValue, newValue: structuredClone(newValue) } }, 'local');
      }
    }, 0);
  };
  env.send = (message, senderUrl = `chrome-extension://${extensionId}/popup.html`) => new Promise((resolve, reject) => {
    let replied = false;
    const respond = value => { replied = true; resolve(value); };
    const timeout = setTimeout(() => { if (!replied) reject(new Error('Runtime response missing')); }, 2000);
    const finish = value => { clearTimeout(timeout); respond(value); };
    let asyncResponse = false;
    for (const listener of env.messageListeners) {
      const result = listener(message, { id: extensionId, url: senderUrl }, finish);
      if (result === true) asyncResponse = true;
      if (replied) break;
    }
    if (!replied && !asyncResponse) { clearTimeout(timeout); reject(new Error('No listener accepted the message')); }
  });
  env.dom = (html, url, names) => {
    const console = new VirtualConsole();
    console.on('jsdomError', error => env.errors.push(error.message));
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: console });
    const window = dom.window;
    env.windows.push(window);
    window.chrome = {
      storage: {
        local: {
          async get(key) { return Object.hasOwn(env.storage, key) ? { [key]: structuredClone(env.storage[key]) } : {}; },
          async set(values) {
            if (values.thaanaPersonalWords) env.storage.thaanaPersonalWords=structuredClone(values.thaanaPersonalWords);
            if (Object.hasOwn(values, 'thaanaSettings')) await env.set(values.thaanaSettings);
          },
        },
        onChanged: { addListener(listener) { env.listeners.push([window, listener]); } },
      },
      runtime: {
        id: extensionId,
        getURL: file => `chrome-extension://${extensionId}/${file}`,
        onMessage: { addListener(listener) { env.messageListeners.push(listener); } },
        openOptionsPage: () => { env.openedOptions++; },
      },
      tabs: {
        query: async () => [{ id: 42, url: 'https://chatgpt.com/' }],
        sendMessage: async (_tab, message) => env.send(message, url),
      },
    };
    Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async value => { env.copyRequests.push(value); } } });
    window.Blob = globalThis.Blob;
    window.TextEncoder = globalThis.TextEncoder;
    window.URL.createObjectURL = blob => {
      const value = `blob:thaana-${env.objectUrls.size}`;
      env.objectUrls.set(value, blob);
      return value;
    };
    window.URL.revokeObjectURL = url => env.objectUrls.delete(url);
    window.HTMLAnchorElement.prototype.click = function () {
      if (this.download) env.downloads.push({ filename: this.download, blob: env.objectUrls.get(this.href) });
    };
    for (const name of names) window.eval(scripts.get(name));
    return window;
  };
  env.chat = async () => {
    const window = env.dom(fixture, 'https://chatgpt.com/', ['data.js', 'settings.js', 'keyboard.js', 'corpus.js','language.js','voice/speech.js','smart/index.js','smart/latin.js', 'reply-language.js', 'inline.js', 'content.js']);
    for (const script of window.document.querySelectorAll('script:not([src])')) window.eval(script.textContent);
    await until(() => THAANA.test(window.document.querySelector('#settings-button span').textContent), 'initial label translation');
    return window;
  };
  env.options = async () => {
    const window = env.dom(fs.readFileSync(path.join(ROOT, 'options.html'), 'utf8'), `chrome-extension://${extensionId}/options.html`, ['data.js', 'settings.js', 'options.js']);
    await until(() => window.document.querySelector('#glossary-body').children.length > 0, 'glossary rendered');
    return window;
  };
  env.popup = async () => {
    const window = env.dom(fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8'), `chrome-extension://${extensionId}/popup.html`, ['data.js', 'settings.js', 'popup.js']);
    await until(() => window.document.querySelector('#connection-status').dataset.connected === 'true', 'popup connection status');
    return window;
  };
  t.after(() => { for (const window of env.windows) if (window.document) window.close(); });
  return env;
}

function setValue(window, node, value) {
  node.value = value;
  node.dispatchEvent(new window.Event('change', { bubbles: true }));
}

function textareaComposer(window) {
  // jsdom has no layout or native contenteditable engine. This explicit
  // textarea adapter exercises controller wiring and the native-setter fallback.
  const composer = window.document.createElement('textarea');
  composer.id = 'prompt-textarea';
  composer.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 80, width: 500, height: 80 });
  window.document.querySelector('#prompt-textarea').replaceWith(composer);
  return composer;
}

function keydown(window, element, key, extra = {}) {
  element.focus();
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...extra });
  element.dispatchEvent(event);
  return event;
}

async function importContents(window, contents) {
  const input = window.document.querySelector('#import-file');
  const text = typeof contents === 'string' ? contents : JSON.stringify(contents);
  Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'preferences.json', size: Buffer.byteLength(text), text: async () => text }] });
  const feedback = window.document.querySelector('#feedback');
  feedback.textContent = ''; feedback.hidden = true;
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  await until(() => !feedback.hidden, 'import feedback');
  return feedback;
}

test('DOM translation protects conversation text, code, URLs and user chat titles', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  assert.match(document.querySelector('#new-chat').textContent, THAANA);
  assert.equal(document.querySelector('#user-message p').textContent, 'Settings');
  assert.equal(document.querySelector('#english-answer').textContent, 'Settings');
  assert.equal(document.querySelector('#history-title').textContent, 'Settings');
  assert.equal(document.querySelector('#other-history-title').textContent, 'New chat');
  assert.match(document.querySelector('#code-block').textContent, /New chat/);
  assert.equal(document.querySelector('#inline-code').textContent, 'const value = "Settings";');
  assert.equal(document.querySelector('#answer-link').textContent, 'https://example.com/');
  assert.equal(document.querySelectorAll('#settings-button svg').length, 1);
  assert.equal(window.fixture.submits, 0);
  assert.deepEqual(env.errors, []);
});

test('dynamic labels translate, streaming text stays intact, and mutations settle', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const menu = document.createElement('div'); menu.setAttribute('role', 'dialog');
  menu.innerHTML = '<button id="dynamic-save">Save</button>';
  document.querySelector('#test-fixture-dialog-container').append(menu);
  for (let i = 0; i < 30; i++) document.querySelector('#streaming-answer').textContent = `Settings, New chat, Copy — streamed token ${i}`;
  await until(() => THAANA.test(document.querySelector('#dynamic-save').textContent), 'new dialog translation');
  assert.equal(document.querySelector('#streaming-answer').textContent, 'Settings, New chat, Copy — streamed token 29');
  document.querySelector('#settings-button span').textContent = 'Settings';
  await until(() => THAANA.test(document.querySelector('#settings-button span').textContent), 'host label re-render');
  await delay(350);
  const before = window.fixture.mutations;
  await delay(250);
  assert.equal(window.fixture.mutations, before, 'idle DOM should not keep changing');
});

test('English mode restores only extension-written values and leaves the language switch available', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  document.querySelector('#copy-button').textContent = 'Host changed the label';
  await env.set({ enabled: false });
  await until(() => document.querySelector('#settings-button span').textContent === 'Settings', 'restored original label');
  assert.equal(document.querySelector('#settings-button').getAttribute('aria-label'), 'Settings');
  assert.equal(document.querySelector('#copy-button').textContent, 'Host changed the label');
  assert.equal(document.querySelector('#new-chat').textContent, 'New chat');
  const language = document.querySelector('#thaana-tools-root').shadowRoot.querySelector('.language-toggle');
  assert.ok(language, 'the switch remains available in English mode');
  assert.equal(language.getAttribute('aria-pressed'), 'false');
  language.click();
  await until(() => THAANA.test(document.querySelector('#settings-button span').textContent), 're-enabled translation');
});

test('direction attributes target Thaana prose and restore on disable', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  assert.equal(document.documentElement.getAttribute('dir'), null);
  assert.equal(document.querySelector('#dhivehi-answer').getAttribute('dir'), 'auto');
  assert.equal(document.querySelector('#mixed-answer').getAttribute('dir'), 'auto');
  assert.equal(document.querySelector('#english-answer').getAttribute('dir'), null);
  assert.equal(document.querySelector('#code-block').getAttribute('dir'), null);
  await env.set({ enabled: false });
  await until(() => document.querySelector('#dhivehi-answer').getAttribute('dir') === null, 'direction attribute restored');
});

test('glossary overrides render as literal text and never create markup', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const value = '<img src=x onerror="window.injected=true">ތަޖުރިބާ';
  await env.set({ dictionaryOverrides: { Settings: value } });
  await until(() => document.querySelector('#settings-button span').textContent === value, 'wording override');
  assert.equal(document.querySelector('#settings-button img'), null);
  assert.equal(window.injected, undefined);
  assert.equal(document.querySelector('#english-answer').textContent, 'Settings');
});

test('panel tabs, Escape, and missing-composer copy fallback use actual handlers', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const response = await env.send({ type: 'THAANA_TOGGLE_PANEL' });
  assert.equal(response.ok, true);
  const shadow = document.querySelector('#thaana-tools-root').shadowRoot;
  const panel = shadow.querySelector('.panel'), tabs = shadow.querySelectorAll('.tab');
  assert.equal(panel.hidden, false);
  tabs[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true');
  tabs[1].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
  shadow.querySelector('.prompt').click();
  await until(() => !shadow.querySelector('.fallback').hidden, 'fallback for unavailable native composer');
  assert.match(shadow.querySelector('.fallback-text').value, THAANA);
  assert.equal(window.fixture.submits, 0);
  shadow.querySelector('.close').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(panel.hidden, true);
});

test('options persist toggles and font values and load them in another options page', async t => {
  const env = environment(t), chat = await env.chat(), options = await env.options(), document = options.document;
  const toggle = document.querySelector('#translateUI'); toggle.checked = false;
  toggle.dispatchEvent(new options.Event('change', { bubbles: true }));
  await until(() => chat.document.querySelector('#settings-button span').textContent === 'Settings', 'live tab preference update');
  setValue(options, document.querySelector('#fontScale'), '1.25');
  await until(() => env.get()?.fontScale === 1.25, 'font preference saved');
  const reopened = await env.options();
  assert.equal(reopened.document.querySelector('#translateUI').checked, false);
  assert.equal(reopened.document.querySelector('#fontScale-value').textContent, '125%');
});

test('rapid glossary edits preserve both entries and clearing restores one default', async t => {
  const env = environment(t), chat = await env.chat(), options = await env.options(), document = options.document;
  setValue(options, document.querySelector('input[aria-label="Dhivehi translation for Settings"]'), 'ތަޖުރިބާ');
  setValue(options, document.querySelector('input[aria-label="Dhivehi translation for Copy"]'), 'ކޮޕީ ތަޖުރިބާ');
  await until(() => env.get()?.dictionaryOverrides?.Settings && env.get()?.dictionaryOverrides?.Copy, 'both glossary changes saved');
  await until(() => chat.document.querySelector('#settings-button span').textContent === 'ތަޖުރިބާ', 'glossary change applied to chat');
  setValue(options, document.querySelector('input[aria-label="Dhivehi translation for Settings"]'), '');
  await until(() => !Object.hasOwn(env.get().dictionaryOverrides, 'Settings'), 'cleared wording restored');
  assert.equal(env.get().dictionaryOverrides.Copy, 'ކޮޕީ ތަޖުރިބާ');
  document.querySelector('#reset-glossary').click();
  await until(() => Object.keys(env.get().dictionaryOverrides).length === 0, 'glossary reset');
});

test('export JSON and import handlers round-trip preferences without chat contents', async t => {
  const env = environment(t); await env.chat();
  await env.set({ enabled: true, fontScale: 1.2, showEnglishHints: false, dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } });
  const options = await env.options();
  options.document.querySelector('#export-settings').click();
  await until(() => env.downloads.length > 0, 'export prepared');
  const download = env.downloads[0];
  assert.equal(download.filename, 'Thaana_Preferences.json');
  const text = await download.blob.text(), exported = JSON.parse(text);
  assert.equal(exported.format, 'thaana-for-chatgpt');
  assert.equal(exported.version, 1);
  assert.equal(exported.settings.fontScale, 1.2);
  assert.equal(exported.settings.dictionaryOverrides.Settings, 'ތަޖުރިބާ');
  assert.ok(!text.includes('Explain the labels'));
  await env.set({ fontScale: 1.08, dictionaryOverrides: {} });
  const feedback = await importContents(options, text);
  assert.equal(feedback.dataset.error, 'false');
  assert.deepEqual(env.get(), exported.settings);
});

test('invalid and oversized imports leave settings intact', async t => {
  const env = environment(t); await env.chat();
  await env.set({ fontScale: 1.2, dictionaryOverrides: { Settings: 'ތަޖުރިބާ' } });
  const options = await env.options(), before = env.get();
  for (const text of ['{bad json', 'null', '{"format":"wrong","version":1,"settings":{}}', 'x'.repeat(250001)]) {
    const feedback = await importContents(options, text);
    assert.equal(feedback.dataset.error, 'true');
    assert.deepEqual(env.get(), before);
  }
});

test('import bounds and types are normalized before updating controls', async t => {
  const env = environment(t); await env.chat();
  const options = await env.options();
  const feedback = await importContents(options, { format: 'thaana-for-chatgpt', version: 1, settings: { enabled: false, fontScale: 99, conversation: 'do not retain', dictionaryOverrides: { Settings: 'ތަޖުރިބާ', Copy: 3 } } });
  assert.equal(feedback.dataset.error, 'false');
  assert.equal(env.get().fontScale, 1.3);
  assert.equal(env.get().enabled, false);
  assert.equal(env.get().conversation, undefined);
  assert.equal(env.get().dictionaryOverrides.Copy, undefined);
  assert.equal(options.document.querySelector('#fontScale-value').textContent, '130%');
});

test('popup can reopen tools without changing English mode and renders missing-composer errors', async t => {
  const env = environment(t), chat = await env.chat();
  await env.set({ enabled: false, showToolbar: false });
  await until(() => chat.document.querySelector('#thaana-tools-root') === null, 'tools hidden');
  const popup = await env.popup();
  assert.match(popup.document.querySelector('#status-text').textContent, /English/);
  popup.document.querySelector('#open-tools').click();
  await until(() => chat.document.querySelector('#thaana-tools-root')?.shadowRoot.querySelector('.panel').hidden === false, 'hidden tools reopened');
  assert.equal(env.get().enabled, false);
  assert.equal(env.get().showToolbar, true);
  const reopened = await env.popup();
  reopened.document.querySelector('#add-instruction').click();
  await until(() => !reopened.document.querySelector('#feedback').hidden, 'missing composer error surfaced');
  assert.equal(reopened.document.querySelector('#feedback').dataset.error, 'true');
  assert.equal(chat.fixture.submits, 0);
});

test('copy-instructions action prepares the exact suggested instruction text', async t => {
  const env = environment(t), options = await env.options();
  options.document.querySelector('#copy-instructions').click();
  await until(() => env.copyRequests.length === 1, 'clipboard request prepared');
  assert.equal(env.copyRequests[0], options.ThaanaData.INSTRUCTIONS);
  assert.deepEqual(env.errors, []);
});

test('moved labels restore text and attributes inside history, files and editable content', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const button = document.querySelector('#settings-button'), span = button.querySelector('span'), nav = document.querySelector('nav');
  for (const kind of ['history', 'file', 'editable']) {
    const zone = document.createElement(kind === 'history' ? 'a' : 'div');
    if (kind === 'history') zone.setAttribute('href', '/c/reused-conversation');
    if (kind === 'file') zone.setAttribute('data-testid', 'file-card');
    if (kind === 'editable') zone.setAttribute('contenteditable', '');
    document.querySelector('main').append(zone);
    zone.append(button);
    await until(() => span.textContent === 'Settings' && button.getAttribute('aria-label') === 'Settings' && button.getAttribute('title') === 'Settings', `${kind} region restores original content`);
    assert.equal(span.getAttribute('data-thaana-ui'), null);
    assert.equal(span.getAttribute('lang'), null);
    assert.equal(span.getAttribute('title'), null);
    nav.append(button);
    await until(() => THAANA.test(span.textContent), `label retranslates after leaving ${kind}`);
    zone.remove();
  }
});

test('detached translated labels restore before bookkeeping is released and can be reused', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const button = document.querySelector('#settings-button'), span = button.querySelector('span');
  button.remove();
  await until(() => span.textContent === 'Settings' && button.getAttribute('title') === 'Settings', 'detached label restored');
  assert.equal(button.getAttribute('aria-label'), 'Settings');
  assert.equal(span.getAttribute('data-thaana-ui'), null);
  document.querySelector('nav').append(button);
  await until(() => THAANA.test(span.textContent), 'reinserted label translated');
  await env.set({ enabled: false });
  await until(() => span.textContent === 'Settings', 'reinserted label restores on disable');
  assert.equal(button.getAttribute('title'), 'Settings');
  assert.equal(button.getAttribute('aria-label'), 'Settings');
});

test('named header titles stay original and a link retargeted to history restores', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const titles = [];
  for (const name of ['conversation-title', 'chat-title', 'chat-header-title', 'thread-title']) {
    const title = document.createElement('button');
    title.dataset.testid = name; title.textContent = 'Settings';
    title.setAttribute('title', 'Settings'); title.setAttribute('aria-label', 'Settings');
    document.querySelector('main header').append(title); titles.push(title);
  }
  const link = document.querySelector('#new-chat');
  link.setAttribute('href', '/c/reused-chat-title');
  await until(() => link.textContent === 'New chat', 'link retargeted to protected history');
  for (const title of titles) {
    assert.equal(title.textContent, 'Settings');
    assert.equal(title.getAttribute('title'), 'Settings');
    assert.equal(title.getAttribute('aria-label'), 'Settings');
    assert.equal(title.getAttribute('data-thaana-ui'), null);
  }
});

test('editable rich-text child attributes stay original while composer placeholders localize', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const composer = document.querySelector('#prompt-textarea');
  composer.innerHTML = '<p data-placeholder="Ask anything"><span id="pasted-text" title="Settings" aria-label="Copy">Settings</span></p>';
  const pasted = document.querySelector('#pasted-text'), paragraph = composer.querySelector('p');
  await until(() => THAANA.test(paragraph.getAttribute('data-placeholder')), 'composer placeholder metadata localized');
  assert.equal(pasted.textContent, 'Settings');
  assert.equal(pasted.getAttribute('title'), 'Settings');
  assert.equal(pasted.getAttribute('aria-label'), 'Copy');
  pasted.setAttribute('title', 'Save'); pasted.setAttribute('aria-label', 'Share');
  await delay(180);
  assert.equal(pasted.getAttribute('title'), 'Save');
  assert.equal(pasted.getAttribute('aria-label'), 'Share');
  assert.equal(window.fixture.submits, 0);
});

test('content keyboard reaches a replaced composer and its writing box while other fields pass through', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const composer = textareaComposer(window);
  for (const key of 'divehi') assert.equal(keydown(window, composer, key).defaultPrevented, true);
  assert.equal(composer.value, 'ދިވެހި');
  const search = document.createElement('input'); search.type = 'search';
  const unrelated = document.createElement('textarea');
  const editable = document.createElement('div'); editable.setAttribute('contenteditable', 'true');
  document.body.append(search, unrelated, editable);
  for (const node of [search, unrelated, editable]) {
    assert.equal(keydown(window, node, 'd').defaultPrevented, false, 'unrelated fields retain the native key');
    assert.equal(node.value || node.textContent, '');
  }
  await env.send({ type: 'THAANA_TOGGLE_PANEL' });
  const shadow = document.querySelector('#thaana-tools-root').shadowRoot;
  shadow.querySelectorAll('.tab')[1].click();
  const scratch = shadow.querySelector('.scratch');
  for (const key of 'waharenq') assert.equal(keydown(window, scratch, key).defaultPrevented, true);
  assert.equal(scratch.value, 'އަހަރެން');
  assert.equal(window.fixture.submits, 0);
  assert.deepEqual(env.errors, []);
});

test('keyboard preference stays synchronized across toolbar, popup, and options', async t => {
  const env = environment(t), chat = await env.chat(), popup = await env.popup(), options = await env.options();
  const composer = textareaComposer(chat);
  await env.send({ type: 'THAANA_TOGGLE_PANEL' });
  const shadow = chat.document.querySelector('#thaana-tools-root').shadowRoot;
  const toolbarToggles = [...shadow.querySelectorAll('.keyboard-toggle')];
  assert.ok(toolbarToggles.length > 0);
  assert.ok(toolbarToggles.every(toggle => toggle.getAttribute('aria-pressed') === 'true'));
  assert.equal(popup.document.querySelector('#keyboardEnabled').checked, true);
  assert.equal(options.document.querySelector('#keyboardEnabled').checked, true);
  toolbarToggles[0].click();
  await until(() => env.get()?.keyboardEnabled === false && toolbarToggles.every(toggle => toggle.getAttribute('aria-pressed') === 'false'), 'toolbar keyboard preference saved');
  await until(() => !popup.document.querySelector('#keyboardEnabled').checked && !options.document.querySelector('#keyboardEnabled').checked, 'keyboard preference propagated');
  assert.equal(keydown(chat, composer, 'd').defaultPrevented, false);
  const popupToggle = popup.document.querySelector('#keyboardEnabled');
  popupToggle.checked = true;
  popupToggle.dispatchEvent(new popup.Event('change', { bubbles: true }));
  await until(() => toolbarToggles.every(toggle => toggle.getAttribute('aria-pressed') === 'true') && options.document.querySelector('#keyboardEnabled').checked, 'popup re-enabled keyboard');
  assert.equal(keydown(chat, composer, 'd').defaultPrevented, true);
  assert.equal(composer.value, 'ދ');
  const optionsToggle = options.document.querySelector('#keyboardEnabled');
  optionsToggle.checked = false;
  optionsToggle.dispatchEvent(new options.Event('change', { bubbles: true }));
  await until(() => env.get()?.keyboardEnabled === false && !popupToggle.checked, 'options disabled keyboard');
  const reopened = await env.options();
  assert.equal(reopened.document.querySelector('#keyboardEnabled').checked, false);
  assert.equal(chat.fixture.submits, 0);
});

test('English mode disables typing conversion and hiding tools does not change keyboard preference', async t => {
  const env = environment(t), window = await env.chat(), document = window.document;
  const composer = textareaComposer(window);
  await env.set({ showToolbar: false });
  await until(() => !document.querySelector('#thaana-tools-root'), 'floating tools hidden');
  assert.equal(keydown(window, composer, 'd').defaultPrevented, true);
  assert.equal(composer.value, 'ދ');
  await env.set({ enabled: false });
  await until(() => document.querySelector('#settings-button span').textContent === 'Settings', 'English mode selected');
  assert.equal(keydown(window, composer, 'i').defaultPrevented, false);
  assert.equal(composer.value, 'ދ');
  await env.set({ enabled: true });
  await until(() => THAANA.test(document.querySelector('#settings-button span').textContent), 'global mode restored');
  assert.equal(keydown(window, composer, 'i').defaultPrevented, true);
  assert.equal(composer.value, 'ދި');
  assert.equal(window.fixture.submits, 0);
});

test('switch both ways with a real draft and one visible reply request',async t=>{
  const env=environment(t);
  env.storage.thaanaSettings.addReplyInstruction=true;
  const w=await env.chat(), box=textareaComposer(w);
  const shadow=w.document.querySelector('#thaana-tools-root').shadowRoot;
  box.focus();
  for(const key of 'divehi')keydown(w,box,key);
  assert.equal(box.value,w.ThaanaReplies.TEXT.dv+'\n\nދިވެހި');
  shadow.querySelector('.language-toggle').click();
  await until(()=>box.value==='ދިވެހި','Clean English mode');
  assert.equal(keydown(w,box,'d').defaultPrevented,false);
  shadow.querySelector('.language-toggle').click();
  await until(()=>box.value==='ދިވެހި\n\n'+w.ThaanaReplies.TEXT.dv,'Thaana request');
  assert.equal(w.fixture.submits,0);
});

test('alternate composer converts direct insertText and Write can convert pasted Latin keys',async t=>{
  const env=environment(t),w=await env.chat(),d=w.document;
  const box=textareaComposer(w);
  box.focus();
  for(const data of 'divehi'){
    const e=new w.InputEvent('beforeinput',{data,inputType:'insertText',bubbles:true,cancelable:true,composed:true});
    box.dispatchEvent(e);assert.equal(e.defaultPrevented,true);
  }
  assert.equal(box.value,'ދިވެހި');
  const shadow=d.querySelector('#thaana-tools-root').shadowRoot;
  const scratch=shadow.querySelector('.scratch');
  scratch.value='divehi';scratch.setSelectionRange(6,6);
  shadow.querySelector('.scratch + .row button:last-child').click();
  assert.equal(scratch.value,'ދިވެހި');
  assert.equal(w.fixture.submits,0);
});

test('Dhivehi settings, menu labels and English restoration',async t=>{
 const env=environment(t),w=await env.chat(),o=await env.options(),p=await env.popup();
 assert.equal(o.document.documentElement.dir,'rtl');
 assert.match(p.document.querySelector('#status-text').textContent,THAANA);
 const b=w.document.createElement('button');b.textContent='Edit image';w.document.body.append(b);
 await until(()=>THAANA.test(b.textContent),'translated image action');
 await env.set({enabled:false});
 await until(()=>b.textContent==='Edit image' && o.document.documentElement.dir==='ltr','restore originals');
});

test('demo mode is per tab, survives language switch, and placeholder state follows real content',async t=>{
 const env=environment(t),w=await env.chat(),d=w.document;
 const heading=d.createElement('h1');heading.textContent="What's on the agenda today?";d.body.append(heading);
 const box=d.querySelector('#prompt-textarea'),hint=d.createElement('span');
 Object.defineProperty(box,'isContentEditable',{value:true});
 box.getBoundingClientRect=()=>({width:500,height:90});
 hint.textContent='Ask ChatGPT';box.parentElement.append(hint);
 await until(()=>THAANA.test(heading.textContent)&&hint.hasAttribute('data-thaana-hint'),'heading and overlay');
 assert.equal((await env.send({type:'THAANA_DEMO',enabled:true})).demo,true);
 box.textContent='ދ';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(box.dataset.thaanaFilled,'true');
 box.textContent='';box.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(box.dataset.thaanaFilled,'false');
 await env.set({enabled:false});await until(()=>heading.textContent==="What's on the agenda today?",'restore heading');
 assert.ok(d.documentElement.hasAttribute('data-thaana-demo'));
 assert.equal((await env.send({type:'THAANA_DEMO',enabled:false})).demo,false);
 assert.equal(hint.textContent,'Ask ChatGPT');
});

async function studio(env) {
  const w=env.dom(fs.readFileSync(path.join(ROOT,'studio.html'),'utf8'),
    'chrome-extension://'+extensionId+'/studio.html',['settings.js','keyboard.js','corpus.js','language.js','export.js','media.js','voice/dictation.js','studio.js']);
  await delay(10);
  const el=id=>w.document.getElementById(id);
  const input=(id,value)=>{el(id).value=value;el(id).dispatchEvent(new w.Event('input'));};
  return {w,el,input};
}

test('Studio converts Latin words locally, protects identifiers and leaves the source untouched',async t=>{
  const env=environment(t), {el,input}=await studio(env);
  el('convert').click();
  const original='dhivehi raajje kihineh shukuriyyaa maruhabaa https://example.com/test a@b.com ID_22 ChatGPT';
  input('source',original);
  assert.equal(el('output').value,'ދިވެހި ރާއްޖެ ކިހިނެއް ޝުކުރިއްޔާ މަރުޙަބާ https://example.com/test a@b.com ID_22 ChatGPT');
  assert.equal(el('source').value,original);
  input('search','maruhabaa');
  assert.equal(el('matches').children.length,1);
  assert.deepEqual(env.errors,[]);
});

test('Studio English translation remains unmodified on refocus and cannot overwrite drafts',async t=>{
  const env=environment(t);
  env.storage.thaanaSettings.addReplyInstruction=true;
  const chat=await env.chat(), box=textareaComposer(chat);
  box.focus();
  const {el,input}=await studio(env);
  el('lang').click(); el('assist').click(); input('task','en'); input('source','ދިވެހި');
  await el('insert').onclick();
  box.blur(); box.focus();
  assert.equal(box.value,el('output').value);
  assert.match(box.value,/Translate into English/);
  input('source','Another request');
  await el('insert').onclick();
  assert.doesNotMatch(box.value,/Another request/);
  assert.equal(chat.fixture.submits,0);
  assert.deepEqual(env.errors,[]);
});

test('Studio letter preview, editing, language switching, local downloads and copying',async t=>{
  const env=environment(t),{el,input}=await studio(env);
  el('assist').click(); input('task','letter');input('to','Council');input('source','Bid');
  assert.match(el('output').value,/ލިބޭ ފަރާތް — Council/);
  input('output','ތާނަ & <test>');input('source','Edited');
  el('lang').click();
  assert.equal(el('write').textContent,'Write');
  await el('copy').onclick();await el('txt').onclick();await el('docx').onclick();
  assert.deepEqual(env.copyRequests,['ތާނަ & <test>']);
  assert.equal(await env.downloads[0].blob.text(),'ތާނަ & <test>');
  assert.match(await env.downloads[1].blob.text(),/ތާނަ.*&amp; &lt;test&gt;/);
  assert.ok(!JSON.stringify(env.storage).includes('Council'));
  assert.deepEqual(env.errors,[]);
});

test('Counts translate dynamically only on interface labels',async t=>{
  const env=environment(t),w=await env.chat(), el=w.document.createElement('button');
  w.document.body.append(el);el.textContent='3 files attached';
  await until(()=>THAANA.test(el.textContent),'count translation');
  el.textContent='12 sources';
  await until(()=>THAANA.test(el.textContent) && el.textContent.includes('12'),'new count');
  await env.set({enabled:false});
  await until(()=>el.textContent==='12 sources','restore latest count');
});

test('Every task prepares a local Thaana or English prompt and preserves source',async t=>{
  const env=environment(t),{el,input,w}=await studio(env);
  el('assist').click();
  input('source','ID 132 <x>');
  for (const key of Object.keys(w.StudioLanguage.tasks)) {
    input('task',key);
    assert.match(el('output').value,THAANA);
    el('lang').click();
    assert.match(el('output').value,/^[A-Z]/);
    assert.ok(el('output').value.endsWith('ID 132 <x>'));
    el('lang').click();
  }
  assert.deepEqual(env.errors,[]);
});

test('Mixed mode preserves common English, code, identifiers, and email',async t=>{
  const {w}=await studio(environment(t));
  const convert=w.StudioLanguage.transliterate;
  for (const [before,after] of [
    ['mi PDF file translate koh dhey','މި PDF file translate ކޮށް ދޭ'],
    ['please send the letter to male today','please send the letter to male today'],
    ['މި meeting 10:30 ga baavvaa','މި meeting 10:30 ގަ ބާއްވާ'],
    ['mi report final.pdf ah badhalu koh dhey','މި report final.pdf އަށް ބަދަލު ކޮށް ދޭ'],
    ['mi `dhivehi` @raajje #vaadhoo https://foo.mv/mi test+mi@email.mv','މި `dhivehi` @raajje #vaadhoo https://foo.mv/mi test+mi@email.mv'],
    ['mi report khulaasaa koh dhey','މި report ޚުލާސާ ކޮށް ދޭ'],
    ['hey, send at noon','hey, send at noon']
  ]) assert.equal(convert(before),after);
});

test('Personal spellings apply after reopening and can be removed',async t=>{
  const env=environment(t), {input,el}=await studio(env);
  el('convert').click();
  input('latin','island');input('spelling','ރަށް');await el('saveWord').onclick();
  input('latin','dhivehi');await el('keepWord').onclick();
  const second=await studio(env);second.el('convert').click();
  second.input('source','dhivehi island');
  assert.equal(second.el('output').value,'dhivehi ރަށް');
  second.input('search','island');
  await second.el('matches').querySelector('button').onclick();
  assert.equal(second.el('output').value,'dhivehi island');
  assert.ok(!JSON.stringify(env.storage).includes('dhivehi island'));
});

test('Local review suggests, fixes and undoes without guessing between words',async t=>{
  const {el,input,w}=await studio(environment(t));
  for (const before of ['ދިިވެހި','ދިވެހި ދިވެހި','ދިވހި']) {
    input('source',before);
    assert.equal(el('source').value,before);
    el('findings').querySelector('button:last-child').click();
    assert.equal(el('source').value,'ދިވެހި');
    el('undo').click();
    assert.equal(el('source').value,before);
  }
  assert.equal(w.StudioLanguage.review('ދިވެހި `ދިި`').length,0);
});

test('Floating mixed typing previews locally while preserving original input',async t=>{
  const env=environment(t),w=await env.chat();
  const shadow=w.document.querySelector('#thaana-tools-root').shadowRoot;
  shadow.querySelector('.mixed-toggle').click();
  const scratch=shadow.querySelector('.scratch');
  assert.equal(keydown(w,scratch,'d').defaultPrevented,false);
  scratch.value='mi report khulaasaa koh dhey';
  scratch.dispatchEvent(new w.Event('input'));
  assert.equal(shadow.querySelector('.mixed-preview').textContent,'މި report ޚުލާސާ ކޮށް ދޭ');
  shadow.querySelector('.mixed-toggle').click();
  assert.equal(scratch.value,'mi report khulaasaa koh dhey');
  assert.equal(w.fixture.submits,0);
});

test('Converted text goes directly to AI tools without retyping',async t=>{
  const {el,input}=await studio(environment(t));
  el('convert').click();input('source','dhivehi raajje');
  el('continueAI').click();
  assert.equal(el('source').value,'ދިވެހި ރާއްޖެ');
  assert.ok(el('output').value.endsWith(el('source').value));
});

test('Last reply imports text into Write and never saves or submits it',async t=>{
  const env=environment(t),chat=await env.chat();
  const msg=chat.document.createElement('section');
  msg.setAttribute('data-message-author-role','assistant');
  Object.defineProperty(msg,'innerText',{value:'ދިވެހި meeting 10:30'});
  chat.document.body.append(msg);
  const {el}=await studio(env);
  el('assist').click();
  await el('answer').onclick();
  assert.equal(el('source').value,'ދިވެހި meeting 10:30');
  assert.equal(el('write').getAttribute('aria-pressed'),'true');
  assert.equal(chat.fixture.submits,0);
  assert.ok(!JSON.stringify(env.storage).includes('meeting'));
});

test('Try an example exercises the actual converter without overwriting existing content',async t=>{
  const {el}=await studio(environment(t));
  el('convert').click();
  el('example').click();
  assert.equal(el('output').value,'މި PDF file translate ކޮށް ދޭ');
  assert.equal(el('example').hidden,true);
});

test('Bundled vocabulary including nasal clusters produces no false missing-vowel warnings',async t=>{
  const {w}=await studio(environment(t));
  const {words,review}=w.StudioLanguage;
  for (const value of Object.values(words)) assert.equal(review(value).length,0,value);
  assert.equal(review('ދިވހި')[0].fix,'ދިވެހި');
});

test('Dictionary forms, mixed-language context and protected English',async t=>{
  const {w}=await studio(environment(t));
  const {words,transliterate}=w.StudioLanguage;
  assert.ok(Object.keys(words).length>=1400);
  assert.equal(transliterate('rashuthakuge'),'ރަށުތަކުގެ');
  assert.equal(transliterate('mi report at noon'),'މި report at noon');
  assert.equal(transliterate('male voice dhivehi'),'male voice ދިވެހި');
  assert.equal(transliterate('male ah dhanee'),'މާލެ އަށް ދަނީ');
});

test('Ranked completions and corrections respect personal vocabulary',async t=>{
  const {w}=await studio(environment(t));
  const {suggest}=w.StudioLanguage;
  for(const input of ['dhi','ދި','ދިވހި','ދިވަހި']) assert.equal(suggest(input)[0],'ދިވެހި');
  assert.equal(suggest('','ދިވެހި ')[0],'ރާއްޖެ');
  assert.equal(suggest('noon','މި at ').length,0);
  assert.equal(suggest('dhi','',{dhi:''}).length,0);
  assert.equal(suggest('dhi','',{dhi:'ދީ'})[0],'ދީ');
  assert.equal(suggest('API').length,0);
  assert.equal(suggest('noon','mi ')[0],'ނޫން');
  assert.equal(suggest('','at noon ').length,0);
  assert.equal(suggest('','ޖަވާބު ')[0],'ދޭ');
  assert.equal(suggest('','thaana ')[0],'އަކުރުން');
});

test('Studio pages through the dictionary and searches all entries',async t=>{
  const {el,input}=await studio(environment(t));
  el('convert').click();
  input('search','');
  assert.equal(el('matches').children.length,61);
  el('matches').lastElementChild.click();
  assert.equal(el('matches').children.length,121);
  input('search','rashuthakuge');
  assert.ok(el('matches').textContent.includes('ރަށުތަކުގެ'));
});

test('Corpus lookup, transliteration keys and multiword contexts',async t=>{
  const {w}=await studio(environment(t));
  const {latinKey,predict,suggest}=w.StudioLanguage;
  assert.ok(w.ThaanaCorpus[0].length>20000);
  assert.equal(latinKey('ދިވެހި'),'dhivehi');
  assert.equal(latinKey('ދޯނި'),'dhoani');
  const ctx=['ދިވެހި','ރާއްޖޭގެ'];
  assert.notEqual(predict(ctx,1)[0],predict(ctx)[0]);
  assert.equal(suggest('',ctx.join(' ')+' ')[0],'ގައުމީ');
  assert.equal(suggest('',ctx.join(' ')+'. ').length,0);
  assert.equal(suggest('dhivehi','',{dhivehi:''}).length,0);
});

test('Grammar flags tense and person without changing meaning, formal style is optional',async t=>{
  const {w}=await studio(environment(t));
  const {grammar}=w.StudioLanguage;
  for(const [text,kind] of [['އިއްޔެ މާލެ ދާނަން','tense'],['މާދަމާ ދިޔައިން','tense'],['އަހަރެން ދާނެ','person'],['ކޮބާ.','question']]){
    const [issue]=grammar(text);
    assert.equal(issue.kind,kind);
    assert.equal(issue.fix,null);
    assert.equal(text.slice(issue.start,issue.end),issue.raw);
  }
  for(const text of ['އަހަރެން ދާނަން','އިއްޔެ ދިޔައިން','މާދަމާ ދާނަން','އިއްޔެ. ދާނަން','`އިއްޔެ ދާނަން`','ކޮބާ؟'])assert.equal(grammar(text).length,0);
  assert.equal(grammar('މަގޭ',true)[0].fix,'އަޅުގަނޑުގެ');
});

test('Observed Latin collisions are flagged and cannot displace base spellings',async t=>{
  const {w,el,input}=await studio(environment(t));
  const result=w.StudioLanguage.suggest('maruhabaa');
  assert.equal(result[0],'މަރުޙަބާ');
  assert.ok(!result.includes('މަރުހަބާ'));
  el('convert').click();
  input('search','މަރުހަބާ');
  assert.ok(el('matches').querySelector('small').textContent.includes('ތަފާތު'));
});

test('Studio keeps letter and review instructions free of boilerplate language requests',async t=>{
  const {w}=await studio(environment(t));
  for(const key of ['meaning','proof','letter','summary','formal']){
    for(const dv of [false,true]){
      const draft=w.StudioLanguage.prompt(key,'މި ސިޓީ',[],dv);
      assert.doesNotMatch(draft,/Write in Dhivehi using Thaana|ދިވެހިން ތާނަ އަކުރުން ލިޔޭ/);
      assert.ok(draft.endsWith('މި ސިޓީ'));
    }
  }
});

test('Mixed questions join known nouns and preserve protected text and personal choices',async t=>{
  const {w}=await studio(environment(t));
  const convert=w.StudioLanguage.transliterate;
  for(const input of ['dhoni akee kobaa?', 'Dhoaniakee kobaa?', 'dhoniakee kobaa?'])
    assert.equal(convert(input),'ދޯނިއަކީ ކޮބާ؟');
  assert.equal(convert('mas huni akee kobaa?'),'މަސްހުނިއަކީ ކޮބާ؟');
  assert.equal(convert('mashuni akee kobaa?'),'މަސްހުނިއަކީ ކޮބާ؟');
  assert.equal(convert('dhivehi akee kobaa?\nWhat time?'),'ދިވެހިއަކީ ކޮބާ؟\nWhat time?');
  for(const input of ['`dhoni akee kobaa?`','https://example.org/dhoniakee?kobaa?', 'dhoniakee@example.org', 'DHONI AKEE?', 'Akee?', 'dhoniakee.pdf'])
    assert.equal(convert(input),input);
  assert.equal(convert('dhoni akee?', 'mixed',{dhoni:''}),'dhoni akee?');
  assert.equal(convert('dhoni akee?', 'mixed',{akee:''}),'ދޯނި akee?');
  assert.equal(convert('dhoniakee?', 'mixed',{dhoniakee:''}),'dhoniakee?');
  assert.equal(convert('dhoni, akee?'),'ދޯނި, akee?');
});

test('Subtitle round trip preserves speaker names, times and Thaana',async t=>{
  const {w}=await studio(environment(t));
  const {parse,format}=w.ThaanaMedia;
  const source='1\r\n00:00:01,005 --> 00:00:02,999\r\nA: ހެލޯ\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,001\r\nB: Hello';
  const vtt=format(parse(source),'vtt');
  assert.ok(vtt.startsWith('WEBVTT\n\n00:00:01.005'));
  assert.equal(format(parse(vtt),'srt').trim(),source.replaceAll('\r',''));
});
test('Invalid subtitles do not silently alter timing',async t=>{
  const {w}=await studio(environment(t));
  const {parse,format}=w.ThaanaMedia;
  for(const bad of ['','00:03.000 --> 00:02.000\nA','00:60.000 --> 02:00.000\nB','No timestamps'])
    assert.throws(()=>parse(bad));
  assert.throws(()=>format([{start:25,end:35,text:'a'},{start:1,end:2,text:'b'}],'vtt'));
});
