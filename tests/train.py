"""Build an offline word index and pruned backoff model from Dhivehi Wikipedia."""
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import urlopen

REV = 'fddf92f9d85c8753cc8f0bb97f95ad0aa34894d4'
URL = f'https://huggingface.co/datasets/wikimedia/wikipedia/resolve/{REV}/20231101.dv/train-00000-of-00001.parquet'
WORD = re.compile(r'(?:(?:ނ(?=[ގދޑ])|[ހ-ޥޱ][ަ-ް])){2,18}')

def runs(text):
    for chunk in re.split('[^ހ-ޱ \t]+', text):
        row = []
        for w in chunk.split():
            if WORD.fullmatch(w):
                row.append(w)
            elif row:
                yield tuple(row)
                row = []
        if row:
            yield tuple(row)

def build(docs):
    freq, sources, contexts = Counter(), Counter(), defaultdict(Counter)
    seen, hold = set(), set()
    for doc in docs:
        lines = list(runs(doc['text']))
        if int(doc['id']) % 10 == 0:
            hold.update(line for line in lines if len(line)>=4)
            continue
        sources.update(set(w for line in lines for w in line))
        for line in lines:
            if len(line)>2:
                if line in seen:
                    continue
                seen.add(line)
            freq.update(line)
            for i in range(1,len(line)):
                for depth in range(1,min(3,i)+1):
                    contexts[line[i-depth:i]][line[i]] += 1
    vocab = [w for w,n in freq.most_common() if n>=3 and sources[w]>=2][:35000]
    ids = {w:i for i,w in enumerate(vocab)}
    model = {}
    for ctx,counts in contexts.items():
        if not all(w in ids for w in ctx):
            continue
        top = [ids[w] for w,n in counts.most_common(8) if n>=2 and w in ids][:5]
        if top:
            model[' '.join(str(ids[w]) for w in ctx)] = top
    test = sorted(hold-seen)
    print('articles / training types / retained forms / contexts / unseen sequences',
          len(docs),len(freq),len(ids),len(model),len(test))
    Path('corpus.js').write_text('// Dhivehi Wikipedia contributors, CC BY-SA 3.0. See THIRD_PARTY_NOTICES.md\n'
        + 'globalThis.ThaanaCorpus='+json.dumps([vocab,model],ensure_ascii=False,separators=(',',':'))+';\n')
    Path('heldout.json').write_text(json.dumps(test,ensure_ascii=False))

if __name__=='__main__':
    import pyarrow.parquet as pq
    source = Path('dv.parquet')
    if not source.exists():
        with urlopen(URL,timeout=90) as response:
            source.write_bytes(response.read())
    if hashlib.sha256(source.read_bytes()).hexdigest() != '7841f4c897d60782c44c37c6bf2df83851db458748d8f2d4f032fdac7fc3903b':
        raise ValueError('Unexpected Wikipedia snapshot')
    build(pq.read_table(source,columns=['id','text']).to_pylist())
