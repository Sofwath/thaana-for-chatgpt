"""Offline Dhivehi transcription and speaker-attributed subtitle export."""
import argparse,hashlib,json,wave,html
from pathlib import Path
from .speakers import assign,diarize

def decode(ids,tokens,blank,offset,duration):
    words=[]
    active=None
    previous=blank
    for i,idx in enumerate(ids):
        token=tokens[idx]
        if idx!=previous and idx!=blank and token and not token.startswith(('[','<')):
            if token=='|':active=None
            else:
                if active is None:
                    active=dict(start=offset+duration*i/len(ids),text='')
                    words.append(active)
                active['text']+=token
        if active is not None and idx!=blank:active['end']=offset+duration*(i+1)/len(ids)
        previous=idx
    return words

def transcribe(path,voice):
    import numpy as np
    import onnxruntime as ort
    model=Path(voice)/'recognition.onnx'
    vocab=Path(voice)/'recognition.json'
    for f,expected in [(model,'e7cc033fda412fb5819e24ca66faa0f033df2d6f84e9da10f7f08c3219070758'),
                       (vocab,'281face657f0bf94a6a0b69e027689da515460bfe859af8945c9403e02186f5b')]:
        if hashlib.sha256(f.read_bytes()).hexdigest()!=expected:raise ValueError('Unexpected model revision')
    with wave.open(str(path),'rb') as src:
        if (src.getnchannels(),src.getsampwidth(),src.getframerate())!=(1,2,16000):raise ValueError('Expected PCM16 mono at 16 kHz')
        if not 16000<=src.getnframes()<=14400000:raise ValueError('Expected 1 to 900 seconds')
        samples=np.frombuffer(src.readframes(src.getnframes()),dtype='<i2').astype('float32')/32768
        if len(samples)!=src.getnframes():raise ValueError('Truncated WAV')
    options=ort.SessionOptions()
    options.intra_op_num_threads=2
    session=ort.InferenceSession(str(model),sess_options=options,providers=['CPUExecutionProvider'])
    config=json.loads(vocab.read_text(encoding='utf8'))
    words=[]
    start=0
    while start<len(samples):
        end=min(len(samples),start+320000)
        if end<len(samples):
            energies=(samples[end-32000:end].reshape(20,1600)**2).mean(axis=1)
            end=end-32000+int(energies.argmin())*1600+800
        clip=samples[start:end]
        variance=clip.var()
        if variance>1e-6 and len(clip)>=400:
            normalized=(clip-clip.mean())/np.float32(np.sqrt(variance+1e-7))
            logits=session.run(['logits'],{'samples':normalized[None,:]})[0]
            words.extend(decode(logits[0].argmax(axis=1),config['tokens'],config['blank'],start/16000,len(clip)/16000))
        start=end
    return words

def cues(words,names=None):
    result=[]
    for w in words:
        label=w.get('speaker')
        name=(names or {}).get(label,label) if label else ('Overlap' if w.get('candidates') else 'Unassigned')
        if not result or label!=result[-1]['speaker'] or name!=result[-1]['name'] or w['start']-result[-1]['end']>.7 or w['end']-result[-1]['start']>5:
            result.append(dict(start=w['start'],speaker=label,name=name,text=''))
        row=result[-1]
        row['end']=w['end']
        row['text']=(row['text']+' '+w['text']).strip()
    return result

def subtitles(rows,fmt='vtt'):
    if fmt not in ('vtt','srt'):raise ValueError('Choose vtt or srt')
    def stamp(t):
        secs,ms=divmod(round(t*1000),1000)
        minutes,secs=divmod(secs,60)
        hours,minutes=divmod(minutes,60)
        return f'{hours:02}:{minutes:02}:{secs:02}'+('.' if fmt=='vtt' else ',')+f'{ms:03}'
    out=['WEBVTT',''] if fmt=='vtt' else []
    for i,row in enumerate(rows,1):
        if fmt=='srt':out.append(str(i))
        out.append(stamp(row['start'])+' --> '+stamp(row['end']))
        line=' '.join((row['name']+' — '+row['text']).split()).replace('-->','→')
        # WebVTT reads &amp; &lt; &gt;. SubRip has no entities, so its text stays as written.
        out.append(html.escape(line,quote=False) if fmt=='vtt' else line)
        out.append('')
    return '\n'.join(out)+'\n'

def main():
    p=argparse.ArgumentParser()
    p.add_argument('wav')
    p.add_argument('voice')
    p.add_argument('output',type=Path)
    p.add_argument('--models',nargs=2,metavar=('SEGMENTATION','EMBEDDING'))
    p.add_argument('--count',type=int)
    p.add_argument('--names',type=Path)
    args=p.parse_args()
    if args.count and not args.models:p.error('--count requires --models')
    if args.output.exists():p.error('Choose a new output directory')
    words=transcribe(args.wav,args.voice)
    turns=diarize(args.wav,*args.models,args.count) if args.models else []
    labeled=assign(words,turns)
    rows=cues(labeled,json.loads(args.names.read_text(encoding='utf8')) if args.names else {})
    args.output.mkdir(mode=0o700)
    (args.output/'meeting.json').write_text(json.dumps(dict(words=labeled,turns=turns,cues=rows),ensure_ascii=False,indent=2),encoding='utf8')
    for fmt in ('vtt','srt'):(args.output/('meeting.'+fmt)).write_text(subtitles(rows,fmt),encoding='utf8')
if __name__=='__main__':main()
