"""Record the packaged browser extension on an isolated demo chat, with a new Chrome profile."""
from pathlib import Path
import tempfile,json,time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=Path('film');out.mkdir(exist_ok=True)
html='<!doctype html><html><head><meta charset="utf-8">\n<style>\n*{box-sizing:border-box} body{margin:0;color:#18221f;background:white;font:16px Arial,sans-serif}\nheader{height:70px;padding:20px 25px;font-size:20px;font-weight:600;display:flex;gap:8px;align-items:center}\nheader small{margin-left:auto;font-size:13px;font-weight:400;color:#60736d}\nh1{text-align:center;font-weight:500;font-size:32px;margin:128px auto 28px}\nbutton{font:inherit;border:0;background:white;color:inherit}\nform{width:680px;border-radius:30px;margin:auto;border:1px solid #d9dfdb;box-shadow:0 5px 20px #14392f0d;padding:18px 20px 12px}\n#prompt-textarea{font:20px/1.8 Arial,sans-serif;min-height:56px;outline:none;caret-color:transparent;white-space:pre-wrap}\n#prompt-textarea:empty:before{content:attr(data-placeholder);color:#848b87;font-size:17px}\nfooter{display:flex;align-items:center;gap:20px} footer button{font-size:14px} b{font:26px Arial} i{margin-left:auto;border-radius:30px;background:#14231f;color:white;width:36px;text-align:center;font:25px/36px Arial}\n</style></head><body><main><header>ChatGPT <span>⌄</span><small>Temporary chat</small></header>\n<h1>What\'s on the agenda today?</h1><form data-type="unified-composer">\n<div id="prompt-textarea" contenteditable="true" dir="auto" role="textbox" class="ProseMirror" data-placeholder="Ask ChatGPT"></div>\n<footer><b>+</b><button type=button>Tools</button><i>↑</i></footer></form></main></body></html>'
html=html.replace('</head>',"""<style>h1{margin:180px auto 36px}form{width:700px}header{padding:20px 40px}#prompt-textarea{font-size:25px!important}body{font-family:Arial,sans-serif}article{max-width:720px;margin:64px auto 20px;line-height:2.2;font-size:23px}#question{margin:30px 0 26px auto;background:#f1f3f3;padding:9px 22px;border-radius:20px;width:fit-content} .markdown{padding:12px 0 24px}#send{cursor:pointer}</style></head>""").replace('Temporary chat','Sample conversation').replace('<i>','<i id="send">')
html=html.replace('</body>',"""<script>
document.querySelector('#send').onclick=()=>{
const prompt=document.querySelector('#prompt-textarea');
const article=document.createElement('article'); article.dataset.turn='assistant';
article.innerHTML='<div dir="rtl" id="question"></div><div data-message-author-role="assistant"><div class="markdown" dir="rtl">ދޯނިއަކީ ދިވެހިންގެ ސަގާފަތީ އުޅަނދެކެވެ. ކުރީގެ ޒަމާނުގައި ދިވެހިން ދޯނި ބޭނުންކުރީ މަސްބާނަންނާއި، ރަށެއްން ރަށަކަށް ދަތުރުކުރަންނާއި، ތަކެތި އުފުލަންނެވެ.</div></div>';
article.firstChild.textContent=prompt.innerText;prompt.innerText='';document.querySelector('h1').replaceWith(article);
};</script></body>""")
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 c=pw.chromium.launch_persistent_context(tmp,headless=True,executable_path=pw.chromium.executable_path,
   ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={root}',f'--load-extension={root}'],
   viewport={'width':1100,'height':800},record_video_dir=tmp+'/record',record_video_size={'width':1100,'height':800},accept_downloads=True)
 w=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
 base=w.url.rsplit('/',1)[0]+'/'
 c.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body=html))
 w.evaluate("async()=>chrome.storage.local.set({thaanaSettings:{enabled:false,keyboardEnabled:true,suggestionsEnabled:true,showEnglishHints:false}})")
 def begin(name,path):
    global p,t,notes,video
    p=c.new_page();video=p.video;t=time.monotonic();notes=[]
    p.set_default_timeout(3200);p.goto(path)
    p.evaluate("""()=>{const ptr=document.createElement('div');ptr.style='pointer-events:none;position:fixed;top:-100px;left:-100px;width:18px;height:18px;background:#ff673d;border:3px solid white;border-radius:50%;box-shadow:0 1px 8px #0004;z-index:2147483647;transition:transform .13s';document.body.append(ptr);addEventListener('mousemove',e=>{ptr.style.left=e.clientX-10+'px';ptr.style.top=e.clientY-10+'px'});addEventListener('mousedown',()=>ptr.style.transform='scale(1.7)');addEventListener('mouseup',()=>setTimeout(()=>ptr.style.transform='scale(1)',170))}""")
    p.wait_for_timeout(600)
 def mark(a):
    notes.append([a,round(time.monotonic()-t,2)]);print(notes[-1],flush=True)
 def finish(name):
    mark('end');(out/(name+'.json')).write_text(json.dumps(notes));p.close();video.save_as(out/(name+'.webm'))
 def hold(sec):p.wait_for_timeout(sec*1000)
 def aim(q,click=True):
    loc=p.locator(q).first if isinstance(q,str) else q
    loc.scroll_into_view_if_needed();b=loc.bounding_box()
    if not b:raise RuntimeError(str(q))
    p.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2,steps=21);hold(.19)
    if click:loc.click();hold(.28)
 def scroll(q):p.locator(q).first.evaluate("e=>e.scrollIntoView({behavior:'smooth',block:'center'})");hold(.85)
 def top():p.evaluate("window.scrollTo({top:0,behavior:'smooth'})");hold(.7)
 def scene(a,fn):
    mark(a)
    try:fn();hold(1.8)
    except Exception as e:print('SKIP',a,str(e)[:220]);hold(.4)
 begin('chat','https://chatgpt.com/')
 box=p.locator('#prompt-textarea')
 row=p.locator('#thaana-inline')
 def switch():
    hold(1.8);aim('.language-toggle');hold(.8)
 scene('switch',switch)
 def typeword():
    aim(box);box.press_sequentially('divehi',delay=260);hold(1);box.press('Space');hold(.7);aim(row.get_by_role('button',name='ރާއްޖެ',exact=True))
 scene('type',typeword)
 def fix():
    box.fill('');hold(.4);box.press_sequentially('divhi',delay=240);hold(1);aim(row.get_by_role('button',name='ދިވެހި',exact=True))
 scene('fix',fix)
 def nextword():
    box.fill('');p.keyboard.insert_text('ދިވެހި ރާއްޖޭގެ');box.press('Space');hold(1.4);aim(row.locator('button').first)
 scene('predict',nextword)
 def keyboard():
    box.fill('');box.press('Escape');aim('.launcher');hold(1);aim(p.locator('.tab').nth(1))
    for key in 'divehi':aim(p.locator('.key').filter(has_text=key).first)
    hold(.7)
 scene('keys',keyboard)
 if p.locator('.close').is_visible():aim('.close')
 def chat():
    aim(box);box.fill('')
    for k in 'dOniwakI kobA?':
        box.press('Shift+'+k.lower() if k.isupper() else 'Shift+/' if k=='?' else 'Space' if k==' ' else k);hold(.18)
    box.press('Escape');hold(1.6);aim('#send')
 scene('ask',chat)
 def speaker():
    aim('.thaana-voice-read',False);hold(1.4);aim('.voice-latest',False);hold(1.4)
 scene('speaker',speaker)
 finish('chat')
 begin('studio',base+'studio.html')
 src=p.locator('#source')
 aim('#lang')
 def install():
    aim('#reader summary');hold(1);aim('#voiceInstall');p.locator('#voiceSample').wait_for(timeout=70000);mark('installed');aim('#voiceSample',False);hold(1)
 scene('voice',install)
 def read():
    src.fill('ދޯނިއަކީ ދިވެހިންގެ ސަގާފަތީ އުޅަނދެކެވެ. ދިވެހިން ދޯނި ބޭނުންކުރީ މަސްބާނަންނާއި، ރަށެއްން ރަށަކަށް ދަތުރުކުރަންނެވެ.')
    top();hold(1)
    p.evaluate('''()=>{window.plays=[];document.addEventListener('playing',()=>{},true);const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.addEventListener('playing',()=>plays.push(Date.now()),{once:true});return play.call(this)}}''')
    aim('#voiceRead')
    for _ in range(350):
      if p.locator('#voicePause').inner_text()=='Resume':aim('#voicePause')
      if p.locator('#voiceSave').is_enabled():break
      hold(.2)
    p.screenshot(path=out/'voice-state.png');print('VOICE',p.locator('#voiceStatus').inner_text(),flush=True)
    if not p.locator('#voiceSave').is_enabled():return
    for _ in range(200):
      if p.locator('#voicePause').inner_text()=='Replay':break
      hold(.2)
    now,plays=p.evaluate('[Date.now(),plays]')
    (out/'timing.json').write_text(json.dumps([round(time.monotonic()-t+(play-now)/1000,3) for play in plays]))
    with p.expect_download() as d:aim('#voiceSave')
    d.value.save_as(out/'dhivehi.wav')
 scene('read',read)
 if p.locator('#reader').evaluate('e=>e.open'):aim('#reader summary')
 def convert():
    aim('#convert');aim(src);src.press_sequentially('dhivehi raajje',delay=180);hold(.5);scroll('#output')
 scene('convert',convert)
 def dictionary():
    aim('#vocab');p.locator('#search').fill('ފަރުފަޅުތަކުގެ');scroll('#matches');hold(1.8);aim('#matches button')
 scene('dict',dictionary)
 if p.locator('#dictionary').evaluate('e=>e.open'):aim('#vocab')
 top()
 def proof():
    aim('#write');src.fill('ދިވހި');scroll('#findings');hold(1.4);aim(p.locator('#findings button').last)
 scene('proof',proof)
 top()
 def ai():
    aim('#assist');p.select_option('#task','image');src.fill('އިރު އަރާ ހިނދު ރަށެއްގެ ފަޅުގައި ދުއްވާ ދިވެހި ދޯންޏެއް.');hold(.6);p.select_option('#ratio','16:9');scroll('#output')
 scene('image',ai)
 top()
 def doc():
    aim('#write');src.fill('އިޢުލާން\nގޮނޑުދޮށް ސާފުކުރުމުގެ ހަރަކާތް\n\nހުކުރު ދުވަހު ހެނދުނު ހަތް ގަޑީގައި\nއެއްވާ ތަނަކީ ބަނދަރު ކައިރި');hold(1.6);scroll('#docx')
    with p.expect_download() as d:aim('#docx')
    d.value.save_as(out/'notice.docx')
 scene('doc',doc)
 finish('studio');c.close()
