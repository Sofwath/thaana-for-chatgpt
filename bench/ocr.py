"""Render controlled text fixtures and record native Tesseract output."""
from PIL import Image,ImageFont,ImageDraw
from pathlib import Path
import tempfile,subprocess,gzip,os,json,sys
os.environ['OMP_THREAD_LIMIT']='1'
with tempfile.TemporaryDirectory() as tmp:
    path=Path(tmp)
    (path/'div.traineddata').write_bytes(gzip.decompress(Path('lens/ocr/div.traineddata.gz').read_bytes()))
    for size in (20,32,48):
        font=ImageFont.truetype('fonts/NotoSansThaana-Regular.ttf',size)
        for line in Path('bench/lines.txt').read_text().splitlines():
            img=Image.new('RGB',(int(font.getlength(line))+60,size*3),'white')
            ImageDraw.Draw(img).text((30,size*1.5),line,font=font,anchor='lm',fill='black',direction='rtl')
            img.save(path/'page.png')
            def read():
                return subprocess.check_output(['tesseract',str(path/'page.png'),'stdout','--tessdata-dir',tmp,'-l','div','--psm','7']).decode().strip()
            raw=read()
            if size>20:img.resize((round(img.width*20/size),60),Image.Resampling.BICUBIC).save(path/'page.png')
            print(json.dumps([size,line,raw,read() if size>20 else raw]))
