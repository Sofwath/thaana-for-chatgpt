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
        expect(page.locator('#dictReview')).to_be_visible(timeout=100000)
        print('STATUS',page.inner_text('#dictStatus'))
        result = page.input_value('#dictText')
        print('RECOGNIZED',result,flush=True)
        assert not Case.network, Case.network
        assert page.input_value('#source') == 'ސަލާމް'
        bare = re.sub('[ަ-ް]', '', result)
        assert 'ދނ' in bare and 'ދވހ' in bare and len(bare)>22, bare
        page.click('#dictAdd')
        expect(page.locator('#source')).to_have_value('ސަލާމް '+result)

        # Exercise Chromium's actual MediaRecorder/Opus path using the same public
        # passage as the microphone source. No hardware microphone is opened.
        import base64
        page.evaluate("""async encoded => {
          const context = new AudioContext();
          await context.resume();
          const sound = await context.decodeAudioData(Uint8Array.from(atob(encoded), c=>c.charCodeAt(0)).buffer);
          const sink = context.createMediaStreamDestination();
          const source = context.createBufferSource();
          source.buffer = sound;
          source.connect(sink);
          window.sampleTrack = sink.stream.getAudioTracks()[0];
          navigator.mediaDevices.getUserMedia = async () => {
            source.start(context.currentTime + 0.15);
            return sink.stream;
          };
        }""", base64.b64encode(wav.read_bytes()).decode())
        page.click('#dictRecord')
        expect(page.locator('#dictRecord')).to_have_attribute('aria-pressed','true')
        page.wait_for_timeout(9900)
        page.click('#dictRecord')
        assert page.evaluate('sampleTrack.readyState') == 'ended'
        expect(page.locator('#dictReview')).to_be_visible(timeout=100000)
        mic = page.input_value('#dictText')
        print('RECORDED',mic,flush=True)
        assert 'ދވހ' in re.sub('[ަ-ް]', '', mic)
        captions=Case.context.new_page()
        captions.goto(f"chrome-extension://{Case.extension_id}/toolkit.html")
        captions.set_input_files("#file",wav)
        expect(captions.locator("#note")).to_contain_text("Review",timeout=100000)
        assert "ދވހ" in re.sub("[ަ-ް]", "", captions.input_value("#captions"))
        page.click('#dictDiscard')
        expect(page.locator('#source')).to_have_value('ސަލާމް '+result)
        assert not Case.network, Case.network

finally:
    Case.tearDownClass()
