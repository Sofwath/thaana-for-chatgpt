"""Build a conservative Roman Dhivehi word index. Run from extension root."""
from collections import Counter,defaultdict
from pathlib import Path
from urllib.request import urlopen
import hashlib,json,re,sys
import pyarrow.parquet as pq
cache=Path(sys.argv[1] if len(sys.argv)>1 else '.latin-cache')
cache.mkdir(exist_ok=True)
def asset(name,url,digest):
    path=cache/name
    if not path.exists():
        with urlopen(url,timeout=120) as r: path.write_bytes(r.read())
    if hashlib.sha256(path.read_bytes()).hexdigest()!=digest: raise ValueError('Check upstream revision for '+name)
    return path
url='https://huggingface.co/datasets/alakxender/dhivehi-transliteration-pairs/resolve/f695b3785baec0f7c3dc60c4d199d54d3f3aee35/data/'
english=asset('english10','https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict','81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22')
guard={x.split()[0] for x in english.read_text().splitlines() if x.strip()}
roman='h sh n r b lh k _ v m f dh th l g ny s d z t y p j ch tt h kh z z sh s dh t z a gh q w a aa i ee u oo e ey o oa _ n'.split()
def read(split,sha):
    p=asset(split+'-10.parquet',url+split+'-00000-of-00001.parquet',sha)
    for row in pq.read_table(p,columns=['latin','dh']).to_pylist():
        a=re.findall('[a-z]+|[0-9]+',row['latin'].lower())
        b=re.findall('[ހ-ޱ]+|[0-9]+',row['dh'])
        if len(a)>=2 and b:yield a,b
def fold(s):
    return re.sub(r'(.)\1+',r'\1',s.replace('dh','d').replace('th','t').replace('sh','s').replace('oo','u').replace('ee','i').replace('oa','o').replace('ey','e'))
def close(k,v):
    if not 2<=len(k)<=32 or not 2<=len(v)<=36 or not k.isalpha() or v.isdigit():return False
    r=''.join(roman[ord(c)-1920] for c in v).replace('_','')
    x,y=fold(k),fold(r)
    if x==y:return True
    if len(x)<4 or x[0]!=y[:1] or abs(len(x)-len(y))>1:return False
    i=next((i for i,(a,b) in enumerate(zip(x,y)) if a!=b),min(len(x),len(y)))
    return x[i+1:]==y[i:] or x[i:]==y[i+1:] or x[i+1:]==y[i+1:]
seen=set()
counts=defaultdict(Counter)
contexts=defaultdict(Counter)
for a,b in read('train','c6be0f84c2bc2be44eafefc70844002b7f1db9793e1cff37779932f07f4dfb30'):
    if tuple(a) in seen:continue
    seen.add(tuple(a))
    # An unambiguous folded match can survive a word split elsewhere in a title.
    lookup=defaultdict(set)
    for v in b:
        if v.isdigit():continue
        lookup[fold(''.join(roman[ord(c)-1920] for c in v).replace('_',''))].add(v)
    for i,k in enumerate(a):
        if len(a)==len(b) and close(k,b[i]):v=b[i]
        else:
            hits=lookup.get(fold(k),set())
            if len(hits)!=1 or len(k)<3 or len(k)>32:continue
            v=next(iter(hits))
            if len(v)>36:continue
        counts[k][v]+=1
        if i:contexts[(k,'<'+a[i-1])][v]+=1
        if i+1<len(a):contexts[(k,'>'+a[i+1])][v]+=1
lex={}
for k,c in sorted(counts.items()):
    v,n=c.most_common(1)[0]
    if n>=3 and n>=.65*c.total() and k not in {'constructor','prototype'}:lex[k]=v
rules={}
for (k,ctx),c in sorted(contexts.items()):
    v,n=c.most_common(1)[0]
    if n>=4 and n>=.90*c.total() and k in lex and v!=lex[k] and ctx[1:] in lex:rules[k+ctx]=v
print('train',len(seen),'aligned',sum(c.total() for c in counts.values()),'lex',len(lex),'rules',len(rules))
test=[]
for a,b in read('test','be6890e765fc5ca8a9cf9bdaaa75d2664647421281273b5fc1350f9639f927cc'):
    if tuple(a) in seen or len(a)!=len(b):continue
    seen.add(tuple(a))
    test.append([a,b])
(cache/'evaluation10.json').write_text(json.dumps(test,ensure_ascii=False))
base=json.loads(__import__('subprocess').check_output(['node','-e',"require('./corpus');require('./language');console.log(JSON.stringify(Object.keys(StudioLanguage.words)))"]))
blocked=sorted((set(lex)|set(base))&guard)
print('protected',len(blocked),'test',len(test))
Path('smart/index.js').write_text('// Derived lexical data. See THIRD_PARTY_NOTICES.md\nglobalThis.LatinData='+json.dumps([lex,rules,blocked],separators=(',',':'),ensure_ascii=False)+';\n')
