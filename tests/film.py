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
 w.evaluate("async()=>chrome.storage.local.set({thaanaSettings:{enabled:true,keyboardEnabled:true,suggestionsEnabled:true,showEnglishHints:false}})")
 begin('more',base+'studio.html')
 src=p.locator('#source')
 def formal():
    src.fill('އަހަރެން މި ހަރަކާތުގައި ބައިވެރިވާނަން.')
    aim('#formalCheck');scroll('#findings');hold(1.4);aim(p.locator('#findings button').last);hold(1);aim('#undo')
 scene('formal',formal)
 def tense():
    src.fill('އިއްޔެ ދާނަން');scroll('#findings');hold(1.3);aim('#findings button',False)
 scene('tense',tense)
 top();aim('#lang')
 def mixed():
    aim('#convert');src.fill('male ah dhanee\nmale voice dhivehi\nmi report at noon');scroll('#output');hold(1.7);p.select_option('#policy','full');hold(1.3);p.select_option('#policy','mixed')
 scene('mixed',mixed)
 def personal():
    src.fill('vaadhoo');aim('#vocab');p.locator('#latin').fill('vaadhoo');p.locator('#spelling').fill('ވާދޫ');scroll('#saveWord');hold(1.3);aim('#saveWord');hold(1.2);aim('#vocab');src.fill('vaadhoo');scroll('#output')
 scene('personal',personal)
 top()
 def letter():
    aim('#assist');p.select_option('#task','letter')
    for k,v in [('to','ރަށު ކައުންސިލް'),('from','ޒުވާނުންގެ ޖަމާއަތް'),('subject','ގޮނޑުދޮށް ސާފުކުރުން')]:
        p.locator('#'+k).fill(v);hold(.6)
    src.fill('އަތްފަތާއި ކުނިއަޅާ ދަބަސް ހޯދައިދެއްވުމަށް އެދެމެވެ.');scroll('#output');hold(1)
 scene('letter',letter)
 def translate():
    p.select_option('#task','dv');src.fill('');src.press_sequentially('Meet at the harbour at 7 am.',delay=78);scroll('#output')
 scene('translate',translate)
 top();aim('#write')
 def poster():
    src.fill('ގޮނޑުދޮށް ސާފުކުރުމުގެ ހަރަކާތް\nހުކުރު ދުވަހު ހެނދުނު ހަތް ގަޑީގައި\nއެއްވާ ތަނަކީ ބަނދަރު ކައިރި')
    hold(.8);aim('#mediaTitle');p.select_option('#mediaTask','poster');scroll('#mediaRun')
    image=p.evaluate("""()=>{
    const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');
    const sky=g.createLinearGradient(0,0,0,700);sky.addColorStop(0,'#ff8565');sky.addColorStop(1,'#ffe49d');g.fillStyle=sky;g.fillRect(0,0,1080,1350);
    g.fillStyle='#fff9c7';g.beginPath();g.arc(731,409,222,0,7);g.fill();
    g.fillStyle='#197f86';g.fillRect(0,552,1080,800);
    for(let i=0;i<26;i++){g.fillStyle=i%2?'#5ac6b6':'#bce4be';g.fillRect(740+Math.sin(3*i)*65-(208-i*6),557+i*13,406-i*12,5);}
    function shape(color,d){g.fillStyle=color;g.fill(new Path2D(d))}
    shape('#083b3d','M132 611 Q560 672 900 556 Q844 611 771 675 L246 712 Q177 692 132 611');
    shape('#fff6dd','M478 118 L475 579 L203 594 Q390 374 478 118');
    shape('#e4593d','M495 129 L500 574 L701 536 Q628 429 495 129');
    shape('#063538','M478 101 L489 98 L496 641 L485 641 Z M473 107 L365 146 L476 138 Z');
    for(let i=0;i<14;i++){g.strokeStyle=i%2?'#00505b':'#19aa9f';g.lineWidth=62;g.beginPath();g.moveTo(-50,826+i*55);g.bezierCurveTo(250,592+i*55,490,1037+i*55,1130,716+i*55);g.stroke();}
    return c.toDataURL().split(',')[1]}""")
    import base64
    p.locator('#mediaFile').set_input_files({'name':'Dhoni.png','mimeType':'image/png','buffer':base64.b64decode(image)})
    hold(1);aim('#mediaRun');scroll('#posterPreview');hold(1.6)
    with p.expect_download() as dl:aim('#png')
    dl.value.save_as(out/'poster.png')
 scene('poster',poster)
 def captions():
    p.select_option('#mediaTask','captions')
    p.locator('#mediaFile').set_input_files({'name':'Dhoni.srt','mimeType':'text/plain','buffer':'1\n00:00:00,000 --> 00:00:02,800\nދޯނިއަކީ ކޮބާ؟\n\n2\n00:00:03,000 --> 00:00:07,000\nދޯނިއަކީ ދިވެހިންގެ ސަގާފަތީ އުޅަނދެކެވެ.'.encode()})
    scroll('#mediaRun');aim('#mediaRun');scroll('#captions');hold(1.2)
    with p.expect_download() as dl:aim('#vtt')
    dl.value.save_as(out/'dhoni.vtt')
 scene('subtitles',captions)
 finish('more')
 begin('tools','https://chatgpt.com/')
 def prompts():
    aim('.launcher');hold(1.4);aim('.demo-switch');hold(1.4);aim(p.locator('.tab').nth(2));hold(1)
 scene('tools',prompts)
 def keyboard():
    aim(p.locator('.tab').nth(1))
    for key in 'divehi':aim(p.locator('.key').filter(has_text=key).first)
    hold(1);aim('.mixed-toggle');p.locator('.scratch').fill('mi report khulaasaa koh dhey')
 scene('keyboard',keyboard)
 finish('tools');c.close()
