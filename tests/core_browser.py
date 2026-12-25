"""Serve the extracted example from memory with no external requests."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlsplit
import gzip
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    with ZipFile("Thaana-Core-1.0.0-rc8.zip") as z:z.extractall(tmp)
    root=(Path(tmp)/'thaana-core').resolve()
    browser=pw.chromium.launch(executable_path=pw.chromium.executable_path)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        u=urlsplit(r.request.url)
        file=(root/u.path.lstrip('/')).resolve()
        if u.hostname!='example.test' or not file.is_relative_to(root) or not file.is_file():
            errors.append(r.request.url)
            return r.abort()
        if u.query=='decoded':return r.fulfill(body=gzip.decompress(file.read_bytes()),content_type='application/json')
        r.fulfill(path=str(file),content_type={'.mjs':'text/javascript','.html':'text/html','.gz':'application/gzip'}[file.suffix])
    page.route('**/*',route)
    page.goto('https://example.test/examples/browser.html')
    out=page.locator('#result')
    expect(out).to_have_text('ދިވެހި ރާއްޖެ')
    for btn in page.locator('button').all():
        btn.click()
        expect(out).not_to_have_text('Loading…',timeout=12000)
        assert out.inner_text().strip()
    page.get_by_role("button",name="restoreFili",exact=True).click()
    expect(out).to_have_text('ދިވެހި ރާއްޖެ')
    assert page.evaluate("""async()=>{
      const {loadFili}=await import('/browser.mjs');
      const t=await loadFili('/fili/model.json.gz?decoded');
      return t.restoreFili('ދވހ ރއޖ');
    }""")=='ދިވެހި ރާއްޖެ'
    page.set_content('<textarea lang="en" dir="ltr"></textarea>')
    page.evaluate("""async()=>{window.ctrl=(await import('/localize.mjs')).bindInput(document.querySelector('textarea'))}""")
    field=page.locator('textarea')
    field.press_sequentially('divehi')
    expect(field).to_have_value('ދިވެހި')
    field.select_text()
    page.evaluate("ctrl.setLayout('typewriter')")
    field.press_sequentially('p')
    expect(field).to_have_value('ހ')
    page.evaluate('ctrl.destroy()')
    field.press_sequentially('hi')
    expect(field).to_have_value('ހhi')
    expect(field).to_have_attribute('dir','ltr')
    assert not errors,errors
    browser.close()
    print('Playground, browser ESM, gzipped and decoded models passed offline')
