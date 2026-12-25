"""Only the disposable test extension gets access to this isolated fixture origin."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,shutil,tempfile
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    copy=Path(d)/'extension'
    shutil.copytree(root,copy,ignore=shutil.ignore_patterns('.git','node_modules','*.zip','docs','.venv'))
    manifest=json.loads((copy/'manifest.json').read_text())
    manifest['host_permissions'].append('https://writing.test/*')
    (copy/'manifest.json').write_text(json.dumps(manifest))
    c=pw.chromium.launch_persistent_context(str(Path(d)/'profile'),executable_path=pw.chromium.executable_path,
        headless=True,ignore_default_args=['--disable-extensions'],
        args=['--no-sandbox',f'--disable-extensions-except={copy}',f'--load-extension={copy}'])
    worker=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    p=c.new_page()
    p.route('https://writing.test/**',lambda r:r.fulfill(content_type='text/html',body="""
      <textarea></textarea><div contenteditable="true"></div><input type=password>
      <input autocomplete=one-time-code><input type=email><input name=credit-card>
      <form><input name=other><input type=password></form>"""))
    p.goto('https://writing.test/')
    bar=p.locator('#thaana-anywhere')
    expect(bar).to_have_count(0)
    popup=c.new_page()
    popup.goto(worker.url.replace('background.js','popup.html'))
    p.bring_to_front()
    popup.evaluate("document.querySelector('#anywhere').click()")
    expect(bar).to_be_visible()
    box=p.locator('textarea')
    box.fill('dhivehi raajje')
    expect(p.locator('[data-fili=latin]')).to_be_visible()
    box.press('Tab')
    expect(box).to_have_value('ދިވެހި ރާއްޖެ')
    bar.locator('select').select_option('ghost')
    rich=p.locator('[contenteditable]')
    rich.fill('ރއޖ')
    expect(p.locator('[data-fili=ghost]')).to_be_visible()
    rich.press('Tab')
    expect(rich).to_have_text('ރާއްޖެ')
    for field in p.locator('input').all():
        field.press_sequentially('divehi')
        expect(field).to_have_value('divehi')
    box.fill('')
    box.press_sequentially('divehi')
    expect(box).to_have_value('ދިވެހި')
    bar.get_by_text('Pause').click()
    box.fill('')
    box.press_sequentially('divehi')
    expect(box).to_have_value('divehi')
    bar.locator('button[title^=Close]').click()
    expect(bar).to_have_count(0)
    p.reload()
    expect(bar).to_have_count(0)
    print('Anywhere passed on a temporary fixture origin')
    c.close()
