"""Local Unicode helpers and JSON bridge to the bundled Node SDK."""
import json,re,subprocess
from pathlib import Path
def strip_fili(text):
    return re.sub('[ަ-ް]','',text)
def normalize_digits(text):
    return re.sub('[٠-٩۰-۹]',lambda m:str(ord(m[0])&15),text)
def batch(requests):
    """One Node invocation per list. Each row is [method, ...arguments]."""
    proc=subprocess.run(['node',str(Path(__file__).with_name('bridge.cjs'))],
        input=json.dumps(requests).encode(),capture_output=True,timeout=30)
    if proc.returncode:
        raise ValueError('Invalid toolkit call or unavailable engine')
    return json.loads(proc.stdout)
def call(method,*args):
    return batch([[method,*args]])[0]
