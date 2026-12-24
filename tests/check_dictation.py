"""Exercise the actual ONNX model with the public demo's spoken passage, offline."""
from test_extension import ExtensionIntegration as Case
from playwright.sync_api import expect
from pathlib import Path
import subprocess, tempfile, imageio_ffmpeg, re
root = Path(__file__).resolve().parents[1]
Case.setUpClass()
try:
    page = Case.context.new_page()
    page.on('console', lambda m: print(m.text[:180]))
    page.on('pageerror', lambda e: print(str(e)[:180]))
    Case.context.set_offline(True)
    page.goto(f'chrome-extension://{Case.extension_id}/studio.html')
    page.click('#dictation summary')
    page.fill('#source', 'ސަލާމް')
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp)/'demo.wav'
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-ss','47','-i',
                        str(root/'docs/Thaana-Dhivehi-Showcase.mp4'),'-t','9.4','-ar','16000','-ac','1',str(wav)],check=True)
        page.set_input_files('#dictFile',wav)
        page.wait_for_function("!document.querySelector('#dictReview').hidden || !document.querySelector('#dictRecord').hidden", timeout=100000)
        print('STATUS',page.inner_text('#dictStatus'))
        result = page.input_value('#dictText')
        print('RECOGNIZED',result,flush=True)
        assert not Case.network, Case.network
        assert page.input_value('#source') == 'ސަލާމް'
        bare = re.sub('[ަ-ް]', '', result)
        assert 'ދނ' in bare and 'ދވހ' in bare and len(bare)>22, bare
        page.click('#dictAdd')
        expect(page.locator('#source')).to_have_value('ސަލާމް '+result)
finally:
    Case.tearDownClass()
