"""Rebuild the packaged runtime. No third-party scripts run during installation."""
import base64, hashlib, io, tarfile, urllib.request
from pathlib import Path

target = Path(__file__).resolve().parents[1] / 'voice'
url = 'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.22.0.tgz'
digest = 'Ud/+EBo6mhuaQWt/OjaOk0iNWjXqJoeeMFr6xQEERZdIZH2OWpGzuujz7lfuOBjUa6TEE/sc4nb7Da5dNL34fg=='
with urllib.request.urlopen(url, timeout=90) as response:
    data = response.read()
if hashlib.sha512(data).digest() != base64.b64decode(digest):
    raise SystemExit('Wrong ONNX Runtime archive')
with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as archive:
    for name in ['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']:
        (target / name).write_bytes(archive.extractfile('package/dist/' + name).read())
