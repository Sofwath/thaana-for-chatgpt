/* Thaana for ChatGPT — local, reversible presentation and explicit draft helpers. */
(() => {
  "use strict";

  if (globalThis.__thaanaContentLoaded || !globalThis.ThaanaData || !globalThis.ThaanaSettings) return;
  globalThis.__thaanaContentLoaded = true;

  const Data = globalThis.ThaanaData;
  const Settings = globalThis.ThaanaSettings;
  const THAANA = /[\u0780-\u07B1]/u;
  const MESSAGE = '[data-message-author-role], [data-testid^="conversation-turn"] .markdown, [data-testid^="conversation-turn"] .prose';
  const PROTECTED = 'script,style,noscript,template,pre,code,kbd,samp,svg,canvas,math,.katex,.MathJax,[data-thaana-root],.markdown,.prose,[data-message-author-role],[data-testid*="attachment"],[data-testid*="file-name"],[data-filename],[data-attachment-id]';
  const EDITABLE = 'textarea,input,select,[contenteditable]:not([contenteditable="false"])';
  const UI_ZONE = '[role="option"],[role="tab"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="listbox"],[role="switch"],[data-testid="composer"],form[data-type="unified-composer"],button,[role="button"],[role="menu"],[role="menuitem"],[role="tooltip"],nav,aside,dialog,[role="dialog"],label,header,[data-testid="sidebar"],#sidebar,#stage-slideover-sidebar';
  const ATTRIBUTES = ["aria-label", "title", "placeholder", "data-placeholder"];
  const BLOCKS = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,summary';
  const COMPOSERS = 'form[data-type="unified-composer"] [contenteditable="true"],form[data-type="unified-composer"] [contenteditable="plaintext-only"],[data-testid="composer"] [contenteditable="plaintext-only"],main form .ProseMirror[contenteditable="true"],#prompt-textarea,[data-testid="prompt-textarea"],[data-testid="composer"] [contenteditable="true"],[data-testid="composer"] textarea,form[data-type="unified-composer"] textarea,form textarea[placeholder="Message ChatGPT"],form textarea[placeholder="Ask anything"],form textarea[placeholder="ބޭނުން ސުވާލެއް އަހާ"],form textarea[placeholder="ChatGPT އަށް މެސެޖެއް ލިޔޭ"]';
  const textChanges = new Map();
  const attrChanges = new Map();
  const managedAttrs = new Map();
  const hintChanges = new Map();
  const uiQueue = new Set();
  const messageQueue = new Set();
  let options;
  let dictionary = new Map();
  let timer = null;
  let rootHost = null;
  let panel = null;
  let panelStatus = null;
  let fallbackBox = null;
  let panelIsOpen = false;
  let observer, replies;

  const labelKey = (s) => String(s).replace(/\s+/gu, " ").trim();
  const elementOf = (node) => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  const ownUi = (el) => !!el?.closest?.("[data-thaana-root]");

  function isHistoryOrFile(el) {
    const anchor = el.closest("a[href]");
    if (anchor) {
      try {
        const path = new URL(anchor.getAttribute("href"), location.href).pathname;
        if (/^\/(?:c|g|p|project|canvas|file)\//u.test(path) || /^\/library\/.+/u.test(path)) return true;
      } catch (_) { /* A malformed host URL is not a translation target. */ return true; }
    }
    return !!el.closest('[data-testid*="conversation-item"],[data-testid*="history-item"],[data-testid*="project-name"],[data-testid*="file-card"],[data-testid*="conversation-title"],[data-testid*="chat-title"],[data-testid*="chat-header-title"],[data-testid*="thread-title"],[data-testid*="project-title"],[data-conversation-title],[data-chat-title],[data-thread-title]');
  }

  function isProtected(el, forAttribute = false) {
    return !el || !!el.closest(PROTECTED) || isHistoryOrFile(el) || (!forAttribute && !!el.closest(EDITABLE));
  }

  function isUi(el) {
    if (!el) return false;
    if (el.closest(UI_ZONE)) return true;
    if (el.matches('span,div,label') && !el.childElementCount &&
        /^(Ask ChatGPT|Ask anything|ސުވާލެއް އަހާ|ބޭނުން ސުވާލެއް އަހާ)(…|[.]{3})?$/.test(el.textContent.trim()) &&
        el.closest('form')?.querySelector(COMPOSERS)) return true;
    if (el.closest('main,[role="main"]') && !el.closest('article, [data-testid^="conversation-turn"],a[href*="/c/"]') && /^what['’]s on the agenda today[?]$/i.test(labelKey(el.textContent))) return true;
    return !!el.closest("h1,h2,[data-testid='empty-state'],[data-testid='welcome-screen']") && !el.closest('[data-testid^="conversation-turn"],article');
  }

  function canTranslateAttribute(el, name) {
    if (isProtected(el, true)) return false;
    const composer = el.matches(COMPOSERS) || !!el.closest('#prompt-textarea,[data-testid="prompt-textarea"],[data-testid="composer"]');
    const editable = el.closest(EDITABLE);
    // Only placeholder metadata belongs to the UI inside an editable body.
    // A pasted rich-text child and its title/aria-label are user content.
    if (editable && editable !== el && !(composer && ["placeholder", "data-placeholder"].includes(name))) return false;
    if (editable === el && el.matches('[contenteditable]:not([contenteditable="false"])') && !composer) return false;
    return isUi(el) || composer;
  }

  function managed(el, name, value) {
    let records = managedAttrs.get(el);
    if (!records) { records = new Map(); managedAttrs.set(el, records); }
    const existing = records.get(name);
    if (!existing || el.getAttribute(name) !== existing.written) {
      records.set(name, { original: el.getAttribute(name), written: String(value) });
    } else existing.written = String(value);
    if (el.getAttribute(name) !== String(value)) el.setAttribute(name, String(value));
  }

  function restoreManaged(el, names) {
    const records = managedAttrs.get(el);
    if (!records) return;
    for (const [name, record] of records) {
      if (names && !names.includes(name)) continue;
      if (el.getAttribute(name) === record.written) {
        if (record.original === null) el.removeAttribute(name);
        else el.setAttribute(name, record.original);
      }
      records.delete(name);
    }
    if (!records.size) managedAttrs.delete(el);
  }

  function hint(el, english) {
    if (!options.showEnglishHints || !el) return;
    const existing = hintChanges.get(el);
    if (existing && el.getAttribute("title") === existing.written) {
      existing.written = english;
      if (el.getAttribute("title") !== english) el.setAttribute("title", english);
      return;
    }
    if (existing) hintChanges.delete(el);
    if (el.hasAttribute("title")) return;
    hintChanges.set(el, { original: null, written: english });
    el.setAttribute("title", english);
  }

  function releaseLabel(el) {
    if (!el || Array.from(textChanges.keys()).some((node) => node.parentElement === el)) return;
    restoreManaged(el, ["data-thaana-ui", "lang"]);
    const hintRecord = hintChanges.get(el);
    if (hintRecord) {
      if (el.getAttribute("title") === hintRecord.written) el.removeAttribute("title");
      hintChanges.delete(el);
    }
  }

  function lookup(key) {
    const exact = dictionary.get(key) || dictionary.get(key.replaceAll('’', "'").replace(/…$/, '...'));
    if (exact) return exact;
    const count = key.match(/^(\d+) (files? attached|sources?|results?|images?)$/i);
    if (count) {
      const unit = count[2].toLowerCase().split(' ')[0].replace(/s$/, '');
      return {file:'އެޓޭޗްކުރެވިފައިވާ ފައިލް',source:'މަސްދަރު',result:'ނަތީޖާ',image:'ފޮޓޯ'}[unit] + ' ' + count[1];
    }
    const time = key.match(/^Thought for (\d+) (seconds?|minutes?)$/);
    if (time) return (time[2].startsWith('s')?'ސިކުންތު':'މިނެޓު') + ' ' + time[1] + ' ވަންދެން ވިސްނި';
  }

  function translateText(node) {
    const el = node.parentElement;
    const previous = textChanges.get(node);
    if (isProtected(el) || !isUi(el)) {
      if (previous && node.data === previous.written) node.data = previous.original;
      textChanges.delete(node);
      if (previous) releaseLabel(el);
      return;
    }
    if (previous && node.data === previous.written) return;
    if (previous) textChanges.delete(node);
    const source = node.data;
    const key = labelKey(source);
    const translated = lookup(key);
    if (!translated || translated === key) { if (previous) releaseLabel(el); return; }
    const leading = source.match(/^\s*/u)?.[0] || "";
    const trailing = source.match(/\s*$/u)?.[0] || "";
    const written = leading + translated + trailing;
    textChanges.set(node, { original: source, written, parent: el });
    node.data = written;
    managed(el, "data-thaana-ui", "true");
    managed(el, "lang", "dv");
    hint(el, key);
  }

  function translateAttrs(el) {
    for (const name of ATTRIBUTES) {
      if (!canTranslateAttribute(el, name)) continue;
      if (!el.hasAttribute(name)) continue;
      if (name === "title" && hintChanges.get(el)?.written === el.getAttribute(name)) continue;
      const records = attrChanges.get(el);
      const previous = records?.get(name);
      const current = el.getAttribute(name);
      if (previous && current === previous.written) continue;
      if (previous) records.delete(name);
      const translated = lookup(labelKey(current));
      if (!translated || translated === current) continue;
      const written = name === "title" && options.showEnglishHints ? `${translated} · ${current}` : translated;
      let changes = attrChanges.get(el);
      if (!changes) { changes = new Map(); attrChanges.set(el, changes); }
      changes.set(name, { original: current, written });
      el.setAttribute(name, written);
      if (name === "placeholder" || name === "data-placeholder") managed(el, "data-thaana-placeholder", "true");
    }
  }

  function translateSubtree(node) {
    if (!node || !node.isConnected || !options.enabled || !options.translateUI) return;
    if (node.nodeType === Node.TEXT_NODE) { translateText(node); return; }
    const base = elementOf(node);
    if (!base || ownUi(base)) return;
    translateAttrs(base);
    const walker = document.createTreeWalker(base, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(candidate) {
        if (candidate.nodeType === Node.ELEMENT_NODE) {
          if (isProtected(candidate, true)) return NodeFilter.FILTER_REJECT;
          translateAttrs(candidate);
          if (candidate.matches(EDITABLE)) {
            if (candidate.matches(COMPOSERS)) candidate.querySelectorAll('[data-placeholder]').forEach(translateAttrs);
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) translateText(walker.currentNode);
  }

  function proseHasThaana(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest('pre,code,kbd,samp,math,.katex,.MathJax,script,style,[data-thaana-root]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) if (THAANA.test(walker.currentNode.data)) return true;
    return false;
  }

  function styleMessage(message) {
    if (!message?.isConnected || ownUi(message)) return;
    // A host may reuse a node that was previously a navigation label. Restore
    // our label-only changes when that node is moved into conversation content.
    for (const [node, record] of textChanges) {
      if (message.contains(node)) {
        if (node.data === record.written) node.data = record.original;
        textChanges.delete(node);
        releaseLabel(node.parentElement);
      }
    }
    for (const [el, records] of attrChanges) {
      if (!message.contains(el)) continue;
      for (const [name, record] of records) if (el.getAttribute(name) === record.written) el.setAttribute(name, record.original);
      attrChanges.delete(el);
      restoreManaged(el, ["data-thaana-placeholder"]);
    }
    const shouldStyle = options.enabled && options.styleMessages && proseHasThaana(message);
    if (!shouldStyle) {
      restoreManaged(message, ["data-thaana-message", "data-thaana-prose", "dir", "lang"]);
      message.querySelectorAll('[data-thaana-prose],[data-thaana-ltr]').forEach((el) => restoreManaged(el));
      return;
    }
    managed(message, "data-thaana-message", "true");
    const blocks = Array.from(message.querySelectorAll(BLOCKS));
    // Plain messages sometimes use only a div. Styling that div is a fallback.
    if (!blocks.length) blocks.push(message);
    for (const block of blocks) {
      if (block.closest('pre,code,math,.katex,.MathJax') || !proseHasThaana(block)) {
        restoreManaged(block, ["data-thaana-prose", "dir", "lang"]);
        continue;
      }
      managed(block, "data-thaana-prose", "true");
      managed(block, "dir", "auto");
      managed(block, "lang", "dv");
    }
    message.querySelectorAll("a").forEach((link) => {
      if (!THAANA.test(link.textContent) && /^\s*(?:https?:\/\/|www\.)/iu.test(link.textContent)) managed(link, "data-thaana-ltr", "true");
      else restoreManaged(link, ["data-thaana-ltr"]);
    });
  }

  function collectMessages(base) {
    const el = elementOf(base);
    if (!el || ownUi(el)) return;
    const containing = el.closest(MESSAGE);
    if (containing) messageQueue.add(containing);
    if (el.matches(MESSAGE)) messageQueue.add(el);
    el.querySelectorAll(MESSAGE).forEach((message) => messageQueue.add(message));
  }

  function queue(node) {
    const el = elementOf(node);
    if (!el || ownUi(el)) return;
    const containing = el.closest(MESSAGE);
    if (containing) messageQueue.add(containing);
    else { uiQueue.add(node); collectMessages(el); }
    if (!timer) timer = setTimeout(flush, 120);
  }

  function reconcileTrackedChanges() {
    for (const [node, record] of textChanges) {
      const parent = node.parentElement;
      if (!node.isConnected || isProtected(parent) || !isUi(parent) || record.parent !== parent) {
        if (node.data === record.written) node.data = record.original;
        textChanges.delete(node);
        releaseLabel(record.parent);
        if (parent !== record.parent) releaseLabel(parent);
      }
    }
    for (const [el, records] of attrChanges) {
      for (const [name, record] of records) {
        if (!el.isConnected || !canTranslateAttribute(el, name)) {
          if (el.getAttribute(name) === record.written) el.setAttribute(name, record.original);
          records.delete(name);
        }
      }
      if (!records.size) {
        attrChanges.delete(el);
        restoreManaged(el, ["data-thaana-placeholder"]);
      }
    }
    // Restore before forgetting detached nodes: hosts sometimes retain and later
    // reuse them. Forgetting a translated node would lose its English original.
    for (const [el, record] of hintChanges) {
      if (!el.isConnected) {
        if (el.getAttribute("title") === record.written) el.removeAttribute("title");
        hintChanges.delete(el);
      }
    }
    for (const el of Array.from(managedAttrs.keys())) if (!el.isConnected) restoreManaged(el);
  }

  let inline;
  const demoFlag='data-thaana-demo';
  const isDemo=()=>document.documentElement.hasAttribute(demoFlag);
  const addInstruction=()=>options.enabled && options.addReplyInstruction && !isDemo();
  function updateDemoButton(){
    const control=panel?.querySelector('.demo-switch');
    if(!control)return;
    const on=document.documentElement.hasAttribute(demoFlag);
    control.setAttribute('aria-pressed',String(on));
    control.textContent='Demo '+(on?'ON':'OFF');
    control.title='Mask common personal details in this tab. Check the frame before filming.';
  }
  function setDemo(enabled){
    document.documentElement.toggleAttribute(demoFlag,enabled);
    if(enabled)replies?.clear();
    inline?.reset();
    refreshMixedPreview();
    updateDemoButton();
  }
  function composerState(){
    const box=getComposer();
    if(!box)return;
    const hasText=!!(box.value??box.textContent??'').trim();
    managed(box,'data-thaana-filled',String(hasText));
    const form=box.closest('form,[data-testid="composer"]');
    if(!form)return;
    managed(form,'data-thaana-filled',String(hasText));
    for(const label of form.querySelectorAll('span,div,label')){
      if(label.childElementCount||box.contains(label)||label.closest('button,[role=button],a,[contenteditable]'))continue;
      if(/^(Ask ChatGPT|Ask anything|ސުވާލެއް އަހާ|ބޭނުން ސުވާލެއް އަހާ)(…|[.]{3})?$/.test(label.textContent.trim()))managed(label,'data-thaana-hint','true');
      else restoreManaged(label,['data-thaana-hint']);
    }
  }
  function flush() {
    timer = null;
    if (!options?.enabled) { uiQueue.clear(); messageQueue.clear(); return; }
    reconcileTrackedChanges();
    composerState();
    const roots = Array.from(uiQueue).filter((item) => item.isConnected);
    uiQueue.clear();
    // If a parent is already being scanned, do not scan its children again.
    for (const node of roots) {
      if (!roots.some((other) => other !== node && other.nodeType === Node.ELEMENT_NODE && other.contains(node))) translateSubtree(node);
    }
    for (const message of messageQueue) styleMessage(message);
    messageQueue.clear();
  }

  function restoreAll() {
    for (const [node, record] of textChanges) if (node.data === record.written) node.data = record.original;
    textChanges.clear();
    for (const [el, records] of attrChanges) {
      for (const [name, record] of records) if (el.getAttribute(name) === record.written) el.setAttribute(name, record.original);
    }
    attrChanges.clear();
    for (const [el, record] of hintChanges) {
      if (el.getAttribute("title") === record.written) {
        if (record.original === null) el.removeAttribute("title");
        else el.setAttribute("title", record.original);
      }
    }
    hintChanges.clear();
    for (const el of Array.from(managedAttrs.keys())) restoreManaged(el);
    document.documentElement.style.removeProperty("--thaana-font-scale");
  }

  function getComposer() {
    return Array.from(document.querySelectorAll(COMPOSERS)).find((el) => {
      const editable = el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement || el.isContentEditable;
      const rect = el.getBoundingClientRect();
      return editable && !el.disabled && el.getAttribute("aria-disabled") !== "true" && !ownUi(el) && rect.width > 0 && rect.height > 0;
    });
  }

  const draftText = (el) => el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.innerText;
  const comparable = (text) => String(text).replace(/\s+/gu, " ").trim();

  let userWords={};
  function setPersonal(words) {
    userWords=words || {};
    refreshMixedPreview();
  }
  // Demo mode is per tab. Never mutate or clear the saved vocabulary.
  const latinMode=()=>options?.typingMode==='latin';
  let learned={};
  chrome.storage.local.get('latinChoices').then(data=>{learned=data.latinChoices||{};}).catch(()=>{});
  const activeWords=()=>isDemo()?{}:userWords;
  function refreshMixedPreview() {
    rootHost?.shadowRoot.querySelector('.scratch')?.dispatchEvent(new Event('input'));
  }
  chrome.storage.local.get('thaanaPersonalWords').then(data=>setPersonal(data.thaanaPersonalWords)).catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area==='local' && changes.thaanaPersonalWords) setPersonal(changes.thaanaPersonalWords.newValue);
  });
  let studioDraft = false;
  async function insertDraft(text) {
    if (typeof text !== "string" || !text.trim() || text.length > 16000) return { ok: false, error: "Choose a message between 1 and 16,000 characters." };
    const composer = getComposer();
    if (!composer) return { ok: false, error: "Open a ChatGPT conversation, then paste this text into its message box." };
    composer.focus();
    if(addInstruction()) replies?.sync();
    const before = draftText(composer);
    // A single rich-editor paragraph break already separates blocks.
    const separator = composer.isContentEditable ? "\n" : "\n\n";
    const addition = (before.trim() && !before.endsWith('\u00a0') && !before.endsWith(separator) ? separator : "") + text;
    composer.focus();
    let edited = false;
    try {
      if (composer instanceof HTMLTextAreaElement || composer instanceof HTMLInputElement) {
        composer.setSelectionRange(composer.value.length, composer.value.length);
        edited = document.execCommand?.("insertText", false, addition);
        if (!edited && composer.value === before) {
          const prototype = composer instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          Object.getOwnPropertyDescriptor(prototype, "value").set.call(composer, before + addition);
          composer.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: addition }));
          edited = true;
        }
      } else {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(composer);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
        edited = document.execCommand?.("insertText", false, addition);
      }
    } catch (_) { return { ok: false, error: "The message box could not accept text. Copy this draft and paste it yourself." }; }
    // A timer also completes for background tabs, where animation frames pause.
    await new Promise((resolve) => setTimeout(resolve, 45));
    const after = comparable(draftText(composer));
    if ((!edited && after === comparable(before)) || !after.endsWith(comparable(text)) || (before.trim() && !after.startsWith(comparable(before)))) {
      return { ok: false, error: "Check the message box. If the text did not appear, copy it from here and paste it." };
    }
    try { composer.scrollIntoView({ block: "nearest", behavior: "instant" }); } catch (_) { /* Draft insertion still succeeded. */ }
    return { ok: true };
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function button(label, className, action) {
    const el = make("button", className, label);
    el.type = "button";
    if (action) el.addEventListener("click", action);
    return el;
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (_) {
      const field = make("textarea");
      field.value = text;
      field.style.cssText = "position:fixed;left:-10000px;top:0";
      (rootHost?.shadowRoot || document.body).append(field);
      try {
        field.focus(); field.select();
        return document.execCommand("copy");
      } catch (_) { return false; }
      finally { field.remove(); }
    }
  }

  function status(text, failed = false) {
    if (!panelStatus) return;
    const local = {"Added to your draft. Review it, then send.":"ސުވާލަށް އިތުރުކޮށްފި. ފޮނުވުމުގެ ކުރިން ބަލާ.","Draft copied.":"ކޮޕީކޮށްފި."};
    panelStatus.textContent = options.enabled && local[text] ? local[text] : text;
    panelStatus.classList.toggle("error", failed);
  }

  async function insertFromPanel(text) {
    const result = await insertDraft(text);
    if (fallbackBox) fallbackBox.hidden = result.ok;
    if (result.ok) status("Added to your draft. Review it, then send.");
    else {
      status(result.error, true);
      fallbackBox.querySelector("textarea").value = text;
    }
  }

  function panelToggle(force) {
    if (!rootHost) createPanel();
    if (!panel) return false;
    panelIsOpen = typeof force === "boolean" ? force : !panelIsOpen;
    panel.hidden = !panelIsOpen;
    const launcher = rootHost.shadowRoot.querySelector(".launcher");
    launcher.setAttribute("aria-expanded", String(panelIsOpen));
    if (panelIsOpen) panel.querySelector(".close").focus();
    else launcher.focus();
    return true;
  }

  function createPanel() {
    if (rootHost) return;
    rootHost = make("div");
    rootHost.setAttribute("data-thaana-root", "true");
    rootHost.id = "thaana-tools-root";
    const shadow = rootHost.attachShadow({ mode: "open" });
    const style = make("style");
    style.textContent = `
      :host{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;line-height:1.5;color:#173b39;color-scheme:light}
      *{box-sizing:border-box} [hidden]{display:none!important} button,a,input,textarea{font:inherit} button{cursor:pointer} button:focus-visible,a:focus-visible,textarea:focus-visible{outline:3px solid #d69232;outline-offset:3px} button{border:0} .launcher{display:flex;align-items:center;gap:9px;margin-left:auto;border:1px solid #b8d3c9;border-radius:999px;background:#edf7ef;color:#164d47;padding:9px 15px;box-shadow:0 4px 18px #173b3920;font-weight:700}.launcher .dv{font:22px/1.4 "Thaana Local","MV Boli",sans-serif}.dot{width:7px;height:7px;background:#2e806b;border-radius:50%}.panel{width:374px;max-width:calc(100vw - 24px);margin-bottom:12px;border-radius:22px;border:1px solid #d7e0d8;background:#fbfbf5;box-shadow:0 16px 60px #123b3930;overflow:hidden}.head{display:flex;justify-content:space-between;gap:12px;padding:20px 20px 15px}.brand{font-size:22px;letter-spacing:-.8px;font-weight:760}.eyebrow{color:#68807a;font-size:11px;text-transform:uppercase;letter-spacing:1.3px;margin-bottom:2px}.sub{font-size:12px;color:#60756c;margin-top:3px}.close{align-self:flex-start;width:30px;height:30px;border-radius:50%;background:#e9eee5;color:#33534c;font-size:23px;line-height:1}.tabs{display:flex;gap:4px;padding:0 16px 12px;border-bottom:1px solid #e0e7dc}.tab{flex:1;background:transparent;border-radius:10px;padding:7px 8px;color:#61766e;font-size:12px}.tab[aria-selected=true]{background:#17594f;color:#fff}.tab span{display:block}.tab .dv{font:17px/1.7 "Thaana Local","MV Boli",sans-serif}.body{padding:16px 18px;max-height:52vh;overflow:auto;overscroll-behavior:contain}.intro{font-size:12px;color:#65776f;margin:0 0 12px}.prompt{width:100%;text-align:left;background:white;border:1px solid #dfe6db;border-radius:12px;padding:11px 13px;margin-bottom:8px;color:#234c42;display:block}.prompt:hover{background:#f0f5ed;border-color:#a8c3b1}.prompt-dv{display:block;direction:rtl;text-align:right;font:18px/1.8 "Thaana Local","MV Boli",sans-serif}.prompt-en{font-size:11px;color:#65776d}.badge{display:inline-block;color:#61776b;font-size:10px;text-transform:uppercase;letter-spacing:1px;margin:10px 0 6px}.scratch,.fallback-text,.instructions{width:100%;resize:vertical;min-height:112px;border:1px solid #c9d9c9;border-radius:12px;background:#fff;color:#183e37;padding:12px;font:17px/1.85 "Thaana Local",system-ui,sans-serif}.instructions{font:12px/1.65 system-ui,sans-serif;min-height:172px}.primary{background:#17594f;color:white;border-radius:10px;padding:11px 14px;font-weight:650;font-size:12px}.secondary{background:#e9efe4;color:#345c4b;border-radius:10px;padding:10px 12px;font-size:12px}.row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.step{border-top:1px solid #dfe6db;margin-top:18px;padding-top:14px}.step h3{margin:0 0 7px;font-size:13px}.step p{font-size:12px;color:#64756b;margin:0 0 12px}.notice{margin:0 18px 12px;min-height:1px;color:#25684e;font-size:12px}.notice.error{color:#985a2f}.footer{background:#eff3e9;border-top:1px solid #e0e6d8;padding:10px 18px;color:#64786d;font-size:10px}.fallback{padding:0 18px 15px}.fallback-text{font-size:13px;min-height:100px}.shortcut{font-size:11px;color:#69816f;margin:9px 0 0}.dv-label{font-family:"Thaana Local","MV Boli",sans-serif;font-size:18px} @media(max-height:600px){.body{max-height:36vh}}
    `;
    shadow.append(style);
    panel = make("section", "panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Dhivehi writing tools");
    panel.id = "thaana-panel";
    const header = make("div", "head");
    const identity = make("div");
    identity.append(make("div", "eyebrow", "YOUR WORDS, IN DHIVEHI"), make("div", "brand", "thaana."), make("div", "sub", "A little help for your next message."));
    const close = button("×", "close", () => panelToggle(false));
    close.setAttribute("aria-label", "Close Dhivehi tools");
    const demo=button('Demo OFF','demo-switch',()=>setDemo(!document.documentElement.hasAttribute(demoFlag)));
    demo.setAttribute('aria-label','Demo mode');
    header.append(identity,demo,close);
    const tools=make('div','record-controls');
    const version=make('small','version','v'+Data.VERSION);
    const studio=button('Writing studio','open-studio',async ()=>{
      try {
        const result=await chrome.runtime.sendMessage({type:'THAANA_OPEN_STUDIO'});
        if(result?.ok)panelToggle(false);
        else status('Open Writing studio from the extension popup.',true);
      } catch {status('Open Writing studio from the extension popup.',true);}
    });
    studio.setAttribute('aria-label','Writing studio');
    tools.append(version,studio);
    style.textContent+='.record-controls{display:flex;align-items:center;justify-content:space-between;padding:0 16px 6px;direction:ltr}.version{font:12px system-ui;color:#50645c}.open-studio{padding:3px 9px;background:#e2f2e8;color:#144338;border-radius:9px;font-size:14px}';
    style.textContent+='.demo-switch{margin-inline-start:auto;white-space:nowrap;font:600 11px system-ui;border:1px solid #c4d6cc;border-radius:18px;color:#215443;background:#fff;padding:6px 9px}.demo-switch[aria-pressed=true]{color:white;background:#17594f}';
    panel.append(header,tools);
    updateDemoButton();
    const tabBar = make("div", "tabs");
    tabBar.setAttribute("role", "tablist");
    tabBar.setAttribute("aria-label", "Dhivehi tools");
    panel.append(tabBar);
    const pages = [];
    const tabs = [];
    const labels = [["Prompts", "ސުވާލު"], ["Write", "ލިޔުން"], ["Replies", "ޖަވާބު"]];
    function selectTab(index) {
      tabs.forEach((tab, i) => { tab.setAttribute("aria-selected", String(i === index)); tab.tabIndex = i === index ? 0 : -1; pages[i].hidden = i !== index; });
      status("");
      fallbackBox.hidden = true;
    }
    labels.forEach(([english, dhivehi], index) => {
      const tab = button(undefined, "tab", () => selectTab(index));
      tab.id = `thaana-tab-${index}`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", `thaana-page-${index}`);
      const dv = make("span", "dv", dhivehi); dv.lang = "dv"; dv.dir = "rtl";
      tab.append(dv, make("span", "", english));
      tab.addEventListener("keydown", (event) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const next = event.key === "Home" ? 0 : event.key === "End" ? labels.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + labels.length) % labels.length;
          selectTab(next); tabs[next].focus();
        }
      });
      tabs.push(tab); tabBar.append(tab);
      const page = make("div", "body"); page.id = `thaana-page-${index}`;
      page.setAttribute("role", "tabpanel"); page.setAttribute("aria-labelledby", tab.id);
      pages.push(page); panel.append(page);
    });
    pages[0].append(make("p", "intro", "Choose a starting point. It will be added to your draft for you to edit."));
    for (const prompt of Data.PROMPTS || []) {
      const card = button(undefined, "prompt", () => insertFromPanel(prompt.prompt));
      const title = make("span", "prompt-dv", prompt.titleDv); title.lang = "dv";
      card.append(title, make("span", "prompt-en", prompt.titleEn));
      pages[0].append(card);
    }
    pages[1].append(make("p", "intro", "Write in Thaana or romanized Dhivehi. Your text stays here until you choose to add it."));
    const scratch = make("textarea", "scratch"); scratch.dir = "auto"; scratch.lang = "dv";
    scratch.setAttribute("aria-label", "Write a Dhivehi draft");
    scratch.placeholder = "މިތަނުގައި ލިޔުއްވާ…";
    pages[1].append(scratch);
    const mixedButton=button('Mixed typing · ABC + ތާނަ','mixed-toggle secondary',()=>{
      const enabled=mixedButton.getAttribute('aria-pressed')!=='true';
      mixedButton.setAttribute('aria-pressed',String(enabled));
      panel.classList.toggle('mixed-active',enabled);
      updateMixed();
      scratch.focus();
    });
    const preview=make('div','mixed-preview');
    preview.dir='auto';
    preview.setAttribute('aria-live','polite');
    const mixedOn=()=>mixedButton.getAttribute('aria-pressed')==='true';
    function scratchText() {
      return mixedOn()?StudioLanguage.transliterate(scratch.value,'mixed',activeWords()):scratch.value;
    }
    function updateMixed(){
      preview.hidden=!mixedOn();
      preview.textContent=mixedOn()?(scratchText() || 'mi report khulaasaa koh dhey'):'';
    }
    mixedButton.setAttribute('aria-pressed','false');
    scratch.addEventListener('input',updateMixed);
    updateMixed();
    pages[1].insertBefore(mixedButton,scratch);
    const scratchRow = make("div", "row");
    scratchRow.append(button("Add to draft", "primary", () => insertFromPanel(scratchText())), button("Copy", "secondary", async () => status(await copyText(scratchText()) ? "Draft copied." : "Select the text and copy it.")));
    scratchRow.append(button("divehi → ދިވެހި","secondary",()=>{
      const start=scratch.selectionStart,end=scratch.selectionEnd;
      const selected=start!==end;
      const source=selected?scratch.value.slice(start,end):scratch.value;
      const result=source.replace(/[a-z]/gi,key=>ThaanaKeyboard.mapEvent({key,shiftKey:key!==key.toLowerCase()})||key);
      scratch.focus();
      scratch.setSelectionRange(selected?start:0,selected?end:scratch.value.length);
      if(result) ThaanaKeyboard.insertAtSelection(scratch,result);
    }));
    pages[1].append(scratchRow, preview, make("p", "shortcut", "Switch to Dhivehi to type divehi → ދިވެހި. Hold Shift for the lower symbol."));
    pages[2].append(make("p", "intro", "Ask ChatGPT to use Dhivehi. These buttons prepare a message; you decide when to send it."));
    const quick = make("div", "row");
    quick.append(button("Answer in Dhivehi", "primary", () => insertFromPanel("ފަސޭހަ ދިވެހިން ތާނައަކުރުން ޖަވާބުދީ.")));
    quick.append(button("Translate last reply", "secondary", () => insertFromPanel("Translate your previous answer into natural Dhivehi using Thaana. Preserve the meaning, formatting, code, URLs, citations, and technical identifiers. If any wording is ambiguous, explain the ambiguity.")));
    pages[2].append(quick);
    const setup = make("div", "step");
    setup.append(make("h3", "", "Optional account preference"), make("p", "", "Copy this into ChatGPT → Settings → Personalization → Custom instructions → ChatGPT. This is a language preference, not a translation guarantee."));
    const instructions = make("textarea", "instructions"); instructions.readOnly = true; instructions.value = Data.INSTRUCTIONS;
    instructions.setAttribute("aria-label", "Suggested ChatGPT custom instructions");
    setup.append(instructions);
    const setupRow = make("div", "row");
    setupRow.append(button("Copy instructions", "secondary", async () => status(await copyText(Data.INSTRUCTIONS) ? "Instructions copied. Paste them into ChatGPT’s Custom instructions." : "Select the instructions and copy them.")));
    setup.append(setupRow); pages[2].append(setup);
    panelStatus = make("div", "notice"); panelStatus.setAttribute("role", "status"); panelStatus.setAttribute("aria-live", "polite"); panel.append(panelStatus);
    fallbackBox = make("div", "fallback"); fallbackBox.hidden = true;
    const fallbackText = make("textarea", "fallback-text"); fallbackText.dir = "auto"; fallbackText.readOnly = true;
    fallbackText.setAttribute("aria-label", "Text to copy into ChatGPT");
    const fallbackRow = make("div", "row");
    fallbackRow.append(button("Copy this text", "secondary", async () => status(await copyText(fallbackText.value) ? "Copied. Paste it into ChatGPT’s message box." : "Select the text above and copy it.")));
    fallbackBox.append(fallbackText, fallbackRow); panel.append(fallbackBox);
    panel.append(make("div", "footer", "Local tools · Nothing is sent until you press Send"));
    const launcher = button(undefined, "launcher", () => panelToggle());
    launcher.setAttribute("aria-label", "Open Dhivehi tools"); launcher.setAttribute("aria-expanded", "false"); launcher.setAttribute("aria-controls", "thaana-panel");
    const launchDv = make("span", "dv", "ދިވެހި"); launchDv.lang = "dv"; launchDv.dir = "rtl";
    launcher.append(make("span", "dot"), launchDv);
    const bar = make("div","bar");
    const flip = key => Settings.update(latest => ({[key]: !latest[key]})).catch(()=>status("Could not save",true));
    const speaker=button("🔊", "voice-latest",event=>{
      if(!event.isTrusted)return;
      if(!globalThis.thaanaReadLatest?.()){
        panelToggle(true);
        status("Select the reply, then right-click → Read in Dhivehi.",true);
      }
    });
    speaker.title="Read latest reply in Dhivehi";
    speaker.setAttribute("aria-label",speaker.title);
    style.textContent+='.voice-latest{border-radius:50%;background:#185f52;color:white;min-width:40px;height:40px;font-size:18px;border:1px solid #9cdacb}';
    bar.append(speaker,launcher,button("", "language-toggle",()=>flip("enabled")));
    pages[1].prepend(button("", "keyboard-toggle secondary",()=>flip("keyboardEnabled")));
    for (const row of ThaanaKeyboard.ROWS) {
      const line=make("div","keys");
      for(const k of row) {
        const key=button(k,"key",event=>{
          scratch.focus();
          ThaanaKeyboard.insertAtSelection(scratch,event.shiftKey?ThaanaKeyboard.SHIFT[k]:ThaanaKeyboard.NORMAL[k]);
        });
        key.append(make("span","",ThaanaKeyboard.NORMAL[k]),make("small","",ThaanaKeyboard.SHIFT[k]));
        line.append(key);
      }
      pages[1].append(line);
    }
    shadow.append(panel,bar);
    style.textContent += `
      .bar,.keys{display:flex;justify-content:flex-end;gap:4px}.keys{direction:ltr;justify-content:center;margin-top:4px}
      .key{flex:0 1 29px;background:#edf3eb;color:#174940;border-radius:6px;padding:2px;font-size:11px}
      .key span,.key small{display:block;font:17px/1.8 "Thaana Local",sans-serif}.key small{color:#697970;font-size:14px}
      .language-toggle{border-radius:24px;background:#154b43;color:white;padding:9px 15px}
      .panel{max-height:calc(100dvh - 186px);display:flex;flex-direction:column;overflow:hidden}
      .panel>*{flex:none}.panel .body{flex:1 1 auto;min-height:0;max-height:none;overflow:auto;scrollbar-width:thin;scrollbar-color:#86a799 transparent}
      .body::-webkit-scrollbar{width:6px}.body::-webkit-scrollbar-track{background:transparent}.body::-webkit-scrollbar-thumb{background:#86a799;border-radius:8px}
      .panel .instructions{min-height:0;height:8em;resize:none}
      .panel .head{padding:12px 16px}.panel .sub{display:none}
      @media(max-height:570px){.panel .footer,.panel .eyebrow,.panel .tab .dv{display:none}.panel .tab span:last-child{display:block!important}.panel .head{padding:4px 12px}}
      .panel[lang=dv]{font:16px/1.8 "Thaana Local",system-ui,sans-serif}
      .panel[lang=dv] :is(.intro,.primary,.secondary,.shortcut,.footer,.notice,.step p,.sub,.eyebrow){font-size:15px;letter-spacing:normal}
      .mixed-preview{margin:8px 0;background:#edf7f3;border-inline-start:3px solid #16735f;border-radius:9px;padding:10px;white-space:pre-wrap;overflow-wrap:anywhere;font:17px/2 "Thaana Local",sans-serif}
      .mixed-toggle{margin:0 6px 8px}
      .mixed-toggle[aria-pressed="true"]{background:#145548;color:white}
      .mixed-active .keys,.mixed-active .keyboard-toggle,.mixed-active .scratch+.row button:last-child,.mixed-active .shortcut{display:none!important}
      .keyboard-toggle{margin-bottom:8px}.keyboard-toggle:disabled{opacity:.55}
    `;
    shadow.addEventListener("keydown", (event) => { if (event.key === "Escape" && panelIsOpen) { event.preventDefault(); panelToggle(false); } });
    document.documentElement.append(rootHost);
    selectTab(0);
    renderMode();
  }

  function renderMode(){
    if(!rootHost)return;
    const dv=options.enabled, shadow=rootHost.shadowRoot;
    const lang=shadow.querySelector(".language-toggle"), kb=shadow.querySelector(".keyboard-toggle");
    shadow.querySelector('.open-studio').textContent=dv?'ލިޔުމުގެ މަރުކަޒު':'Writing studio';
    lang.textContent=dv?"English":"ދިވެހި";
    lang.setAttribute("aria-pressed",String(dv));
    lang.setAttribute("aria-label",dv?"Switch to English":"Switch to Dhivehi");
    shadow.querySelector('.voice-latest').hidden=!dv;
    kb.disabled=!dv;
    kb.disabled=latinMode();
    kb.setAttribute("aria-pressed",String(!latinMode() && options.keyboardEnabled));
    kb.textContent=latinMode()?"Smart Latin":dv?(options.keyboardEnabled?"ތާނަ ކީބޯޑު ✓":"ތާނަ ކީބޯޑު އޮންކުރޭ"):"English keyboard";
    panel.querySelector('.fallback button').textContent=dv?'ކޮޕީކުރޭ':'Copy this text';
    panel.querySelector('.instructions').dir='rtl';
    panel.dir=dv?"rtl":"ltr";panel.lang=dv?"dv":"en";
    shadow.querySelector(".launcher .dv").textContent=dv?"ދިވެހި":"Tools";
    for(const [selector,words] of Object.entries({
      ".mixed-toggle":["މިކްސް · ABC + ތާނަ"],
      ".eyebrow":["ދިވެހިން ލިޔަމާ"],".brand":["ތާނަ"],".sub":["ސުވާލެއް ލިޔޭ ނުވަތަ ހޮވާ."],
      ".intro":["ސުވާލެއް ހޮވާ. ފޮނުވުމުގެ ކުރިން ބަދަލު ގެނެވިދާނެ.","މިތަނުގައި ލިޔޭ. divehi → ދިވެހި","ޖަވާބު ދޭނެ ބަސް ހޮވުމަށް ތިރީގައިވާ ބަޓަނަށް ފިތާ."],
      ".scratch + .row button":["ސުވާލަށް އިތުރުކުރޭ","ކޮޕީކުރޭ","divehi → ދިވެހި"],
      ".shortcut":["ދެވަނަ ފިލި ނުވަތަ އަކުރު ލިޔުމަށް Shift އަށް ފިތާ."],
      "#thaana-page-2 button":["ދިވެހިން ޖަވާބުދޭ","ފަހު ޖަވާބު ތަރުޖަމާކުރޭ","އިރުޝާދު ކޮޕީކުރޭ"],
      ".step h3":["އިތުރު އިރުޝާދު"],".step p":["މި އިރުޝާދު ބޭނުންވަނީ ހަމައެކަނި ދިވެހިން ޖަވާބު ބޭނުންނަމައެވެ."],
      ".footer":["ފޮނުވާ ބަޓަނަށް ފިތުމުން ސުވާލު ފޮނުވޭނެ."]
    })) panel.querySelectorAll(selector).forEach((el,i)=>{
      el.dataset.en??=el.textContent;el.textContent=dv?words[i]:el.dataset.en;
    });
    panel.querySelectorAll(".prompt-en,.tab span:last-child").forEach(el=>el.hidden=dv);
    panel.querySelectorAll(".keys").forEach(el=>el.hidden=!dv);
  }

  function removePanel() {
    rootHost?.remove();
    rootHost = panel = panelStatus = fallbackBox = null;
    panelIsOpen = false;
  }

  function applySettings(next) {
    observer?.disconnect();
    if (timer) clearTimeout(timer);
    timer = null; uiQueue.clear(); messageQueue.clear();
    restoreAll();
    const previous=options;
    options = Settings.normalize(next);
    if(options.showToolbar){createPanel();renderMode();}else removePanel();
    if(!addInstruction()) replies?.clear();
    else if(previous && options.addReplyInstruction && (previous.enabled!==options.enabled || !previous.addReplyInstruction)) replies?.sync(false);
    dictionary = new Map(Object.entries({ ...Data.UI, ...options.dictionaryOverrides }).map(([key, value]) => [labelKey(key), value]));
    if (options.enabled) {
      document.documentElement.style.setProperty("--thaana-font-scale", String(options.fontScale));

      translateSubtree(document.body);
      composerState();
      collectMessages(document.body);
      for (const message of messageQueue) styleMessage(message);
      messageQueue.clear();
    }
    observer?.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRIBUTES, "data-message-author-role", "contenteditable", "href", "data-testid", "data-filename", "data-attachment-id", "data-conversation-title", "data-chat-title", "data-thread-title"] });
  }

  function getStatus() {
    let translatedCount = Array.from(textChanges.keys()).filter((node) => node.isConnected).length;
    for (const [el, records] of attrChanges) if (el.isConnected) translatedCount += records.size;
    return { ok: true, demo:isDemo(),instructionActive:!!addInstruction(), enabled: !!options?.enabled, typingMode:options?.typingMode, keyboardActive: !!(options?.enabled && options?.keyboardEnabled && !latinMode()), translatedCount, composerFound: !!getComposer(), version: Data.VERSION };
  }

  async function init() {
    observer = new MutationObserver((records) => {
      if(rootHost && !rootHost.isConnected){removePanel();if(options.showToolbar)createPanel();}
      if (!options?.enabled) return;
      for (const record of records) {
        if (ownUi(elementOf(record.target))) continue;
        if (record.type === "childList") {
          if (record.removedNodes.length && !timer) timer = setTimeout(flush, 120);
          // Style changed message blocks, but scan only newly added UI subtrees.
          const message = elementOf(record.target)?.closest(MESSAGE);
          if (message) queue(message);
          else for (const node of record.addedNodes) queue(node);
        } else queue(record.target);
      }
      if (rootHost && !rootHost.isConnected) { removePanel(); if (options.showToolbar) createPanel(); }
    });
    document.addEventListener('input',event=>{
      if(options?.enabled && event.target?.closest?.(COMPOSERS))composerState();
    },true);
    applySettings(await Settings.read());
    inline=globalThis.ThaanaInline?.attach({
      getComposer, enabled:()=>options.enabled && options.suggestionsEnabled, mode:()=>options.typingMode,
      personal:()=>latinMode() && options.rememberChoices && !isDemo()?{...learned,...userWords}:activeWords(),
      auto:()=>options.autoSpace && !isDemo(),
      remember:(key,word)=>{
        if(!isDemo() && options.rememberChoices && !Object.hasOwn(userWords,key))
          chrome.runtime.sendMessage({type:'LATIN_LEARN',key,word}).catch(()=>{});
      }
    });
    const resolveTarget=event=>{
      const el=event.composedPath()[0];
      if(!el?.closest || el.closest('[contenteditable="false"]'))return null;
      const box=el.closest(COMPOSERS);
      return box && (box.isContentEditable || box.matches('textarea,[contenteditable="true"]')) && !box.closest(MESSAGE) ? box:null;
    };
    const onFailure=message=>{
      if(panel){panel.hidden=false;panelIsOpen=true;status(message,true);}
    };
    replies=ThaanaReplies.attach(document,{resolveTarget,getComposer,onFailure,getMode:()=>options.enabled?"dv":"en",isEnabled:()=>!studioDraft && addInstruction()});
    ThaanaKeyboard.attach(window,{onFailure,isEnabled:()=>options.enabled&&options.keyboardEnabled,
      resolveTarget:event=>{
        const field=event.composedPath()[0];
        if(field===rootHost?.shadowRoot.querySelector(".scratch")) return panel.classList.contains('mixed-active')?null:field;
        return latinMode()?null:resolveTarget(event);
      }});
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[Settings.STORAGE_KEY]) applySettings(changes[Settings.STORAGE_KEY].newValue || {});
      if(area==='local' && changes.latinChoices){
        learned=changes.latinChoices.newValue||{};
        if(!isDemo() && latinMode())inline?.reset();
      }
      if(area==='local' && (changes[Settings.STORAGE_KEY] || changes.thaanaPersonalWords)) inline?.reset();
    });
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
      if (sender.id !== chrome.runtime.id || (sender.url && !sender.url.startsWith(chrome.runtime.getURL(""))) || !message || typeof message !== "object") return false;
      if(message.type==='THAANA_DEMO'){
        setDemo(!!message.enabled);
        respond(getStatus());return false;
      }
      if (message.type === "THAANA_GET_STATUS") { respond(getStatus()); return false; }
      if (message.type === "THAANA_TOGGLE_PANEL") {
        // A popup may have just enabled the feature; the storage event can
        // arrive after its message. Read the committed settings before acting.
        Settings.read().then((latest) => {
          applySettings(latest);
          respond({ok:panelToggle()});
        }).catch(() => respond({ ok: false, error: "Could not load preferences. Please try again." }));
        return true;
      }
      if (message.type === "STUDIO_ANSWER") {
        const last = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]')).at(-1);
        const blocks = last?.querySelectorAll('.markdown') || [];
        const text = blocks.length ? Array.from(blocks, b => b.innerText).join("\n\n") : last?.innerText;
        respond({text:text || ''});
        return false;
      }
      if (message.type === "THAANA_SELECTION") {
        respond({text:window.getSelection()?.toString() || ''});
        return false;
      }
      if (message.type === "STUDIO_DRAFT") {
        const box = getComposer();
        if (box && replies?.isRequestOnly(box)) replies.clear();
        if (studioDraft || !box || draftText(box).trim()) { respond({ok:false}); return false; }
        studioDraft = true;
        insertDraft(message.text).then(result => {
          if (result.ok) replies?.keepAsWritten(box);
          respond(result);
        }).catch(() => respond({ok:false}))
          .finally(() => { studioDraft = false; });
        return true;
      }
      if (message.type === "THAANA_INSERT_TEXT") {
        insertDraft(message.text).then(respond).catch(() => respond({ ok: false, error: "Copy the text into ChatGPT’s message box." }));
        return true;
      }
      return false;
    });
  }

  init().catch((error) => console.warn("Thaana could not start:", error?.message || "unknown error"));
})();
