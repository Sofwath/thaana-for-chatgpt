/* Actual keyboard module tests in jsdom.
   Native editing is represented by an explicit adapter where needed. These
   checks do not prove Chrome/ProseMirror integration, native undo, visual caret
   placement, operating-system composition, or real browser key events. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const source = fs.readFileSync(path.join(__dirname, '..', 'keyboard.js'), 'utf8');

function setup(t) {
  const dom = new JSDOM('<!doctype html><form><textarea id="own"></textarea><input id="search"><div id="editor" contenteditable="true"><p>before middle after</p></div><textarea id="readonly" readonly>instructions</textarea></form>', { url: 'https://chatgpt.com/', runScripts: 'outside-only', pretendToBeVisual: true });
  const window = dom.window;
  window.eval(source);
  let submits = 0;
  window.document.querySelector('form').addEventListener('submit', event => { event.preventDefault(); submits++; });
  t.after(() => window.close());
  return { window, document: window.document, api: window.ThaanaKeyboard, submits: () => submits };
}

const key = (value, extra = {}) => ({ key: value, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, keyCode: 0, defaultPrevented: false, getModifierState: () => false, ...extra });

function press(window, element, value, extra = {}) {
  element.focus();
  const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, composed: true, cancelable: true, ...extra });
  element.dispatchEvent(event);
  return event;
}

function resolveKnown(event) {
  return event.composedPath().find(node => node?.matches?.('#own,#editor,.scratch')) || null;
}

function selectRange(window, element, start, end = start) {
  element.focus();
  const range = window.document.createRange();
  const text = element.querySelector('p')?.firstChild || element.firstChild;
  range.setStart(text, start); range.setEnd(text, end);
  const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
}

function nativeAdapter(window, calls, returnValue = true) {
  window.document.execCommand = (command, showUI, value) => {
    calls.push({ command, showUI, value });
    const active = window.document.activeElement;
    if (active?.tagName === 'TEXTAREA') {
      const start = active.selectionStart, end = active.selectionEnd;
      active.value = active.value.slice(0, start) + value + active.value.slice(end);
      active.setSelectionRange(start + value.length, start + value.length);
      active.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    } else {
      const selection = window.getSelection();
      if (!selection.rangeCount) return false;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const text = window.document.createTextNode(value); range.insertNode(text);
      range.setStartAfter(text); range.collapse(true); selection.removeAllRanges(); selection.addRange(range);
      active.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    }
    return returnValue;
  };
}

test('phonetic key sequences produce the documented Dhivehi words', t => {
  const { api } = setup(t);
  assert.equal([... 'divehi'].map(value => api.mapEvent(key(value))).join(''), 'ދިވެހި');
  assert.equal([... 'waharenq'].map(value => api.mapEvent(key(value))).join(''), 'އަހަރެން');
});

test('all letter keys follow the phonetic layout and Shift works independently of Caps Lock', t => {
  const { api } = setup(t);
  // Expected Windows Divehi Phonetic alphabet, independent of module exports.
  const keys = [...'qwertyuiopasdfghjklzxcvbnm'];
  const lower = [...'ްއެރތޔުިޮޕަސދފގހޖކލޒ×ޗވބނމ'];
  const upper = [...'ޤޢޭޜޓޠޫީޯ÷ާށޑﷲޣޙޛޚޅޡޘޝޥޞޏޟ'];
  assert.equal(lower.length, keys.length); assert.equal(upper.length, keys.length);
  for (const [index, latin] of keys.entries()) {
    const normal = lower[index], shifted = upper[index];
    assert.equal(api.mapEvent(key(latin)), normal);
    assert.equal(api.mapEvent(key(latin.toUpperCase(), { getModifierState: name => name === 'CapsLock' })), normal);
    assert.equal(api.mapEvent(key(latin.toUpperCase(), { shiftKey: true })), shifted);
    assert.equal(api.mapEvent(key(latin, { shiftKey: true, getModifierState: name => name === 'CapsLock' })), shifted);
  }
});

test('punctuation follows the documented phonetic layout without altering digits', t => {
  const { api } = setup(t);
  for (const [latin, mapped] of Object.entries({ ',':'،', ';':'؛', '?':'؟', '[':']', ']':'[', '{':'}', '}':'{', '(' : ')', ')' : '(', '<':'>', '>':'<' })) assert.equal(api.mapEvent(key(latin)), mapped, latin);
  for (const value of '0123456789') assert.equal(api.mapEvent(key(value)), null);
});

test('shortcuts, navigation, composition and already-native text pass through', t => {
  const { api } = setup(t);
  for (const extra of [{ ctrlKey:true },{ metaKey:true },{ altKey:true },{ isComposing:true },{ keyCode:229 },{ defaultPrevented:true },{ getModifierState: name => name === 'AltGraph' }]) assert.equal(api.mapEvent(key('d', extra)), null);
  for (const value of ['Backspace','Delete','Tab','Enter','ArrowLeft','ArrowRight','Escape','Dead','Process',' ','ދ','ަ','é','😀']) assert.equal(api.mapEvent(key(value)), null, value);
});

test('textarea fallback inserts at the caret and replaces only the current selection', t => {
  const { api, document } = setup(t);
  const field = document.querySelector('#own'); field.value = 'before middle after'; field.focus();
  field.setSelectionRange(7, 13);
  const inputs = []; field.addEventListener('input', event => inputs.push(event.data));
  assert.equal(api.insertAtSelection(field, 'ދ'), true);
  assert.equal(field.value, 'before ދ after');
  assert.equal(field.selectionStart, 8); assert.equal(field.selectionEnd, 8);
  assert.equal(inputs.length, 1);
  assert.equal(api.insertAtSelection(field, 'ި'), true);
  assert.equal(field.value, 'before ދި after');
});

test('read-only and disabled fields reject insertion without modifying their contents', t => {
  const { api, document } = setup(t);
  const readonly = document.querySelector('#readonly');
  assert.equal(api.insertAtSelection(readonly, 'ދ'), false); assert.equal(readonly.value, 'instructions');
  const disabled = document.querySelector('#own'); disabled.disabled = true; disabled.value = 'unchanged';
  assert.equal(api.insertAtSelection(disabled, 'ދ'), false); assert.equal(disabled.value, 'unchanged');
});

test('contenteditable native-edit adapter preserves surrounding rich-text nodes and selection', t => {
  const { api, document, window } = setup(t);
  const editor = document.querySelector('#editor');
  editor.innerHTML = '<p>before middle after</p><strong id="untouched">tail</strong>';
  Object.defineProperty(editor, 'isContentEditable', { value:true });
  const untouched = editor.querySelector('#untouched');
  const calls = []; nativeAdapter(window, calls);
  selectRange(window, editor, 7, 13);
  assert.equal(api.insertAtSelection(editor, 'ދ'), true);
  assert.equal(editor.querySelector('p').textContent, 'before ދ after');
  assert.equal(editor.querySelector('#untouched'), untouched);
  assert.deepEqual(calls, [{ command:'insertText', showUI:false, value:'ދ' }]);
});

test('failed contenteditable insertion leaves the original keystroke uncancelled and reports fallback', t => {
  const { api, document, window } = setup(t);
  const editor = document.querySelector('#editor'); Object.defineProperty(editor, 'isContentEditable', { value:true });
  document.execCommand = () => false;
  const failures = []; api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: message => failures.push(message) });
  selectRange(window, editor, 3);
  const before = editor.innerHTML;
  const event = press(window, editor, 'd');
  assert.equal(event.defaultPrevented, false); assert.equal(editor.innerHTML, before); assert.equal(failures.length, 1);
});

test('a native edit that changes the document but reports false is not followed by a duplicate key', t => {
  const { api, document, window } = setup(t);
  const editor = document.querySelector('#editor'); Object.defineProperty(editor, 'isContentEditable', { value:true });
  const calls = []; nativeAdapter(window, calls, false);
  api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: () => {} });
  selectRange(window, editor, 7, 13);
  const event = press(window, editor, 'd');
  assert.equal(event.defaultPrevented, true); assert.equal(editor.querySelector('p').textContent, 'before ދ after'); assert.equal(calls.length, 1);
});

test('attached keyboard only handles approved fields and obeys mode and destroy', t => {
  const { api, document, window } = setup(t);
  let enabled = false;
  const control = api.attach(document, { isEnabled: () => enabled, resolveTarget: resolveKnown, onFailure: () => {} });
  const own = document.querySelector('#own'), search = document.querySelector('#search');
  assert.equal(press(window, own, 'd').defaultPrevented, false); assert.equal(own.value, '');
  enabled = true;
  assert.equal(press(window, search, 'd').defaultPrevented, false); assert.equal(search.value, '');
  assert.equal(press(window, own, 'd').defaultPrevented, true); assert.equal(own.value, 'ދ');
  control.destroy();
  assert.equal(press(window, own, 'i').defaultPrevented, false); assert.equal(own.value, 'ދ');
});

test('repeat typing remains ordered and does not submit a form', t => {
  const { api, document, window, submits } = setup(t);
  const field = document.querySelector('#own');
  api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: () => {} });
  for (const value of 'divehi') assert.equal(press(window, field, value, { repeat:true }).defaultPrevented, true);
  assert.equal(field.value, 'ދިވެހި');
  assert.equal(press(window, field, 'Enter').defaultPrevented, false);
  assert.equal(submits(), 0);
});

test('composition sessions pass through even when a key lacks isComposing', t => {
  const { api, document, window } = setup(t);
  const field = document.querySelector('#own');
  api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: () => {} });
  field.focus(); field.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles:true, composed:true }));
  assert.equal(press(window, field, 'd').defaultPrevented, false); assert.equal(field.value, '');
  field.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles:true, composed:true }));
  assert.equal(press(window, field, 'd').defaultPrevented, true); assert.equal(field.value, 'ދ');
});

test('paste, drop and replacement input events do not trigger keyboard conversion', t => {
  const { api, document, window } = setup(t);
  const field = document.querySelector('#own'); field.value = 'English text';
  api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: () => {} });
  for (const type of ['insertFromPaste','insertFromDrop','insertReplacementText']) {
    const event = new window.InputEvent('beforeinput', { bubbles:true, cancelable:true, inputType:type, data:'divehi' });
    field.dispatchEvent(event); assert.equal(event.defaultPrevented, false); assert.equal(field.value, 'English text');
  }
});

test('shadow-root writing fields are reached through composed events exactly once', t => {
  const { api, document, window } = setup(t);
  const host = document.createElement('div'), shadow = host.attachShadow({ mode:'open' }); document.body.append(host);
  const field = document.createElement('textarea'); field.className = 'scratch'; shadow.append(field);
  api.attach(document, { isEnabled: () => true, resolveTarget: resolveKnown, onFailure: () => {} });
  const event = press(window, field, 'd');
  assert.equal(event.defaultPrevented, true); assert.equal(field.value, 'ދ');
});
