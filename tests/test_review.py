"""Regressions from the independent review. Run: python -m unittest tests.test_review"""
import sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'python'))
from thaana_core.catalog import read
from thaana_core.meeting import subtitles

XLF='''<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2"><file><body>
<trans-unit id="done"><source>Save</source><target>ރައްކާކުރޭ</target></trans-unit>
<trans-unit id="none"><source>English</source></trans-unit>
<trans-unit id="todo"><source>Open</source><target state="needs-translation">Open</target></trans-unit>
</body></file></xliff>'''

class Review(unittest.TestCase):
    def test_untranslated_xliff_units_are_empty(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'a.xlf'
            p.write_text(XLF,encoding='utf8')
            self.assertEqual(read(p),{'done':'ރައްކާކުރޭ','none':'','todo':''})

    def test_subtitle_text_is_not_html_in_subrip(self):
        rows=[dict(start=0,end=1,name="Aishath O'Brien",text='R&D "quote" <b> a --> b')]
        srt,vtt=subtitles(rows,'srt'),subtitles(rows,'vtt')
        self.assertIn('Aishath O\'Brien — R&D "quote" <b> a → b',srt)
        self.assertIn('Aishath O\'Brien — R&amp;D "quote" &lt;b&gt; a → b',vtt)
        for out in (srt,vtt):self.assertEqual(out.count('-->'),1)



class Speakers(unittest.TestCase):
    def test_boundary_word_goes_to_the_speaker_who_holds_it(self):
        from thaana_core.speakers import assign
        turns=[dict(start=0,end=2,speaker='S1'),dict(start=2,end=4,speaker='S2')]
        words=[dict(start=.5,end=1,text='a'),dict(start=1.95,end=2.4,text='b'),dict(start=3,end=3.5,text='c')]
        out=assign(words,turns)
        self.assertEqual([w['speaker'] for w in out],['S1','S2','S2'])
        self.assertEqual(out[1]['candidates'],['S1','S2'])

    def test_real_overlap_and_gaps_are_kept(self):
        from thaana_core.speakers import assign
        words=[dict(start=i,end=i+1,text='x') for i in range(4)]
        out=assign(words,[dict(start=0,end=2,speaker='S1'),dict(start=1,end=3,speaker='S2')])
        self.assertEqual([w['speaker'] for w in out],['S1',None,'S2',None])
        blip=assign([dict(start=4,end=5,text='x')],[dict(start=0,end=10,speaker='S1'),dict(start=4.4,end=4.45,speaker='S2')])
        self.assertEqual(blip[0]['speaker'],'S1')
        half=assign([dict(start=0,end=1,text='x')],[dict(start=0,end=.5,speaker='S1'),dict(start=.5,end=1,speaker='S2')])
        self.assertIsNone(half[0]['speaker'])

if __name__=='__main__':unittest.main()


class Placeholders(unittest.TestCase):
    def test_common_forms_are_compared(self):
        from thaana_core.catalog import audit
        kinds=lambda s,t:[k for _,k in audit({'k':s},{'k':t})]
        for source in ('%ld files','%(name)s left','{} left','{0:.2f} MVR','%5.1f%%','%lu bytes','{name!r}'):
            self.assertEqual(kinds(source,'ފައިލް'),['placeholders'],source)
            self.assertEqual(kinds(source,'ފައިލް '+source.split()[0]),[],source)
        self.assertEqual(kinds('Costs $5 today','އަގަކީ 5 ޑޮލަރު'),[])
        self.assertEqual(kinds('50% done','50% ނިމިއްޖެ'),[])
        plural='{count, plural, one {{count} file} other {{count} files}}'
        self.assertEqual(kinds(plural,'{count, plural, other {{count} ފައިލް}}'),[])
        self.assertEqual(kinds(plural,'{count} ފައިލް'),['placeholders'])
        self.assertEqual(kinds(plural,'{total, plural, other {{total} ފައިލް}}'),['placeholders'])


class CatalogFiles(unittest.TestCase):
    def test_line_endings_survive_and_bad_xml_is_refused(self):
        from thaana_core.catalog import dump
        messages={'note':'ފުރަތަމަ\r\nދެވަނަ','plain':'އެއް\nދޭއް'}
        with tempfile.TemporaryDirectory() as tmp:
            for ext in ('.csv','.tsv','.xlf','.json','.strings'):
                path=Path(tmp)/('m'+ext)
                path.write_bytes(dump(messages,ext).encode('utf8'))
                self.assertEqual(read(path),messages,ext)
            path=Path(tmp)/'ios.strings'
            path.write_bytes('"save" = "ރައްކާކުރޭ";\n'.encode('utf-16'))
            self.assertEqual(read(path),{'save':'ރައްކާކުރޭ'})
        for ext in ('.xlf','.xml'):
            with self.assertRaises(ValueError):dump({'k':'a\x0bb'},ext)


class Documents(unittest.TestCase):
    def test_compare_sees_line_endings_and_stays_fast(self):
        import time
        from thaana_core.documents import compare
        self.assertEqual(len(compare('a\r\nb','a\nb')),1)
        self.assertEqual(len(compare('a','a\n')),1)
        self.assertEqual(compare('ދިވެހި\n123','ދިވެހި\n123'),[])
        self.assertEqual(compare('ދިވހި\n123','ދިވެހި\n123')[0]['added'],['ދިވެހި'])
        began=time.monotonic()
        self.assertTrue(compare('a\n'*2000,'a\nb\n'*1000))
        self.assertLess(time.monotonic()-began,5)

    def test_a_blank_page_stays_an_image(self):
        try:import pymupdf as pdf
        except ImportError:self.skipTest('pymupdf not installed')
        from thaana_core.documents import searchable
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'scan.pdf'
            with pdf.open() as doc:
                doc.new_page(width=200,height=100);doc.new_page(width=200,height=100)
                doc.save(source)
            line=dict(text='ދިވެހި ރާއްޖެ',bbox=dict(x0=20,y0=20,x1=180,y1=50))
            pages=[dict(page=1,width=200,height=100,lines=[line]),dict(page=2,width=200,height=100,lines=[])]
            searchable(source,pages,Path(tmp)/'out.pdf')
            with pdf.open(Path(tmp)/'out.pdf') as out:
                self.assertEqual(len(out),2)
                self.assertEqual(out[0].get_text().strip(),line['text'])
                self.assertGreater(out[0].search_for('ދިވެހި')[0].x0,100)
                self.assertLess(out[0].search_for('ރާއްޖެ')[0].x1,100)
            for bad in ({'page':1,'width':200,'height':100},{'page':1,'width':200,'height':100,'lines':[{'text':'a','bbox':'x'}]}):
                with self.assertRaises(ValueError):searchable(source,[bad,pages[1]],Path(tmp)/'bad.pdf')


class AgentMedia(unittest.TestCase):
    def setUp(self):
        try:import pymupdf
        except ImportError:self.skipTest('pymupdf not installed')

    def test_a_slow_page_stops_at_the_deadline(self):
        import time,zlib
        from thaana_core.media_agent import render,SLOW
        body=zlib.compress(b'0 0 m 600 800 l 0 800 l 300 0 l h f*\n'*400000)
        parts=[b'<</Type/Catalog/Pages 2 0 R>>',b'<</Type/Pages/Kids[3 0 R]/Count 1>>',
               b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R>>',
               b'<</Length %d/Filter/FlateDecode>>stream\n'%len(body)+body+b'\nendstream']
        pdf=b'%PDF-1.4\n'+b''.join(b'%d 0 obj\n'%(i+1)+p+b'\nendobj\n' for i,p in enumerate(parts))+b'trailer<</Root 1 0 R/Size 5>>\n%%EOF'
        self.assertLess(len(pdf),100000)
        with tempfile.TemporaryDirectory() as tmp:
            began=time.monotonic()
            with self.assertRaisesRegex(ValueError,SLOW):render(pdf,tmp,timeout=2)
            self.assertLess(time.monotonic()-began,10)

    def test_pages_render_in_order_and_jpeg_pages_are_smaller(self):
        import pymupdf as pdf,random
        from thaana_core.media_agent import render
        from thaana_core.documents import searchable
        with tempfile.TemporaryDirectory() as tmp:
            random.seed(7)
            # Paper grain, as a scanner produces: costly to store losslessly, cheap as JPEG.
            noise=pdf.Pixmap(pdf.csGRAY,400,560,bytes(205+random.randrange(40) for _ in range(400*560)),False)
            with pdf.open() as doc:
                for _ in range(2):doc.new_page(width=400,height=560).insert_image(pdf.Rect(0,0,400,560),pixmap=noise)
                data=doc.tobytes()
            source,files=render(data,tmp)
            self.assertEqual([f.name for f in files],['1.png','2.png'])
            pages=[dict(page=i,width=400,height=560,lines=[]) for i in (1,2)]
            searchable(source,pages,Path(tmp)/'png.pdf')
            searchable(source,pages,Path(tmp)/'jpg.pdf',jpeg=80)
            self.assertLess((Path(tmp)/'jpg.pdf').stat().st_size,(Path(tmp)/'png.pdf').stat().st_size)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError,'one to three'):
                with pdf.open() as doc:
                    for _ in range(4):doc.new_page()
                    render(doc.tobytes(),tmp)
