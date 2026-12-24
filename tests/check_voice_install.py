"""Load real weights in an unpacked Chromium extension without synthesizing speech."""
from test_extension import ExtensionIntegration as Case
Case.setUpClass()
try:
    Case.context.unroute_all()
    page=Case.context.new_page()
    page.on('console', lambda msg: print(msg.text[:200]))
    page.goto(f'chrome-extension://{Case.extension_id}/studio.html')
    page.evaluate("""()=>{
      const w=window.worker=new Worker('voice/engine.js');
      window.statusLog=[];
      w.onmessage=({data})=>{if(data.percent==null)statusLog.push(data)};
      w.onerror=e=>statusLog.push({error:e.message});
      w.postMessage({action:'install'});
    }""")
    for _ in range(300):
        if page.evaluate("statusLog.length"): break
        page.wait_for_timeout(500)
    print(page.evaluate('statusLog'))
    assert page.evaluate('statusLog[0].ready')
    Case.context.set_offline(True)
    page.evaluate("""()=>{
      worker.terminate();
      const second=new Worker('voice/engine.js');
      second.onmessage=({data})=>statusLog.push(data);
      second.postMessage({action:'load'});
    }""")
    for _ in range(120):
        if page.evaluate("statusLog.length>1"): break
        page.wait_for_timeout(500)
    assert page.evaluate('statusLog[1].ready')
    print("Voice loaded online and restarted offline")
finally:
    Case.tearDownClass()
