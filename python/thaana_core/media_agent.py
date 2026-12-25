"""Bounded local media operations. Model paths come only from the server operator."""
import base64
import gzip
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from . import call
from .meeting import transcribe

MODELS = {
    'eng': '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91',
    'div': 'c355714790025a1be90fbe1ad5005f0b7d234134cfb683b3fd738f000c3eca1e',
    'dvhand': 'b65c96efd6fab77b32ac42e749eaad245cb5a41b84523ebea5f6ffd4f3eab21c',
}
VOICE_HASH = '7807eca0f74e787687098b029910b8a3471e7976b1766a2fef0cecdb4b0772a5'
HERE = Path(__file__).parent
VOICE = {}  # the verified voice session, loaded once per model file


def media_root():
    if not os.getenv('THAANA_MEDIA'):
        raise ValueError('Set THAANA_MEDIA to the extracted Media SDK directory')
    return Path(os.environ['THAANA_MEDIA'])


def decode(data):
    if not 0 < len(data) <= 4_000_000:
        raise ValueError('Expected a base64 payload up to 4 million characters')
    try:
        return base64.b64decode(data, validate=True)
    except ValueError:
        raise ValueError('Invalid base64') from None


def artifact(data, mime):
    if len(data)>3_000_000:
        raise ValueError('Result too large. Split the input.')
    return dict(mime=mime, data=base64.b64encode(data).decode(),
                sha256=hashlib.sha256(data).hexdigest())


def _ocr(png, lang, single):
    with tempfile.TemporaryDirectory() as tmp:
        for name in lang.split('+'):
            compressed=(media_root()/'ocr'/f'{name}.traineddata.gz').read_bytes()
            if hashlib.sha256(compressed).hexdigest()!=MODELS[name]:
                raise ValueError('Unexpected OCR asset revision')
            (Path(tmp)/f'{name}.traineddata').write_bytes(gzip.decompress(compressed))
        psm='13' if lang=='dvhand' else ('7' if single else '6')
        proc=subprocess.run(['tesseract','stdin','stdout','--tessdata-dir',tmp,'-l',lang,
                             '--psm',psm,'-c','tessedit_create_tsv=1'],
                            capture_output=True,input=png,timeout=40,
                            env={**os.environ,'OMP_THREAD_LIMIT':'1'})
        if proc.returncode:
            raise ValueError('OCR failed. Check Tesseract 5 and crop the image.')
        groups={}
        for row in proc.stdout.decode().splitlines()[1:]:
            values=row.split('\t',11)
            if len(values)!=12 or values[0]!='5' or not values[11].strip():
                continue
            x,y,w,h=map(int,values[6:10])
            if w<=0 or h<=0:
                continue
            groups.setdefault(tuple(values[1:5]),[]).append(dict(
                text=values[11].strip(),confidence=float(values[10]),
                bbox=dict(x0=x,y0=y,x1=x+w,y1=y+h)))
        lines=[]
        for words in groups.values():
            bounds={key:agg(w['bbox'][key] for w in words) for key,agg in
                    [('x0',min),('y0',min),('x1',max),('y1',max)]}
            lines.append(dict(text=' '.join(w['text'] for w in words),bbox=bounds,
                              confidence=sum(w['confidence'] for w in words)/len(words),words=words))
        return lines


def _layout(lines,width,height,rtl,rgba):
    if len(lines)>250 or sum(len(l['text']) for l in lines)>12000:
        raise ValueError('Page too dense. Select a smaller region.')
    result=subprocess.run(['node',str(HERE/'layout.mjs')],timeout=12,check=True,
                          input=json.dumps([lines,width,height,rtl]).encode()+b'\n'+rgba,capture_output=True)
    return json.loads(result.stdout)


def image(data,lang,single):
    from PIL import Image, ImageOps
    with Image.open(io.BytesIO(decode(data)),formats=['PNG','JPEG','WEBP']) as raw:
        if raw.width*raw.height>6_000_000:
            raise ValueError('Crop to at most six megapixels')
        img=ImageOps.exif_transpose(raw).convert('RGBA')
        white=Image.new('RGB',img.size,'white')
        white.paste(img,mask=img.getchannel('A'))
        buf=io.BytesIO()
        white.save(buf,format='PNG')
        return page_result(buf.getvalue(),img.width,img.height,lang,1,single)


def page_result(png,width,height,lang,index,single=False):
    lines=_ocr(png,lang,single)
    from PIL import Image
    with Image.open(io.BytesIO(png)) as image:
        layout=_layout(lines,width,height,lang!='eng',image.convert('RGBA').tobytes())
    for line in lines:
        line.pop('words')
    return dict(page=index,width=width,height=height,lines=lines,**layout)


# A few kilobytes of drawing commands can take minutes to paint, so pages are
# painted in a child process that is stopped at a deadline.
RENDER='''
import sys, pymupdf
with pymupdf.open(sys.argv[1]) as doc:
    if doc.needs_pass or not doc.is_pdf or not 1 <= len(doc) <= 3:
        sys.exit(3)
    for i, page in enumerate(doc, 1):
        scale = min(3, 2000/max(page.rect.width, page.rect.height))
        page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False).save(sys.argv[2]+'/%d.png' % i)
'''
SLOW='The PDF took too long to draw. Simplify or split it.'


def render(payload,tmp,timeout=30):
    source=Path(tmp)/'input.pdf'
    source.write_bytes(payload)
    try:
        code=subprocess.run([sys.executable,'-c',RENDER,str(source),str(tmp)],timeout=timeout,
                            capture_output=True).returncode
    except subprocess.TimeoutExpired:
        raise ValueError(SLOW) from None
    if code==3:
        raise ValueError('Use one to three unencrypted PDF pages')
    pages=sorted(Path(tmp).glob('*.png'),key=lambda p:int(p.stem))
    if code or not pages:
        raise ValueError('Could not read the PDF')
    return source,pages


def document(data,lang,make_pdf=False):
    from PIL import Image
    payload=decode(data)
    if not payload.startswith(b'%PDF-'):
        raise ValueError('Expected PDF bytes')
    with tempfile.TemporaryDirectory() as tmp:
        source,files=render(payload,tmp)
        pages=[]
        for i,file in enumerate(files,1):
            png=file.read_bytes()
            with Image.open(io.BytesIO(png)) as shot:
                width,height=shot.size
            pages.append(page_result(png,width,height,lang,i))
        if not make_pdf:
            return dict(pages=pages)
        # Pages go in as JPEG: three lossless pages of a scan do not fit the result limit.
        out,spec=Path(tmp)/'output.pdf',Path(tmp)/'pages.json'
        spec.write_text(json.dumps(pages),encoding='utf8')
        try:
            done=subprocess.run([sys.executable,'-m','thaana_core.documents','searchable',str(source),str(spec),
                                 str(out),'--jpeg','80'],timeout=60,capture_output=True,
                                env={**os.environ,'PYTHONPATH':os.pathsep.join(
                                    [str(HERE.parent),*filter(None,[os.getenv('PYTHONPATH')])])})
        except subprocess.TimeoutExpired:
            raise ValueError(SLOW) from None
        if done.returncode or not out.is_file():
            raise ValueError('Could not build the searchable PDF')
        return artifact(out.read_bytes(),'application/pdf')


def recognize_audio(data):
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'input.wav'
        path.write_bytes(decode(data))
        words=transcribe(path,media_root()/'voice')
        return dict(text=' '.join(w['text'] for w in words),words=words)


def speak(text):
    import numpy as np
    import onnxruntime as ort
    if not os.getenv('THAANA_TTS_MODEL'):
        raise ValueError('Configure THAANA_TTS_MODEL for noncommercial speech')
    model=Path(os.environ['THAANA_TTS_MODEL'])
    # No path in the message: the client must not learn the operator's folders.
    if not model.is_file():
        raise ValueError('THAANA_TTS_MODEL does not point to a file')
    stamp=(str(model),model.stat().st_size,model.stat().st_mtime_ns)
    if VOICE.get('stamp')!=stamp:
        if stamp[1]!=114247128 or hashlib.sha256(model.read_bytes()).hexdigest()!=VOICE_HASH:
            raise ValueError('Unexpected voice model revision')
        options=ort.SessionOptions()
        options.intra_op_num_threads=2
        VOICE.update(stamp=stamp,session=ort.InferenceSession(str(model),sess_options=options,providers=['CPUExecutionProvider']))
    session=VOICE['session']
    vocab=json.loads((HERE/'vocab.json').read_text())
    normalized=call('normalizeSpeech',text)
    if not any('ހ'<=c<='ޥ' for c in normalized):
        raise ValueError('Supply speakable Thaana text')
    output=io.BytesIO()
    with wave.open(output,'wb') as audio:
        audio.setparams((1,2,16000,0,'NONE',''))
        for piece in call('splitSpeech',normalized,112):
            ids=[0]
            for char in piece:
                if char in vocab:
                    ids.extend([vocab[char],0])
            if len(ids)==1:
                continue
            tensor=np.array([ids],dtype=np.int64)
            pcm=session.run(['waveform'],{'input_ids':tensor,'attention_mask':np.ones_like(tensor)})[0]
            if not np.isfinite(pcm).all() or not np.any(np.abs(pcm)>1e-5):
                raise ValueError('Empty speech output')
            audio.writeframes((pcm.clip(-1,1)*32767).astype('<i2').tobytes())
            audio.writeframes(bytes(5760))
    if len(output.getvalue())<=44:
        raise ValueError('No speech generated')
    return artifact(output.getvalue(),'audio/wav')


def speaker_turns(data, count):
    payload = decode(data)
    paths = [Path(os.getenv(key, '')) for key in ('THAANA_SEGMENTATION','THAANA_EMBEDDING')]
    if not all(p.is_file() for p in paths):
        raise ValueError('Configure the two local speaker models first')
    # Isolate native inference and keep local paths out of protocol errors.
    code = """import json,sys
from thaana_core.speakers import diarize
print(json.dumps(diarize(*sys.argv[1:4],count=json.loads(sys.argv[4]))))
"""
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)/'audio.wav'
        source.write_bytes(payload)
        try:
            result = subprocess.run([sys.executable,'-c',code,source,*paths,json.dumps(count)],
                                    timeout=90,capture_output=True,check=True)
            return json.loads(result.stdout)
        except (subprocess.SubprocessError, ValueError):
            raise ValueError('Check the speaker models, speakers extra and PCM input') from None
