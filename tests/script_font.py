"""Fetch the two pinned font files for the historical script preview."""
import hashlib
from pathlib import Path
from urllib.request import urlopen
folder=Path(__file__).resolve().parents[1]/'fonts'
for name,target,digest in [
    ('NotoSerifDivesAkuru-Regular.ttf','NotoSerifDivesAkuru-Regular.ttf','8b6753cdf9e4703af44f7f196994912f6fa683a176d45b49d4c8624030d544dd'),
    ('OFL.txt','Dives-OFL.txt','6e876fdd3f09f2b80d70545636e003a2d0acf844c787ed194b703a22455943c8')]:
    path=folder/target
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest()==digest:continue
    data=urlopen('https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifdivesakuru/'+name,timeout=60).read()
    if hashlib.sha256(data).hexdigest()!=digest:raise ValueError(name)
    path.write_bytes(data)
