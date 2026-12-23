/* Local key-by-key Divehi Phonetic input. Mapping reference:
 * https://learn.microsoft.com/en-us/globalization/keyboards/kbddiv1.html
 * This is a keyboard layout, not a whole-word transliteration service.
 */
(() => {
  'use strict';
  const NORMAL = Object.freeze({
    q:'ް',w:'އ',e:'ެ',r:'ރ',t:'ތ',y:'ޔ',u:'ު',i:'ި',o:'ޮ',p:'ޕ',
    a:'ަ',s:'ސ',d:'ދ',f:'ފ',g:'ގ',h:'ހ',j:'ޖ',k:'ކ',l:'ލ',
    z:'ޒ',x:'×',c:'ޗ',v:'ވ',b:'ބ',n:'ނ',m:'މ'
  });
  const SHIFT = Object.freeze({
    q:'ޤ',w:'ޢ',e:'ޭ',r:'ޜ',t:'ޓ',y:'ޠ',u:'ޫ',i:'ީ',o:'ޯ',p:'÷',
    a:'ާ',s:'ށ',d:'ޑ',f:'ﷲ',g:'ޣ',h:'ޙ',j:'ޛ',k:'ޚ',l:'ޅ',
    z:'ޡ',x:'ޘ',c:'ޝ',v:'ޥ',b:'ޞ',n:'ޏ',m:'ޟ'
  });
  const PUNCTUATION = Object.freeze({',':'،',';':'؛','?':'؟','[':']',']':'[','{':'}','}':'{','(':')',')':'(','<':'>','>':'<'});
  const ROWS = Object.freeze(['qwertyuiop', 'asdfghjkl', 'zxcvbnm']);

  function mapEvent(event) {
    if (!event || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229 || event.getModifierState?.('AltGraph')) return null;
    const key = event.key;
    if (typeof key !== 'string' || key.length !== 1) return null;
    // Use the actual Latin character so native Thaana input is never mapped
    // twice. Shift selects the layer; Caps Lock does not change the layout.
    if (/^[a-z]$/i.test(key)) return (event.shiftKey ? SHIFT : NORMAL)[key.toLowerCase()] || null;
    return PUNCTUATION[key] || null;
  }

  function isTextField(element) {
    const view = element?.ownerDocument?.defaultView;
    return !!view && (element instanceof view.HTMLTextAreaElement || (element instanceof view.HTMLInputElement && ['text','search','url','tel','email'].includes(element.type)));
  }

  function insertAtSelection(element, text) {
    if (!element || typeof text !== 'string' || !text || element.disabled || element.readOnly || element.getAttribute?.('aria-disabled') === 'true') return false;
    const document = element.ownerDocument, view = document?.defaultView;
    if (!document || !view) return false;
    const field = isTextField(element);
    const editable = element.isContentEditable || element.matches?.('[contenteditable="true"],[contenteditable="plaintext-only"],[contenteditable=""]');
    if (!field && !editable) return false;
    if (!field) {
      const selection = view.getSelection();
      if (!selection?.rangeCount || !element.contains(selection.anchorNode) || !element.contains(selection.focusNode)) return false;
    }
    const before = field ? element.value : element.textContent;
    let inputSeen = false;
    const recordInput = () => { inputSeen = true; };
    element.addEventListener('input', recordInput);
    let nativeResult = false;
    try {
      if (typeof document.execCommand === 'function') nativeResult = document.execCommand('insertText', false, text) === true;
    } catch (_) { /* Leave the original key available if native editing fails. */ }
    finally { element.removeEventListener('input', recordInput); }
    const after = field ? element.value : element.textContent;
    if (nativeResult || after !== before) {
      if (!inputSeen) element.dispatchEvent(new view.InputEvent('input', { bubbles:true, composed:true, inputType:'insertText', data:text }));
      return true;
    }
    // A textarea fallback is safe for the extension's own writing box and old
    // plain-text composers. Rich editors must keep their native document model.
    if (!field) return false;
    const start = element.selectionStart, end = element.selectionEnd;
    if (typeof start !== 'number' || typeof end !== 'number') return false;
    const next = before.slice(0, start) + text + before.slice(end);
    if (element.maxLength >= 0 && next.length > element.maxLength) return false;
    const prototype = element instanceof view.HTMLTextAreaElement ? view.HTMLTextAreaElement.prototype : view.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (!setter) return false;
    setter.call(element, next);
    element.setSelectionRange(start + text.length, start + text.length);
    element.dispatchEvent(new view.InputEvent('input', { bubbles:true, composed:true, inputType:'insertText', data:text }));
    return element.value === next;
  }

  function attach(root, config) {
    const composing = new WeakSet();
    let inserting = false;
    let lastWarning = 0;
    function compositionStart(event) { const target=config.resolveTarget(event); if (target) composing.add(target); }
    function compositionEnd(event) { const target=config.resolveTarget(event); if (target) composing.delete(target); }
    function beforeinput(event) {
      if (event.inputType !== 'insertText' || event.isComposing || event.dataTransfer || !event.cancelable || event.defaultPrevented || !/^[a-z]$/i.test(event.data || '')) return;
      handle(event, mapEvent({key:event.data, shiftKey:event.data===event.data.toUpperCase()}));
    }
    function keydown(event) {
      if(event.cancelable) handle(event,mapEvent(event));
    }
    function handle(event,mapped) {
      if (inserting || !config.isEnabled()) return;

      if (mapped === null) return;
      const target = config.resolveTarget(event);
      if (!target || composing.has(target) || target.disabled || target.readOnly) return;
      inserting = true;
      let accepted = false;
      try { accepted = insertAtSelection(target, mapped); }
      finally { inserting = false; }
      if (accepted) {
        event.preventDefault();
        event.stopPropagation();
      } else if (Date.now() - lastWarning > 2000) {
        lastWarning = Date.now();
        config.onFailure?.('This editor could not accept Thaana input. Use the Write box, then copy your text into ChatGPT.');
      }
    }
    root.addEventListener('beforeinput',beforeinput,true);
    root.addEventListener('keydown', keydown, true);
    root.addEventListener('compositionstart', compositionStart, true);
    root.addEventListener('compositionend', compositionEnd, true);
    return { destroy() {
      root.removeEventListener('beforeinput',beforeinput,true);
      root.removeEventListener('keydown', keydown, true);
      root.removeEventListener('compositionstart', compositionStart, true);
      root.removeEventListener('compositionend', compositionEnd, true);
    } };
  }
  globalThis.ThaanaKeyboard = Object.freeze({ NORMAL, SHIFT, ROWS, mapEvent, insertAtSelection, attach });
})();
