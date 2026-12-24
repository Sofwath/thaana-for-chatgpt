"""Real encoded PDF fixtures, generated in memory. PyMuPDF is a test-only producer."""
from pathlib import Path
import io
import os
import unittest
from unittest.mock import patch

import pymupdf
from fastapi.testclient import TestClient
from PIL import Image

from companion import server

FONT = Path(__file__).resolve().parents[1] / 'fonts'
SAMPLES = ('ދިވެހި','ދިވެހި ރާއްޖެ','ދޯނިއަކީ ކޮބާ؟','މަސްހުނިއަކީ ކޮބާ؟','ހެލޯ 123','Test number 42')

def document(*texts):
    with pymupdf.open() as doc:
        for text in texts:
            page=doc.new_page()
            if text is None:
                continue
            if text=='scan':
                b=io.BytesIO()
                Image.new('RGB',(100,140),'white').save(b,format='PNG')
                page.insert_image(page.rect,stream=b.getvalue())
                text='Page 1'
            page.insert_htmlbox(page.rect,'<p dir="rtl">'+text+'</p>',
                css='@font-face {font-family:Thaana;src:url(NotoSansThaana-Regular.ttf);} * {font-family:Thaana;font-size:20pt;}',
                archive=pymupdf.Archive(str(FONT)))
        return doc.tobytes()

class PDFRegression(unittest.TestCase):
    def setUp(self):
        env=patch.dict(os.environ,{'THAANA_VISION':''})
        env.start()
        self.addCleanup(env.stop)

    def test_exact_unicode(self):
        for text in SAMPLES:
            with self.subTest(text=text):
                self.assertEqual(server.pdf_text(document(text)),{'text':text})

    def test_multiple_pages(self):
        self.assertEqual(server.pdf_text(document(*SAMPLES))['text'],'\n\n'.join(SAMPLES))

    def test_unsafe_layers(self):
        for bad in ['ިހެވިދ','ހިވ\nެ\nދި','ހަަ','ހލމނ','(cid:47)','\ufffd','\ue001',' ']:
            with self.subTest(text=bad):
                self.assertFalse(server.readable(bad))
        self.assertTrue(server.readable('މަންމަ އަދި އަނގަ'))

    def test_header_on_scanned_page(self):
        data=document('scan')
        with self.assertRaises(server.HTTPException) as error:
            server.pdf_text(data)
        self.assertEqual(error.exception.status_code,424)
        with patch.dict(os.environ,{'THAANA_VISION':'fixture'}), patch.object(server,'ocr',return_value={'text':SAMPLES[1]}) as model:
            self.assertEqual(server.pdf_text(data),{'text':SAMPLES[1],'ocrPages':[1]})
            model.assert_called_once()

    def test_damaged_text_layer_retries_ocr_per_page(self):
        data=document('Test number 42','(cid:39)')
        with patch.dict(os.environ,{'THAANA_VISION':'fixture'}), patch.object(server,'ocr',return_value={'text':SAMPLES[2]}) as model:
            self.assertEqual(server.pdf_text(data),{'text':'Test number 42\n\n'+SAMPLES[2],'ocrPages':[2]})
            model.assert_called_once()

    def test_failed_ocr_does_not_return_partial_text_or_record_success(self):
        key='a'*42
        with patch.dict(os.environ,{'THAANA_VISION':'fixture'}), patch.object(server,'members',{'pdf-test':{'key':key,'allow':['pdf']}}), patch.object(server,'ocr',return_value={'text':'ިހެވިދ'}):
            client=TestClient(server.app)
            r=client.post('/v1/pdf',headers={'Authorization':'Bearer '+key},content=document('Test number 42',None))
            self.assertEqual(r.status_code,422)
            self.assertNotIn('text',r.json())
            self.assertEqual(server.usage['pdf-test','pdf'],0)

    def test_bad_file_and_page_limit(self):
        for data in [b'not a PDF',document(*([None]*21))]:
            with self.assertRaises(ValueError):
                server.pdf_text(data)
