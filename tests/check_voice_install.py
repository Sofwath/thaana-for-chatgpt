"""Install the real model through the UI, then reopen offline without rendering audio."""
from playwright.sync_api import expect
from test_extension import ExtensionIntegration as Case

Case.setUpClass()
try:
    Case.context.unroute_all()
    page=Case.context.new_page()
    page.on('console',lambda msg: print(msg.text[:180]))
    page.goto(f'chrome-extension://{Case.extension_id}/studio.html')
    page.locator('#lang').click()
    page.locator('#reader summary').click()
    page.locator('#voiceInstall').click()
    expect(page.locator('#voiceStatus')).to_contain_text('Ready offline',timeout=150000)
    print('Real model installed from Writing studio')
    Case.context.set_offline(True)
    page.reload()
    page.locator('#reader summary').click()
    expect(page.locator('#voiceSample')).to_be_visible()
    page.evaluate("""()=>{
      const second=new Worker('voice/engine.js');
      window.statusLog=[];
      second.onmessage=({data})=>statusLog.push(data);
      second.onerror=e=>statusLog.push({error:e.message});
      second.postMessage({action:'load'});
    }""")
    for _ in range(120):
        if page.evaluate('statusLog.length'): break
        page.wait_for_timeout(500)
    assert page.evaluate('statusLog[0].ready')
    print('Voice loaded online and restarted offline')
    page.locator('#voiceRemove').click()
    expect(page.locator('#voiceInstall')).to_be_visible()
    expect(page.locator('#voiceRemove')).to_be_hidden()
    page.wait_for_timeout(500)
    page.reload()
    page.locator('#reader summary').click()
    expect(page.locator('#voiceInstall')).to_be_visible()
    assert not page.evaluate("caches.has('thaana-voice-1')")
    print('Voice removal verified')
finally:
    Case.tearDownClass()
