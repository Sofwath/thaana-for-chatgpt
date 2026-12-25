"""Run against the installed wheel. No external models required."""
from concurrent.futures import ThreadPoolExecutor
from thaana_core.worker import Worker

worker = Worker()
try:
    def convert(text):
        return worker.request([['keyboardText', text]])[0]

    assert convert('divehi') == 'ދިވެހި'
    proc = worker.process
    lines = [f'ތާނަ {i}\n📌' for i in range(64)]
    with ThreadPoolExecutor(max_workers=8) as pool:
        assert list(pool.map(convert,lines)) == lines
    assert worker.process is proc
    for rows in [[['constructor']], [['glossary']], [['keyboardText','d']]*501]:
        try:
            worker.request(rows)
        except ValueError:
            pass
        else:
            raise AssertionError('Unapproved operation')
    assert convert('divehi') == 'ދިވެހި'
    worker.process.kill()
    worker.process.wait()
    assert convert('divehi') == 'ދިވެހި'
    worker.close()
    worker.timeout = 0
    try:
        convert('divehi')
    except TimeoutError:
        assert worker.process is None
    else:
        raise AssertionError('Missed worker deadline')
    worker.timeout = 30
    assert convert('divehi') == 'ދިވެހި'
finally:
    worker.close()
print('Worker isolation, concurrent framing, invalid calls, crash and deadline recovery passed')
