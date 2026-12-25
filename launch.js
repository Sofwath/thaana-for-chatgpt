(() => {
  const open = document.getElementById('anywhere');
  document.getElementById('workbench').onclick = () => chrome.tabs.create({url:chrome.runtime.getURL('toolkit.html')});
  open.onclick = async () => {
    open.disabled = true;
    try {
      const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
      const url = new URL(tab.url);
      if (['chatgpt.com','chat.openai.com'].includes(url.hostname)) {
        open.textContent='Use ChatGPT controls below';
        return;
      }
      if (!['http:','https:'].includes(url.protocol)) throw Error();
      await chrome.scripting.executeScript({
        target:{tabId:tab.id},
        files:['keyboard.js','corpus.js','language.js','voice/speech.js','smart/index.js',
               'smart/latin.js','fili/ghost.js','inline.js','anywhere.js']
      });
      window.close();
    } catch {
      open.textContent='Unavailable on this page';
    } finally { open.disabled=false; }
  };
})();
