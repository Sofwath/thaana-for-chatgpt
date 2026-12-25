"""Anonymous speaker grouping for mono 16 kHz WAV. Models are user-installed."""
import array,hashlib,math,sys,wave
from pathlib import Path

def diarize(wav,segmentation,embedding,count=None):
    """Estimate speech intervals in seconds, optionally supplying a known count."""
    import sherpa_onnx as s
    if count is not None and (type(count)!=int or not 1<=count<=16):
        raise ValueError('Expected one to sixteen speakers')
    for model,digest in [(segmentation,'220ad67ca923bef2fa91f2390c786097bf305bceb5e261d4af67b38e938e1079'),
                         (embedding,'98daf9bcf1c8abf3db374fec4c27a5eda7c58705bb3f180d057b085a72a88bb5')]:
        if hashlib.sha256(Path(model).read_bytes()).hexdigest()!=digest:
            raise ValueError('Unexpected model revision')
    with wave.open(str(wav),'rb') as src:
        if (src.getnchannels(),src.getframerate(),src.getsampwidth())!=(1,16000,2):
            raise ValueError('Expected 16 kHz signed 16-bit mono PCM WAV')
        if not 16000<=src.getnframes()<=16000*60*15:
            raise ValueError('Expected one second to fifteen minutes')
        raw=array.array('h',src.readframes(src.getnframes()))
        if len(raw)!=src.getnframes():raise ValueError('Truncated WAV')
        if sys.byteorder!='little':raw.byteswap()
    if not any(raw):return []
    config=s.OfflineSpeakerDiarizationConfig(
        segmentation=s.OfflineSpeakerSegmentationModelConfig(
            pyannote=s.OfflineSpeakerSegmentationPyannoteModelConfig(model=str(segmentation))),
        embedding=s.SpeakerEmbeddingExtractorConfig(model=str(embedding)),
        clustering=s.FastClusteringConfig(num_clusters=count or -1,threshold=0.5))
    if not config.validate():raise ValueError('Invalid model configuration')
    engine=s.OfflineSpeakerDiarization(config)
    result=engine.process(array.array('f',(v/32768 for v in raw)))
    names={}
    out=[]
    for turn in result.sort_by_start_time():
        name=names.setdefault(turn.speaker,'S'+str(len(names)+1))
        start=max(0,turn.start)
        end=min(len(raw)/16000,turn.end)
        if start<end:out.append(dict(speaker=name,start=start,end=end))
    return out

def assign(words,turns):
    """Attach anonymous labels. Preserve overlaps and leave gaps unassigned."""
    def check(rows):
        prev=-1
        for r in rows:
            a,b=r['start'],r['end']
            if not math.isfinite(a) or not math.isfinite(b) or not 0<=a<b or a<prev:
                raise ValueError('Expected sorted intervals in seconds')
            prev=a
    check(words);check(turns)
    out=[]
    i=0
    for w in words:
        while i<len(turns) and turns[i]['end']<=w['start']:i+=1
        labels=[]
        held={}
        for j in range(i,len(turns)):
            t=turns[j]
            if t['start']>=w['end']:break
            if t['end']>w['start']:
                if t['speaker'] not in labels:labels.append(t['speaker'])
                held[t['speaker']]=held.get(t['speaker'],0)+min(w['end'],t['end'])-max(w['start'],t['start'])
        # A word that only clips the edge of a neighbouring turn belongs to the speaker
        # who holds most of it. Two speakers who both cover the word stay an overlap.
        length=w['end']-w['start']
        ranked=sorted(held.values(),reverse=True)
        clear=len(ranked)==1 or (ranked and ranked[0]>=.7*length and ranked[1]<=.3*length)
        out.append({**w,'speaker':max(labels,key=held.get) if clear else None,'candidates':labels})
    return out
