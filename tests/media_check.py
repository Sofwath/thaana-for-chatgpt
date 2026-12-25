from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import base64,subprocess,imageio_ffmpeg
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    with ZipFile('Thaana-Media-1.0.0-rc6.zip') as z:z.extractall(tmp)
    browser=pw.chromium.launch(executable_path=pw.chromium.executable_path)
    page=browser.new_page()
    blocked=[]
    from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
    from functools import partial
    from threading import Thread
    Path(tmp,'index.html').write_text('<script src="/ocr/tesseract.min.js"></script>')
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    page.context.on('request',lambda r:blocked.append(r.url) if r.url.startswith(('https:','http:')) and not r.url.startswith(url) else None)
    page.on('console',lambda msg:print(msg.text[:150],flush=True))
    page.goto(url)
    clip=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-ss','47','-i','docs/Thaana-Dhivehi-Showcase.mp4','-t','9.4','-ar','16000','-ac','1','-f','f32le','-'])
    import pymupdf
    with pymupdf.open() as doc:
        page1=doc.new_page(width=420,height=150)
        page1.insert_text((35,95),"MALDIVES",fontsize=42)
        field=pymupdf.Widget()
        field.field_name="reference"
        field.field_type=pymupdf.PDF_WIDGET_TYPE_TEXT
        field.rect=pymupdf.Rect(290,110,400,140)
        page1.add_widget(field)
        page2=doc.new_page(width=420,height=150)
        page2.insert_text((35,95),"ISLANDS",fontsize=42)
        doc.save(Path(tmp,"probe.pdf"))
    status,ocr,words=page.evaluate("""async raw=>{
      const m=await import('/media.mjs');
      const c=document.createElement('canvas');c.width=420;c.height=110;
      const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,420,110);
      ctx.fillStyle='black';ctx.font='60px sans-serif';ctx.fillText('MALDIVES',15,80);
      const pdf=await m.recognizePDF(await (await fetch("/probe.pdf")).blob(),"eng");
      if(!pdf.includes("MALDIVES")||!pdf.includes("ISLANDS"))throw Error("PDF result "+pdf);
      const pages=await m.analyzePDF(await (await fetch("/probe.pdf")).blob(),"eng");
      if(pages.length!==2||!pages[0].lines.length||pages[1].page!==2)throw Error("Page data missing");
      if(!pages[0].widgets.some(w=>w.name==='reference'&&w.kind==='Widget'))throw Error('Missing PDF widget');
      const result=await m.recognize(c,'eng',true);
      if(!result.lines.length||!result.tsv)throw Error("Missing line data");
      for(const lang of ["div","dvhand","ara","tam","sin"]){
        const probe=await m.recognize(c,lang,true);
        if(typeof probe.text!=="string")throw Error("Language failed "+lang);
      }
      const samples=new Float32Array(Uint8Array.from(atob(raw),x=>x.charCodeAt(0)).buffer);
      const timed=await m.transcribeTimed(samples);
      if(timed.words.map(w=>w.text).join(' ')!==timed.text||
         timed.words.some((w,i)=>w.end<=w.start||w.start<(timed.words[i-1]?.end||0)||w.end>9.41))throw Error('Invalid timing');
      const tracks=await m.transcribeTracks([{speaker:'A',samples},{speaker:'B',samples:new Float32Array(16000)}]);
      if(!tracks.length||tracks.some(w=>w.speaker!=='A'))throw Error('Unexpected tracks');
      return [await m.voiceStatus(),result.text,timed.text];
    }""",base64.b64encode(clip).decode())
    assert not status and 'MALDIVES' in ocr.upper() and len(words)>22 and not blocked,(status,ocr,words,blocked)
    browser.close()
    server.shutdown()
    server.server_close()
