"""Print one JSON array per input sentence. Never publish the intermediate files."""
import bz2,hashlib,json,sys,re
from pathlib import Path
p=Path(sys.argv[1])
digest=hashlib.sha256(p.read_bytes()).hexdigest()
if digest=='8548c8822171ae4c8571337d8cb68b3458db7de77de69aa4857f7860441f2bd7':
    texts=(line.split('\t',2)[2] for line in bz2.open(p,'rt',encoding='utf8'))
elif digest=='ebea5ba986f05ccd91212cb62d994c4373584f6801576ac9023e3685bf24669c':
    import pyarrow.parquet as pq
    texts=pq.read_table(p,columns=['dv_story'])['dv_story'].to_pylist()[::14]
else:
    raise ValueError('Unexpected dataset revision')
seen=set()
for text in texts:
    if not text:continue
    for sentence in re.split('[.!؟?\n]',text):
        words=re.findall('[ހ-ޱ]+',sentence)
        if words and tuple(words) not in seen:
            seen.add(tuple(words))
            print(json.dumps(words,ensure_ascii=False))
