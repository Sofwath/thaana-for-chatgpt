"""Compile the frozen Fili word and transition counts with Python 3.12."""
import argparse
import hashlib
import json
import lzma
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'counts.tsv.xz'
MODEL = ROOT / 'model.json.gz'
SOURCE_SHA = '79280d4b013700ff0f5311db1d7f1b4dfdc5fadc8c9371daa6285abfbadaf618'
MODEL_SHA = 'ca52559cebe60b5fa43a9704caccdb714df1c8175afd1d0bb85a6ac27d61bcc9'


def compile_model():
    if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_SHA:
        raise ValueError('Unexpected Fili count snapshot')
    words, frequencies = [''], [0]
    with lzma.open(SOURCE, 'rt', encoding='utf-8') as rows:
        for row in rows:
            word, count, *_ = row.split('\t', 2)
            words.append(word)
            frequencies.append(int(count))
        ids = {word: i for i, word in enumerate(words)}
        # Index zero is reserved for unknown words. Binary search in engine.js
        # requires each source word's transitions in ascending target ID order.
        offsets, targets, counts = [0, 0], [], []
        rows.seek(0)
        for row in rows:
            edges = []
            for entry in row.split('\t')[2:]:
                target, count = entry.rsplit(':', 1)
                edges.append((ids[target], int(count)))
            for target, count in sorted(edges):
                targets.append(target)
                counts.append(count)
            offsets.append(len(targets))
    data = [words, frequencies, offsets, targets, counts]
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
    # Gzip with zero timestamp and fixed OS byte across platforms.
    packed = bytearray(zlib.compress(raw, level=6, wbits=31))
    packed[9] = 3
    if hashlib.sha256(packed).hexdigest() != MODEL_SHA:
        raise ValueError(f'Unexpected model digest with zlib {zlib.ZLIB_RUNTIME_VERSION}')
    return packed


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='compare without writing')
    args = parser.parse_args()
    model = compile_model()
    if args.check:
        if MODEL.read_bytes() != model:
            raise SystemExit('Fili model differs from the compiled counts')
    else:
        MODEL.write_bytes(model)
    print(MODEL_SHA, MODEL.name)
