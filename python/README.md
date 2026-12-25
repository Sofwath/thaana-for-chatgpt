# Python and loopback API

From the repo root build the core ZIP, install setuptools and wheel and run `python tests/build_python.py` with PyMuPDF installed for the PDF test. Install the generated wheel with `python -m pip install ./thaana_core-1.0.0rc3-py3-none-any.whl`. Python 3.10+ includes everything needed for the first two functions.

```python
from thaana_core import strip_fili, normalize_digits, call, batch
print(strip_fili('ދިވެހި'), normalize_digits('٢٣'))
print(call('restoreFili','ދވހ ރއޖ'))
print(batch([['findIslands','Vaadhoo','GDh'],['keyboardText','divehi']]))
```

Install Node 20+ on PATH for call and batch. The wheel embeds the JS engine and data. Each batch starts one process with a 30 second timeout for up to 500 calls. Use API.md signatures for every function except create and glossary. Arguments and results use JSON. Invalid calls raise ValueError. Node offsets use UTF-16 code units.

For local scripts run `python -m thaana_core`. Stop with Ctrl+C. Only use on a trusted single-user computer. Other local processes can call the endpoint. No authentication, remote deployment or browser access is provided.

```sh
curl -H 'Content-Type: application/json' -d '{"method":"keyboardText","text":"divehi"}' http://127.0.0.1:48722/v1/text
```

POST accepts up to 4,096 characters and 64 KiB. Returns a JSON result field. Allowed methods are restoreFili, stripFili, transliterate, searchKey, morphology, reviewSentence, findIslands, findAtolls, validate, toLatin and keyboardText. Invalid input returns 400, forbidden host or browser origin 403, unsupported path 404, excessive size 413, wrong content type 415 and unavailable runtime 503.

## Legacy document preview

```python
from thaana_core.recovery import recover_document
for span in recover_document('archive.docx','Actual font name','visual'):
    print(span['index'],span['raw'],span['value'],span['warnings'])
```

Only use trusted documents. DOCX checks explicit ASCII fonts on main body runs. PDF needs optional PyMuPDF and an existing text layer. Check its separate terms before redistribution. Index counts runs or PDF pages from zero. Choose logical for divehi or visual for ihevid. Verify the layout with a known word. Only ASCII spans in the chosen font convert. Inherited styles, scans, glyph substitution, other keyboard layouts and split runs require manual review. Keep originals.
