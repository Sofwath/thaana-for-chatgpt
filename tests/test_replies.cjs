/* Actual reply-language module tests in jsdom. A native-edit adapter is used
   for rich text. These tests do not establish Chrome/ProseMirror integration,
   native undo, browser focus behavior, or generated reply language quality. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const ROOT = path.resolve(__dirname, '..');
const keyboardSource = fs.readFileSync(path.join(ROOT, 'keyboard.js'), 'utf8');
const repliesSource = fs.readFileSync(path.join(ROOT, 'reply-language.js'), 'utf8');

function setup(t, rich = false) {
  const editor = rich ? '<div id="prompt-textarea" contenteditable="true"><p><br></p></div>' : '<textarea id="prompt-textarea"></textarea>';
  const dom = new JSDOM(`<!doctype html><form>${editor}<input id="search"><button type="submit">Send</button></form>`, { url: 'https://chatgpt.com/', runScripts: 'outside-only', pretendToBeVisual: true });
  const window = dom.window, document = window.document, target = document.querySelector('#prompt-textarea');
  window.eval(keyboardSource); window.eval(repliesSource);
  const state = { mode: 'dv', enabled: true, submits: 0, failures: [], calls: [] };
  document.querySelector('form').addEventListener('submit', event => { event.preventDefault(); state.submits++; });
  const resolveTarget = event => event?.composedPath().find(node => node === target) || null;
  function attach() {
    return window.ThaanaReplies.attach(document, { getMode: () => state.mode, isEnabled: () => state.enabled, getComposer: () => target, resolveTarget, onFailure: message => state.failures.push(message) });
  }
  t.after(() => window.close());
  return { window, document, target, state, attach, resolveTarget, TEXT: window.ThaanaReplies.TEXT };
}

function input(window, target) { target.dispatchEvent(new window.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' })); }
function key(window, target, text, extra = {}) {
  const event = new window.KeyboardEvent('keydown', { key: text, bubbles: true, composed: true, cancelable: true, ...extra });
  target.dispatchEvent(event); return event;
}
function nativeAdapter(env) {
  const { window, document, target, state } = env;
  document.execCommand = (command, _showUI, text) => {
    state.calls.push({ command, text });
    const selection = window.getSelection();
    if (!selection.rangeCount) return false;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const node = document.createTextNode(text); range.insertNode(node);
    range.setStartAfter(node); range.collapse(true); selection.removeAllRanges(); selection.addRange(range);
    target.dispatchEvent(new window.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
    return true;
  };
}

test('reply helper attaches without focusing or changing an existing draft', t => {
  const env = setup(t); env.target.value = 'My existing question.';
  env.attach();
  assert.equal(env.target.value, 'My existing question.');
  assert.equal(env.document.activeElement, env.document.body);
  assert.equal(env.state.submits, 0);
});

test('empty draft focus prepares a visible request and leaves the caret after a blank line', t => {
  const env = setup(t); env.attach(); env.target.focus();
  assert.equal(env.target.value, env.TEXT.dv + '\n\n');
  assert.equal(env.target.selectionStart, env.target.value.length);
  assert.equal(env.target.selectionEnd, env.target.value.length);
  assert.equal(env.state.submits, 0);
  assert.deepEqual(env.state.failures, []);
});

test('initial nonempty draft receives an appended request and keeps its selection', t => {
  const env = setup(t); env.target.value = 'My existing question.'; env.target.setSelectionRange(3, 11);
  env.attach(); env.target.focus();
  assert.equal(env.target.value, 'My existing question.\n\n' + env.TEXT.dv);
  assert.equal(env.target.selectionStart, 3); assert.equal(env.target.selectionEnd, 11);
  assert.equal(env.state.submits, 0);
});

test('explicit language switches replace only the owned request and preserve question and caret', t => {
  const env = setup(t), controller = env.attach(); env.target.focus();
  const question = 'Keep my question, URL https://example.com and 123 unchanged.';
  env.target.value += question; env.target.setSelectionRange(env.target.value.length - 7, env.target.value.length - 7); input(env.window, env.target);
  const oldCaret = env.target.selectionStart;
  env.state.mode = 'en'; assert.equal(controller.sync(), true);
  assert.equal(env.target.value, env.TEXT.en + '\n\n' + question);
  assert.equal(env.target.selectionStart, oldCaret + env.TEXT.en.length - env.TEXT.dv.length);
  env.state.mode = 'dv'; assert.equal(controller.sync(), true);
  assert.equal(env.target.value, env.TEXT.dv + '\n\n' + question);
  assert.equal(env.target.selectionStart, oldCaret);
  assert.equal(env.state.submits, 0);
});

test('coincidentally matching user text is never treated as the owned request', t => {
  const env = setup(t), original = env.TEXT.dv + ' This sentence is my quoted example.';
  env.target.value = original;
  const controller = env.attach(); env.target.focus();
  env.state.mode = 'en'; assert.equal(controller.sync(), true);
  assert.equal(env.target.value, original + '\n\n' + env.TEXT.en);
});

test('edits before an appended request move its ownership offset safely', t => {
  const env = setup(t); env.target.value = 'Original question.';
  const controller = env.attach(); env.target.focus();
  env.target.value = 'Extra context. ' + env.target.value; input(env.window, env.target);
  env.state.mode = 'en'; assert.equal(controller.sync(), true);
  assert.equal(env.target.value, 'Extra context. Original question.\n\n' + env.TEXT.en);
});

test('manual removal stays removed during automatic handling; explicit mode change adds once', t => {
  const env = setup(t), controller = env.attach(); env.target.focus();
  env.target.value = 'Only my question.'; input(env.window, env.target);
  env.document.querySelector('#search').focus(); env.target.focus();
  key(env.window, env.target, 'd'); key(env.window, env.target, 'i');
  assert.equal(env.target.value, 'Only my question.');
  env.state.mode = 'en'; assert.equal(controller.sync(), true);
  assert.equal(env.target.value, 'Only my question.\n\n' + env.TEXT.en);
  controller.sync(); assert.equal(env.target.value, 'Only my question.\n\n' + env.TEXT.en);
});

test('clearing a sent draft while focus remains allows the next printable key to prepare a fresh request', t => {
  const env = setup(t); env.attach(); env.target.focus();
  env.target.value += 'First question.'; input(env.window, env.target);
  // Simulate a framework clear with no input event and no focus transition.
  env.target.value = '';
  const event = key(env.window, env.target, 'd');
  assert.equal(env.target.value, env.TEXT.dv + '\n\n');
  assert.equal(event.defaultPrevented, false);
  assert.equal(env.state.submits, 0);
});

test('composition, shortcuts and Enter are not intercepted', t => {
  const env = setup(t); env.attach();
  env.target.dispatchEvent(new env.window.CompositionEvent('compositionstart', { bubbles: true, composed: true }));
  env.target.focus(); key(env.window, env.target, 'd', { isComposing: true });
  assert.equal(env.target.value, '');
  env.target.value = 'ދިވެހި'; input(env.window, env.target);
  env.target.dispatchEvent(new env.window.CompositionEvent('compositionend', { bubbles: true, composed: true }));
  assert.equal(env.target.value, 'ދިވެހި');
  for (const [name, extra] of [['Enter', {}], ['a', { ctrlKey:true }], ['a', { metaKey:true }], ['a', { altKey:true }]]) {
    assert.equal(key(env.window, env.target, name, extra).defaultPrevented, false);
    assert.equal(env.target.value, 'ދިވެހި');
  }
  assert.equal(env.state.submits, 0);
});

test('blank-draft paste preparation never reads or transforms clipboard contents', t => {
  const env = setup(t); env.attach();
  const event = new env.window.Event('paste', { bubbles: true, composed: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { get() { throw new Error('Clipboard must not be read'); } });
  env.target.dispatchEvent(event);
  assert.equal(env.target.value, env.TEXT.dv + '\n\n');
  assert.equal(event.defaultPrevented, false);
  env.target.value += 'Pasted English text.'; input(env.window, env.target);
  assert.equal(env.target.value, env.TEXT.dv + '\n\nPasted English text.');
});

test('rich drafts retain their original nodes during append and language replacement', t => {
  const env = setup(t, true); nativeAdapter(env);
  env.target.innerHTML = '<p>My <strong id="kept">bold question</strong>.</p>';
  const kept = env.target.querySelector('#kept');
  env.target.focus();
  const range = env.document.createRange(); range.setStart(kept.firstChild, 2); range.setEnd(kept.firstChild, 6);
  env.window.getSelection().removeAllRanges(); env.window.getSelection().addRange(range);
  const controller = env.attach(); assert.equal(controller.sync(), true);
  assert.equal(env.target.querySelector('#kept'), kept);
  assert.equal(env.target.querySelector('p').innerHTML, 'My <strong id="kept">bold question</strong>.');
  assert.equal(env.window.getSelection().toString(), 'ld q');
  env.state.mode = 'en'; assert.equal(controller.sync(), true);
  assert.equal(env.target.querySelector('#kept'), kept);
  assert.equal(env.target.textContent, 'My bold question.\u00a0' + env.TEXT.en);
  assert.equal(env.window.getSelection().toString(), 'ld q');
  assert.equal(env.state.submits, 0);
});

test('native rich-editor failure keeps the original draft and key usable and reports the problem', t => {
  const env = setup(t, true); env.document.execCommand = () => false;
  env.target.innerHTML = '<p>Original rich draft.</p>';
  const before = env.target.innerHTML, controller = env.attach();
  assert.equal(controller.sync(), false);
  assert.equal(env.target.innerHTML, before);
  const event = key(env.window, env.target, 'd');
  assert.equal(event.defaultPrevented, false);
  assert.equal(env.target.innerHTML, before);
  assert.equal(env.state.failures.length, 1);
  assert.equal(env.state.submits, 0);
});

test('reply preference and keyboard handlers work in order without duplicating or submitting text', t => {
  const env = setup(t); env.attach();
  env.window.ThaanaKeyboard.attach(env.document, { isEnabled: () => true, resolveTarget: env.resolveTarget, onFailure: message => env.state.failures.push(message) });
  env.target.focus();
  for (const letter of 'divehi') key(env.window, env.target, letter);
  assert.equal(env.target.value, env.TEXT.dv + '\n\nދިވެހި');
  assert.equal(env.state.submits, 0);
  assert.deepEqual(env.state.failures, []);
});

test('disabled and destroyed helpers leave drafts untouched', t => {
  const env = setup(t); env.state.enabled = false;
  const controller = env.attach(); env.target.focus();
  assert.equal(controller.sync(), false); key(env.window, env.target, 'd'); assert.equal(env.target.value, '');
  env.state.enabled = true; assert.equal(controller.sync(), true);
  controller.destroy(); env.target.value = ''; key(env.window, env.target, 'd'); assert.equal(env.target.value, '');
});

test('rich composer stays empty on focus and mode changes and separates the first typed key inside one paragraph',t=>{
 const env=setup(t,true);nativeAdapter(env);
 const c=env.attach(); const box=env.target;
 env.window.ThaanaKeyboard.attach(env.window,{resolveTarget:env.resolveTarget,isEnabled:()=>true});
 for(let i=0;i<2;i++){
   box.focus();c.sync(false);
   assert.equal(box.textContent,'');
   key(env.window,box,'d');
   assert.equal(box.textContent,env.TEXT.dv+'\u00a0ދ');
   assert.equal(box.querySelectorAll('p').length,1);
   assert.equal(box.firstChild.textContent,box.textContent);
   box.innerHTML='<p><br></p>';input(env.window,box);
 }
});
