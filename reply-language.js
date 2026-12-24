/* Visible reply-language requests. No send interception or hidden messages. */
(() => {
  'use strict';
  const TEXT = Object.freeze({
    dv: 'ދިވެހިން ތާނައަކުރުން ޖަވާބުދޭ.',
    en: 'Please reply in English.'
  });

  function attach(document, config) {
    const view = document.defaultView;
    const records = new WeakMap(), composing = new WeakSet();
    let editing = false, destroyed = false;
    const field = element => element instanceof view.HTMLTextAreaElement || element instanceof view.HTMLInputElement;
    const value = element => field(element) ? element.value : element.textContent;
    const mode = () => config.getMode() === 'dv' ? 'dv' : 'en';
    const usable = element => !!element && element.isConnected && !element.disabled && !element.readOnly && element.getAttribute('aria-disabled') !== 'true';

    function offsetAt(element, node, offset) {
      const range = document.createRange();
      range.selectNodeContents(element); range.setEnd(node, offset);
      return range.toString().length;
    }

    function selectionOf(element) {
      if (field(element)) return { start: element.selectionStart, end: element.selectionEnd, direction: element.selectionDirection };
      const selection = view.getSelection();
      if (!selection?.rangeCount) return null;
      const range = selection.getRangeAt(0);
      if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return null;
      return {
        start: offsetAt(element, range.startContainer, range.startOffset),
        end: offsetAt(element, range.endContainer, range.endOffset),
        range: range.cloneRange(),
        direction: selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset ? 'backward' : 'forward'
      };
    }

    function pointAt(element, offset) {
      const walker = document.createTreeWalker(element, view.NodeFilter.SHOW_TEXT);
      let node, remaining = Math.max(0, offset);
      while ((node = walker.nextNode())) {
        if (remaining <= node.data.length) return [node, remaining];
        remaining -= node.data.length;
      }
      return [element, element.childNodes.length];
    }

    function select(element, start, end = start, direction = 'forward', endOfEditor = false) {
      if (field(element)) { element.setSelectionRange(start, end, direction); return; }
      const range = document.createRange();
      if (!element.textContent && element.querySelector('p')) {
        range.selectNodeContents(element.querySelector('p'));range.collapse(true);
      } else if (endOfEditor) { range.selectNodeContents(element); range.collapse(false); }
      else { range.setStart(...pointAt(element, start)); range.setEnd(...pointAt(element, end)); }
      const selection = view.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      if (direction === 'backward' && typeof selection.setBaseAndExtent === 'function') {
        selection.setBaseAndExtent(range.endContainer, range.endOffset, range.startContainer, range.startOffset);
      }
    }

    function restoreSelection(element, saved, transform, preferRange = false) {
      if (!saved) return;
      try {
        if (preferRange && saved.range && element.contains(saved.range.startContainer) && element.contains(saved.range.endContainer)) {
          const selection = view.getSelection(); selection.removeAllRanges(); selection.addRange(saved.range);
          if (saved.direction === 'backward' && typeof selection.setBaseAndExtent === 'function') selection.setBaseAndExtent(saved.range.endContainer, saved.range.endOffset, saved.range.startContainer, saved.range.startOffset);
        } else select(element, transform(saved.start), transform(saved.end), saved.direction);
      } catch (_) { /* Leave a valid native editing selection in place. */ }
    }

    function inspect(element) {
      const current = value(element);
      let record = records.get(element);
      if (!record) return null;
      // ChatGPT can clear a submitted draft without emitting an input event.
      if (!current.trim() && record.snapshot.trim()) { records.delete(element); return null; }
      if (current === record.snapshot) return record;
      if (record.owned) {
        const previous = record.snapshot;
        let prefix = 0, suffix = 0;
        while (prefix < previous.length && prefix < current.length && previous[prefix] === current[prefix]) prefix++;
        while (suffix < previous.length - prefix && suffix < current.length - prefix && previous[previous.length - 1 - suffix] === current[current.length - 1 - suffix]) suffix++;
        const oldEnd = previous.length - suffix, delta = current.length - previous.length;
        if (oldEnd <= record.start) { record.start += delta; record.end += delta; }
        else if (prefix < record.end) { record.owned = false; record.suppressed = true; }
        if (record.owned && current.slice(record.start, record.end) !== record.text) { record.owned = false; record.suppressed = true; }
      }
      record.snapshot = current;
      return record;
    }

    function warn(element) {
      records.set(element, { snapshot: value(element), owned: false, suppressed: true, failed: true });
      config.onFailure?.('The reply-language request could not be added. You can type your question normally and add “Please reply in Dhivehi” or “Please reply in English” yourself.');
    }

    function prepare(element, explicit = false) {
      if (destroyed || editing || !config.isEnabled() || !usable(element) || composing.has(element)) return false;
      const request = TEXT[mode()];
      const record = inspect(element);
      if (record?.owned && record.text === request) return true;
      if (!explicit && record?.suppressed) return false;
      // Automatic events never rewrite an existing request just because another
      // preference callback changed. An explicit mode switch calls sync().
      if (!explicit && record?.owned) return true;
      const before = value(element), empty = !before.trim(), saved = selectionOf(element);
      const replacing = !!record?.owned;
      const start = replacing ? record.start : empty ? 0 : before.length;
      const end = replacing ? record.end : empty ? before.length : before.length;
      // Rich editors can split newlines into empty paragraphs or discard them.
      const gap=field(element)?'\n\n':'\u00a0';
      const insertion = replacing ? request : empty ? request + gap : gap + request;
      let accepted = false;
      editing = true;
      try {
        element.focus();
        select(element, start, end, 'forward', !replacing && !empty);
        accepted = globalThis.ThaanaKeyboard?.insertAtSelection?.(element, insertion) === true;
        const after = value(element);
        const expected = before.slice(0, start) + request + before.slice(end);
        const valid = replacing ? after === expected : empty ? after.startsWith(request) && !after.slice(request.length).trim() : after.startsWith(before) && after.endsWith(request);
        if (!accepted || !valid) {
          restoreSelection(element, saved, offset => offset, true);
          warn(element);
          return false;
        }
        const ownedStart = replacing ? start : empty ? 0 : after.length - request.length;
        records.set(element, { snapshot: after, owned: true, suppressed: false, start: ownedStart, end: ownedStart + request.length, text: request });
        if(empty && !field(element)) select(element,after.length);
        if (!empty) {
          const delta = request.length - (end - start);
          const transform = offset => !replacing || offset <= start ? offset : offset >= end ? offset + delta : start + request.length;
          restoreSelection(element, saved, transform, !replacing);
        }
        return true;
      } catch (_) {
        restoreSelection(element, saved, offset => offset, true);
        warn(element);
        return false;
      } finally { editing = false; }
    }

    function target(event) { return config.resolveTarget(event); }
    function focus(event) {
      const element=target(event);
      if(!editing && usable(element) && (field(element)||value(element).trim()))prepare(element);
    }
    function keydown(event) {
      if (editing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229 || event.getModifierState?.('AltGraph')) return;
      if (typeof event.key !== 'string' || [...event.key].length !== 1) return;
      prepare(target(event));
    }
    function input(event) { const element = target(event); if (!editing && usable(element)) inspect(element); }
    function paste(event) {
      const element = target(event);
      if (!editing && usable(element) && !value(element).trim()) prepare(element);
    }
    function compositionStart(event) { const element = target(event); if (element) composing.add(element); }
    function compositionEnd(event) { const element = target(event); if (element) composing.delete(element); }
    const listeners = [['focusin', focus], ['keydown', keydown], ['input', input], ['paste', paste], ['compositionstart', compositionStart], ['compositionend', compositionEnd]];
    for (const [name, listener] of listeners) (name==='keydown'?view:document).addEventListener(name, listener, true);
    return Object.freeze({
      isRequestOnly(el) {
        const r = inspect(el);
        return r?.owned && value(el).trim() === r.text;
      },
      keepAsWritten(el) {
        records.set(el,{snapshot:value(el),owned:false,suppressed:true});
      },
      clear() {
        const el = config.getComposer();
        if (!usable(el)) return;
        const record = inspect(el);
        if (!record?.owned) return;
        const before = value(el);
        let {start,end} = record;
        const gap = field(el) ? '\n\n' : '\u00a0';
        if (!start && before.startsWith(gap,end)) end += gap.length;
        else if (end === before.length && before.slice(0,start).endsWith(gap)) start -= gap.length;
        editing = true;
        try {
          if (field(el)) {
            el.setRangeText('',start,end,'preserve');
            el.dispatchEvent(new view.Event('input',{bubbles:true}));
          } else {
            el.focus();
            select(el,start,end);
            if (!document.execCommand('delete',false)) return warn(el);
          }
          records.delete(el);
        } catch { warn(el); }
        finally { editing = false; }
      },
      sync(allowEmpty=true) {
        const element=config.getComposer();
        if(!allowEmpty && (!usable(element)||!value(element).trim()))return false;
        return prepare(element,true);
      },
      destroy() { destroyed = true; for (const [name, listener] of listeners) (name==='keydown'?view:document).removeEventListener(name, listener, true); }
    });
  }

  globalThis.ThaanaReplies = Object.freeze({ TEXT, attach });
})();
