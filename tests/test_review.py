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

if __name__=='__main__':unittest.main()
