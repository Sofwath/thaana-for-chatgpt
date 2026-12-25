"""Preview legacy ASCII spans in reading order. Never rewrites a document."""
from . import batch
def recover_document(path,font,order):
    from pathlib import Path
    if not font.strip() or order not in ('logical','visual'):raise ValueError('Specify font and order')
    spans=[]
    def add(index,name,text):
        if name.split('+')[-1].casefold()==font.casefold() and text and text.isascii():
            spans.append(dict(index=index,font=name,raw=text))
    if Path(path).suffix.lower()=='.docx':
        from zipfile import ZipFile
        from xml.etree import ElementTree as ET
        w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
        with ZipFile(path) as z:
            if z.getinfo('word/document.xml').file_size>16000000:raise ValueError('Document too large')
            xml=ET.fromstring(z.read('word/document.xml'))
        for i,r in enumerate(xml.iter(w+'r')):
            f=r.find(w+'rPr/'+w+'rFonts')
            if f is not None:add(i,f.get(w+'ascii',''),''.join(n.text or '' for n in r.findall(w+'t')))
    elif Path(path).suffix.lower()=='.pdf':
        import pymupdf
        with pymupdf.open(path) as doc:
            for p in doc:
                for block in p.get_text('dict',flags=0)['blocks']:
                    for line in block.get('lines',[]):
                        for s in line['spans']:add(p.number,s['font'],s['text'])
    else:raise ValueError('Expected DOCX or PDF')
    for start in range(0,len(spans),500):
        group=spans[start:start+500]
        for item,result in zip(group,batch([['recoverLegacy',s['raw'],order] for s in group])):
            item.update(result)
    return spans
