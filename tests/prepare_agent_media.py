"""CI only. Extract the tested media bundle and a short fixture from the public demo."""
import subprocess
import sys
import zipfile
from pathlib import Path
import imageio_ffmpeg

target=Path(sys.argv[1])
target.mkdir(exist_ok=True)
with zipfile.ZipFile('Thaana-Media-1.0.0-rc7.zip') as bundle:
    bundle.extractall(target)
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-ss','47',
                '-i','docs/Thaana-Dhivehi-Showcase.mp4','-t','9.4','-ar','16000','-ac','1',
                str(target/'sample.wav')],check=True)
