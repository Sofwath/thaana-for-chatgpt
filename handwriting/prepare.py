"""Prepare line pairs and split by source image before training."""
import hashlib,io,sys,json,unicodedata
from pathlib import Path
import pyarrow.parquet as pq
import numpy as np
from PIL import Image,ImageOps
from scipy.ndimage import gaussian_filter1d
def lines(image,n):
    a=np.asarray(image)
    if np.median(a)<128:image=ImageOps.invert(image)
    image=ImageOps.autocontrast(image,cutoff=1)
    ink=gaussian_filter1d((np.asarray(image)<150).sum(axis=1).astype(float),1.6)
    h=image.height/n
    cuts=[0]
    for i in range(1,n):
        lo,hi=round(h*(i-.30)),round(h*(i+.30))
        if hi<=lo:return []
        costs=ink[lo:hi]+ink.max()*.15*((np.arange(lo,hi)-i*h)/(.30*h))**2
        cuts.append(lo+int(costs.argmin()))
    cuts.append(image.height)
    return [ImageOps.expand(image.crop((0,a,image.width,b)),border=8,fill=255) for a,b in zip(cuts,cuts[1:])]
if __name__=='__main__':
    source=Path(sys.argv[1])
    assert hashlib.sha256(source.read_bytes()).hexdigest()=='d448cfaed527b27998e52ae0c625bf1019876578f35ceff5491f61c1198b97db'
    for i,row in enumerate(pq.read_table(source).to_pylist()):
        truth=[s.strip() for s in row['text'].splitlines() if s.strip()]
        if not truth:continue
        image=Image.open(io.BytesIO(row['image']['bytes'])).convert('L')
        folder=Path('test' if i%5==0 else 'train')
        folder.mkdir(exist_ok=True)
        for j,(im,s) in enumerate(zip(lines(image,len(truth)),truth)):
            if len(s)<4 or im.width<100:continue
            name=folder/f'{i:03}-{j}'
            im.save(str(name)+'.png')
            Path(str(name)+'.gt.txt').write_text(s+'\n')
            Path(str(name)+'.box').write_text(''.join(f'{ch} 0 0 {im.width} {im.height} 0\n' for ch in " ".join(s.replace("،",",").split())[::-1]+'\t'))
