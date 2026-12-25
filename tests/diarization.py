"""Optional smoke test. Pass local WAV, segmentation ONNX and embedding ONNX."""
import sys,hashlib
from pathlib import Path
from thaana_core.speakers import diarize
clip,seg,emb=sys.argv[1:]
assert hashlib.sha256(Path(clip).read_bytes()).hexdigest()=='bedf036caed208386c67b4ef4b11f83d74dd0d420b102163a1c33cd09cde7010'
for count in (None,4):
    turns=diarize(clip,seg,emb,count)
    speakers={t['speaker'] for t in turns}
    print('Requested',count,'observed',len(speakers),'turns',len(turns))
    assert turns and all(0<=t['start']<t['end']<=56.861 for t in turns)
    if count:assert len(speakers)==count
