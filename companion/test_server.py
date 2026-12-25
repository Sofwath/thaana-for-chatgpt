import io
import unittest
import zipfile
from unittest.mock import patch
from fastapi.testclient import TestClient
from PIL import Image
from pptx import Presentation
from companion import server

class Companion(unittest.TestCase):
    def setUp(self):
        self.client=TestClient(server.app)
        self.key='X'*42
        self.members=patch.object(server,'members',{'editor':{'key':self.key,'allow':['slides','ocr']}})
        self.members.start()
        self.addCleanup(self.members.stop)
        self.client.headers.update({'Authorization':'Bearer '+self.key})
        server.usage.clear()

    def test_voice(self):
        url='/v1/tts'
        sample='ދިވެހި'
        self.assertEqual(self.client.post(url,content=sample).status_code,403)
        server.members['editor']['allow'].append('tts')
        with patch.dict(server.os.environ,THAANA_TTS=''):
            self.assertEqual(self.client.post(url,content=sample).status_code,503)
        with patch.dict(server.os.environ,THAANA_TTS='local'):
            for text in ['English', 'ދ'*401]:
                self.assertEqual(self.client.post(url,content=text).status_code,422)
            with patch('companion.voice.render',return_value=b'fixture') as render:
                result=self.client.post(url,content=sample)
                render.assert_called_once_with('local',sample)
                self.assertEqual(result.headers['content-type'],'audio/wav')
                self.assertEqual(result.content,b'fixture')
            self.assertEqual(server.usage['editor','tts'],1)

    def test_body_is_counted_not_trusted(self):
        # A short declared length with a chunked body must not pass the size limit.
        def body():
            for _ in range(40):yield b'x'*4096
        with patch.object(server,'process',return_value={}) as process:
            r=self.client.post('/v1/slides',content=body(),headers={'Content-Length':'10'})
            self.assertEqual(r.status_code,413)
            r=self.client.post('/v1/slides',content=body())
            self.assertEqual(r.status_code,413)
            process.assert_not_called()

    def test_invalid_key(self):
        self.assertEqual(self.client.get('/v1/status',headers={'Authorization':'Bearer invalid'}).status_code,401)

    def test_permissions(self):
        self.assertEqual(self.client.post('/v1/video',content='demo').status_code,403)
        self.assertEqual(set(self.client.get('/v1/status').json()['tools']),{'slides','ocr'})

    def test_slides(self):
        r=self.client.post('/v1/slides',content='ދިވެހި\nރާއްޖެ\n\nHello\n123')
        self.assertEqual(r.status_code,200)
        deck=Presentation(io.BytesIO(r.content))
        self.assertEqual(len(deck.slides),2)
        self.assertEqual(deck.slides[0].shapes[0].text,'ދިވެހި')
        self.assertEqual(deck.slides[1].shapes[0].text,'Hello')
        with zipfile.ZipFile(io.BytesIO(r.content)) as z:
            self.assertIn(b'rtl="1"',z.read('ppt/slides/slide1.xml'))
        self.assertEqual(self.client.get('/v1/status').json()['completed']['slides'],1)

    def test_limits(self):
        self.assertEqual(self.client.post('/v1/slides',content='a'*66).status_code,422)
        self.assertEqual(self.client.post('/v1/slides',content='a'*70000).status_code,413)
        self.assertEqual(self.client.get('/v1/status').json()['completed']['slides'],0)

    def test_speakers(self):
        rows=server.label_segments([dict(start=.3,end=1.8,text='ދިވެހި'),dict(start=2,end=3,text='Hi')],
                                   [(0,700,'A'),(700,1900,'B')])
        self.assertEqual(rows['segments'],[dict(start=300,end=1800,text='B: ދިވެހި'),dict(start=2000,end=3000,text='Hi')])

    @patch.dict('os.environ',{'THAANA_VISION':'local-scan'})
    @patch('companion.server.httpx.post')
    def test_scan_adapter(self,post):
        post.return_value.json.return_value={'response':'ދިވެހި'}
        buf=io.BytesIO()
        Image.new('RGB',(24,24)).save(buf,'PNG')
        result=self.client.post('/v1/ocr',content=buf.getvalue())
        self.assertEqual(result.json()['text'],'ދިވެހި')
        self.assertEqual(post.call_args.args[0],'http://127.0.0.1:11434/api/generate')
        self.assertEqual(len(post.call_args.kwargs['json']['images']),1)

    def test_models_disabled(self):
        with patch.dict('os.environ',{},clear=True):
            self.assertEqual(self.client.post('/v1/ocr',content=b'file').status_code,503)

    def test_pdf_layer_and_scan_fallback(self):
        import pypdfium2 as pdf
        from companion.server import pdf_text
        doc=pdf.PdfDocument.new()
        doc.new_page(320,240)
        b=io.BytesIO()
        doc.save(b)
        doc.close()
        with patch.dict('os.environ',{'THAANA_VISION':'local'}), patch.object(server,'ocr',return_value={'text':'ދިވެހި'}) as read:
            self.assertEqual(pdf_text(b.getvalue()),{'text':'ދިވެހި','ocrPages':[1]})
            self.assertTrue(read.call_args.args[0].startswith(b'\x89PNG'))
        with patch.dict('os.environ',{},clear=True):
            with self.assertRaises(server.HTTPException) as error:
                pdf_text(b.getvalue())
            self.assertEqual(error.exception.status_code,424)

    def test_pdf_embedded_text(self):
        from companion.server import pdf_text
        # Minimal PDF with a real embedded text layer and a standard font.
        objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
                 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
                 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
        stream='BT /F1 18 Tf 50 200 Td (Test 42) Tj ET'
        objects.append(f'<< /Length {len(stream)} >>\nstream\n{stream}\nendstream')
        data='%PDF-1.4\n'
        offsets=[]
        for i,obj in enumerate(objects,1):
            offsets.append(len(data))
            data+=f'{i} 0 obj\n{obj}\nendobj\n'
        xref=len(data)
        data+='xref\n0 6\n0000000000 65535 f \n'+''.join(f'{x:010} 00000 n \n' for x in offsets)
        data+=f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF'
        self.assertEqual(pdf_text(data.encode()),{'text':'Test 42'})

    def test_loopback_api(self):
        """Exercise actual HTTP on CI, with no model or third-party service."""
        import socket
        import threading
        import time
        import httpx
        import uvicorn
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            host,port=sock.getsockname()
            srv=uvicorn.Server(uvicorn.Config(server.app,log_level='error',access_log=False))
            thread=threading.Thread(target=srv.run,kwargs={'sockets':[sock]},daemon=True)
            thread.start()
            try:
                for _ in range(100):
                    if srv.started:
                        break
                    time.sleep(.02)
                self.assertTrue(srv.started)
                with httpx.Client(base_url=f'http://{host}:{port}/v1/',trust_env=False) as client:
                    self.assertEqual(client.get('status').status_code,401)
                    client.headers['Authorization']='Bearer '+self.key
                    self.assertTrue(client.get('status').json()['tools']['slides'])
                    response=client.post('slides',content='ދިވެހި\nރާއްޖެ')
                    self.assertEqual(response.status_code,200)
                    self.assertEqual(Presentation(io.BytesIO(response.content)).slides[0].shapes[1].text,'ރާއްޖެ')
            finally:
                srv.should_exit=True
                thread.join(4)

    def test_status_identifies_real_success_and_missing_dependencies(self):
        with patch.dict('os.environ',{'THAANA_VISION':'fixture'}), patch.object(server.httpx,'get',side_effect=OSError()):
            states=self.client.get('/v1/status').json()['states']
            self.assertEqual(states,{'slides':'available','ocr':'configured'})
            self.client.post('/v1/slides',content='ހެލޯ')
            self.assertEqual(self.client.get('/v1/status').json()['states']['slides'],'succeeded')

    def test_empty_transcript_is_not_success(self):
        with self.assertRaises(server.HTTPException):
            server.label_segments([],[])
