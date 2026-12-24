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
