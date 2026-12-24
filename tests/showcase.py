"""Capture actual extension interactions in Chromium on a private, offline fixture."""
import json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=Path('captures')
out.mkdir(exist_ok=True)
html="""<!doctype html><html><head><meta charset="utf-8">
<style>
*{box-sizing:border-box} body{margin:0;color:#18221f;background:white;font:16px Arial,sans-serif}
header{height:70px;padding:20px 25px;font-size:20px;font-weight:600;display:flex;gap:8px;align-items:center}
header small{margin-left:auto;font-size:13px;font-weight:400;color:#60736d}
h1{text-align:center;font-weight:500;font-size:32px;margin:128px auto 28px}
button{font:inherit;border:0;background:white;color:inherit}
form{width:680px;border-radius:30px;margin:auto;border:1px solid #d9dfdb;box-shadow:0 5px 20px #14392f0d;padding:18px 20px 12px}
#prompt-textarea{font:20px/1.8 Arial,sans-serif;min-height:56px;outline:none;caret-color:transparent;white-space:pre-wrap}
#prompt-textarea:empty:before{content:attr(data-placeholder);color:#848b87;font-size:17px}
footer{display:flex;align-items:center;gap:20px} footer button{font-size:14px} b{font:26px Arial} i{margin-left:auto;border-radius:30px;background:#14231f;color:white;width:36px;text-align:center;font:25px/36px Arial}
</style></head><body><main><header>ChatGPT <span>⌄</span><small>Temporary chat</small></header>
<h1>What's on the agenda today?</h1><form data-type="unified-composer">
<div id="prompt-textarea" contenteditable="true" dir="auto" role="textbox" class="ProseMirror" data-placeholder="Ask ChatGPT"></div>
<footer><b>+</b><button type=button>Tools</button><i>↑</i></footer></form></main></body></html>"""
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 c=pw.chromium.launch_persistent_context(tmp,executable_path=pw.chromium.executable_path,headless=True,
    ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={root}',f'--load-extension={root}'],
    viewport={'width':1024,'height':640},device_scale_factor=2,accept_downloads=True)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
 base=w.url.rsplit('/',1)[0]+'/'
 c.route('**/*',lambda r:r.fulfill(status=200,content_type='text/html',body=html) if r.request.url=='https://chatgpt.com/' else r.continue_() if r.request.url.startswith('chrome-extension:') else r.abort())
 def prefs(**d):
    w.evaluate("async d=>chrome.storage.local.set({thaanaSettings:{...(await chrome.storage.local.get('thaanaSettings')).thaanaSettings,...d}})",d)
 prefs(enabled=False,keyboardEnabled=True,replyLanguageEnabled=False,showEnglishHints=False,suggestionsEnabled=True)
 p=c.new_page()
 p.set_default_timeout(3500)
 p.goto('https://chatgpt.com/')
 p.locator('.language-toggle').wait_for()
 def shot(name,focus=None):
    p.wait_for_timeout(180)
    p.evaluate('document.fonts.ready')
    if focus:print(name,focus.bounding_box(),flush=True)
    p.screenshot(path=out/(name+'.png'),caret='hide')
 def click(q):
    p.locator(q).first.click()
 box=p.locator('#prompt-textarea')
 shot('en')
 click('.language-toggle')
 shot('dv')
 box.click()
 for i,k in enumerate('divehi'):
    p.keyboard.press(k)
    shot('key'+str(i),p.locator('#thaana-inline'))
 assert box.text_content()=='ދިވެހި'
 box.press('Escape')
 shot('word')
 def write(s,name):
    box.fill('')
    p.keyboard.insert_text(s)
    shot(name)
 def choose(name):
    click('#thaana-inline button')
    shot(name)
 prefs(keyboardEnabled=False)
 p.wait_for_timeout(150)
 box.fill('')
 for i,k in enumerate('dhi'):
    box.press(k)
    shot('latin'+str(i))
 choose('completed')
 box.press('Space')
 shot('next')
 choose('nextdone')
 write('ދިވެހި ރާއްޖޭގެ ','context')
 choose('contextdone')
 write('ދިވހި','typo')
 choose('correct')
 write('އިއްޔެ ދާނަން','tense')
 box.press('Escape')
 shot('dismiss')
 write('އަހަރެން ދާނެ','person')
 box.fill('')
 prefs(keyboardEnabled=True,replyLanguageEnabled=True)
 p.wait_for_timeout(250)
 for i,k in enumerate('dOniwakI kobA?'):
    box.press('Shift+Slash' if k=='?' else 'Space' if k==' ' else 'Shift+'+k.lower() if k.isupper() else k)
    shot('ask%02d'%i)
 print('typed',box.text_content())
 prefs(keyboardEnabled=False)
 p.wait_for_timeout(200)
 box.fill('')
 box.press_sequentially('Describe a Maldivian lagoon in two sentences.')
 shot('english')
 box.fill('')
 prefs(keyboardEnabled=True,replyLanguageEnabled=False)
 p.wait_for_timeout(200)
 click('.launcher')
 shot('cards',p.locator('.panel'))
 p.locator('.tab').nth(1).click()
 shot('pad')
 click('.mixed-toggle')
 p.locator('.scratch').fill('mi report khulaasaa koh dhey')
 shot('mixed')
 p.locator('.tab').nth(2).click()
 shot('replies')
 click('.close')
 p=c.new_page()
 p.set_default_timeout(4000)
 p.set_viewport_size({'width':510,'height':790})
 p.goto(base+'studio.html')
 src=p.locator('#source')
 shot('studio')
 src.fill('ދިވހި')
 shot('missing')
 p.locator('#findings button').last.click()
 shot('repair')
 click('#undo')
 shot('undo')
 src.fill('ދިވެހި ދިވެހި')
 shot('repeat')
 src.fill('އަހަރެން މި ހަރަކާތުގައި ބައިވެރިވާނަން.')
 click('#formalCheck')
 shot('formal')
 p.locator('#findings button').last.click()
 shot('formaldone')
 click('#lang')
 shot('studioen')
 click('#lang')
 click('#convert')
 src.fill('male ah dhanee\nmale voice dhivehi\nmi report at noon')
 shot('convert')
 p.select_option('#policy','full')
 shot('full')
 p.select_option('#policy','mixed')
 src.fill('dhivehi raajje')
 click('#vocab')
 p.locator('#search').fill('ފަރުފަޅުތަކުގެ')
 p.locator('#matches').evaluate("e=>e.scrollIntoView({block:'center'})")
 shot('dict')
 click('#matches button')
 shot('dictreview')
 p.locator('#search').fill('މަރުހަބާ')
 shot('variant')
 p.locator('#latin').fill('demorah')
 p.locator('#spelling').fill('ރަށް')
 shot('personal')
 click('#saveWord')
 p.wait_for_timeout(200)
 click('#vocab')
 src.fill('demorah')
 p.evaluate('scrollTo(0,0)')
 shot('saved')
 click('#assist')
 for k,t in dict(dv='Please bring a water bottle.',en='ފެން ފުޅިއެއް ގެންނަވާ.',proof='ދިވހި',meaning='އިއްޔެ ދާނަން',summary='ހުކުރު ދުވަހު ހެނދުނު ހަތް ގަޑީގައި ބަނދަރު ކައިރި އެއްވާނެ.',formal='މަގޭ ރަށް ސާފުކުރަން ހިނގާ.',casual='މި ހަރަކާތުގައި ބައިވެރިވެލައްވުމަށް އެދެމެވެ.',letter='އަތްފަތާއި ކުނިއަޅާ ދަބަސް ހޯދައިދެއްވުމަށް އެދެމެވެ.',minutes='Friday at 7 am. Meet at the harbour. Bring water.',slides='Beach cleanup · What to bring · How to join',extract='',image='އިރު އަރާ ހިނދު ރަށެއްގެ ފަޅުގައި ދުއްވާ ދިވެހި ދޯންޏެއް.').items():
    p.select_option('#task',k)
    if k=='letter':
        for a,b in [('to','ރަށު ކައުންސިލް'),('from','ޒުވާނުންގެ ޖަމާއަތް'),('subject','ގޮނޑުދޮށް ސާފުކުރުން')]:p.locator('#'+a).fill(b)
    if k=='image':p.select_option('#ratio','16:9')
    src.fill(t)
    p.evaluate('scrollTo(0,0)')
    shot('ai'+k)
 click('#write')
 src.fill('އިޢުލާން\nގޮނޑުދޮށް ސާފުކުރުމުގެ ހަރަކާތް\n\nހުކުރު ދުވަހު ހެނދުނު ހަތް ގަޑީގައި\nއެއްވާ ތަނަކީ ބަނދަރު ކައިރި')
 shot('notice')
 with p.expect_download() as dl:click('#docx')
 dl.value.save_as(out/'example.docx')
 shot('export')
 p.goto(base+'options.html')
 p.set_viewport_size({'width':900,'height':710})
 shot('options')
 p.locator('#fontScale').scroll_into_view_if_needed()
 shot('font')
 c.close()
