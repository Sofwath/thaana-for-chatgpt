from pathlib import Path
import shutil,sys,subprocess,tempfile,zipfile
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/'package'
    shutil.copytree('python',p,ignore=shutil.ignore_patterns('__pycache__'))
    with zipfile.ZipFile('Thaana-Core-1.0.0-rc3.zip') as z:
        for f in ['index.cjs','LICENSE','API.md','DATA.md','JTK-LICENSE.md','Javaabu-LICENSE.md','THIRD_PARTY_NOTICES.md','fili/model.json.gz','fili/NOTICE.md','smart/CMU-LICENSE.txt']:
            dest=p/'thaana_core'/f
            dest.parent.mkdir(exist_ok=True)
            dest.write_bytes(z.read('thaana-core/'+f))
    subprocess.run([sys.executable,'-m','pip','wheel','--no-deps','--no-build-isolation','-w','.',str(p)],check=True)
    target=Path(d)/'install'
    subprocess.run([sys.executable,'-m','pip','install','--no-index','--target',str(target),str(next(Path('.').glob('thaana_core-1.0.0rc3-*.whl')))],check=True)
    sys.path.insert(0,str(target))
    from thaana_core import call,batch,strip_fili,normalize_digits
    from thaana_core.recovery import recover_document
    assert call('restoreFili','ދވހ ރއޖ')=='ދިވެހި ރާއްޖެ'
    assert batch([['stripFili','ދި'],['normalizeDigits','١']])==[strip_fili('ދި'),normalize_digits('١')]
    try:call('constructor','bad')
    except ValueError:pass
    else:raise AssertionError()
    with zipfile.ZipFile(p/'test.docx','w') as z:
        z.writestr('word/document.xml','<r xmlns="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><rPr><rFonts w:ascii="Test"/></rPr><t>ihevid</t></r>')
    assert recover_document(p/'test.docx','Test','visual')[0]['value']=='ދިވެހި'
    assert not recover_document(p/'test.docx','Other','visual')
    import pymupdf
    with pymupdf.open() as doc:
        doc.new_page().insert_text((50,50),'ihevid')
        doc.save(p/'test.pdf')
    assert recover_document(p/'test.pdf','Helvetica','visual')[0]['value']=='ދިވެހި'
    import io,json
    from thaana_core.__main__ import Handler
    from types import SimpleNamespace
    class TestSocket:
        def __init__(self,origin):
            data=json.dumps({'method':'keyboardText','text':'divehi'}).encode()
            self.payload=f'POST /v1/text HTTP/1.0\r\nHost: 127.0.0.1:48722\r\n{origin}Content-Type: application/json\r\nContent-Length: {len(data)}\r\n\r\n'.encode()+data
            self.result=b''
        def makefile(self,*a):return io.BytesIO(self.payload)
        def sendall(self,data):self.result+=bytes(data)
    for origin in ['','Origin: https://example.net\r\n']:
        req=TestSocket(origin)
        Handler(req,('127.0.0.1',1000),SimpleNamespace(server_port=48722))
        if origin:assert b'403 Forbidden' in req.result
        else:assert json.loads(req.result.split(b'\r\n\r\n')[1])['result']=='ދިވެހި'
