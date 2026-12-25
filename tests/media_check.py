from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import base64,subprocess,imageio_ffmpeg
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    with ZipFile('Thaana-Media-1.0.0-rc3.zip') as z:z.extractall(tmp)
    browser=pw.chromium.launch(executable_path=pw.chromium.executable_path)
    page=browser.new_page()
    blocked=[]
    def route(r):
        u=urlsplit(r.request.url)
        path=(Path(tmp)/u.path.lstrip('/')).resolve()
        if u.hostname!='example.test' or not path.is_relative_to(tmp):
            blocked.append(r.request.url)
            return r.abort()
        if u.path=='/':return r.fulfill(body='<script src="/ocr/tesseract.min.js"></script>',content_type='text/html')
        r.fulfill(path=str(path),content_type={'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}.get(path.suffix,'application/octet-stream'))
    page.context.route('**/*',route)
    page.goto('https://example.test/')
    clip=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-ss','47','-i','docs/Thaana-Dhivehi-Showcase.mp4','-t','9.4','-ar','16000','-ac','1','-f','f32le','-'])
    status,ocr,words=page.evaluate("""async raw=>{
      const m=await import('/media.mjs');
      const c=document.createElement('canvas');c.width=420;c.height=110;
      const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,420,110);
      ctx.fillStyle='black';ctx.font='60px sans-serif';ctx.fillText('MALDIVES',15,80);
      return [await m.voiceStatus(),(await m.recognize(c,'eng',true)).text,
        await m.transcribe(new Float32Array(Uint8Array.from(atob(raw),x=>x.charCodeAt(0)).buffer))];
    }""",base64.b64encode(clip).decode())
    assert not status and 'MALDIVES' in ocr.upper() and len(words)>22 and not blocked,(status,ocr,words,blocked)
    browser.close()
