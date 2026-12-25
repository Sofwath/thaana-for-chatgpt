"""Independent dictionary and grammar review. No reviewer identity is inferred."""
import argparse, json, secrets
from pathlib import Path

def _index(rows):
    result={}
    for r in rows:
        if not isinstance(r.get('id'),str) or not r['id'] or r['id'] in result:raise ValueError('Expected distinct string IDs')
        if r.get('kind') not in ('dictionary','grammar'):raise ValueError('Unknown kind')
        if not isinstance(r.get('input'),str) or not r['input'].strip():raise ValueError('Empty input')
        result[r['id']]=r
    if not result:raise ValueError('No items')
    return result

def packet(items):
    rows=[dict(id=r['id'],kind=r['kind'],input=r['input'],context=r.get('context',''),answer='',notes='') for r in _index(items).values()]
    secrets.SystemRandom().shuffle(rows)
    return dict(reviewer='',rows=rows)

def compare(items,first,second):
    ids=[r['reviewer'].strip().casefold() for r in (first,second)]
    if not all(ids) or ids[0]==ids[1]:raise ValueError('Supply independent reviewer IDs')
    a,b=_index(first['rows']),_index(second['rows'])
    src=_index(items)
    if set(a)!=set(src) or set(b)!=set(src):raise ValueError('Mismatched review set')
    agreed=[];pending=[];conflicts=[];scores={}
    for key,r in src.items():
        for sheet in (a,b):
            if any(sheet[key].get(k,'')!=r.get(k,'') for k in ('kind','input','context')):raise ValueError('Source edited')
        x,y=(sheet[key]['answer'].strip() for sheet in (a,b))
        if not x or not y:pending.append(key)
        elif x!=y:conflicts.append(key)
        else:
            agreed.append(dict(id=key,kind=r['kind'],input=r['input'],context=r.get('context',''),answer=x))
            if isinstance(r.get('prediction'),str):
                totals=scores.setdefault(r['kind'],dict(exact=0,scored=0))
                totals['scored']+=1
                totals['exact']+=int(x==r['prediction'])
    return dict(total=len(src),consensus=agreed,missing=pending,disagreements=conflicts,scores=scores)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--reviews',type=Path,nargs=2)
    args=parser.parse_args()
    def load(f):return json.loads(f.read_text(encoding='utf8'))
    src=load(args.source)
    result=compare(src,*map(load,args.reviews)) if args.reviews else packet(src)
    with args.out.open('x',encoding='utf8') as f:json.dump(result,f,ensure_ascii=False,indent=2)
if __name__=='__main__':main()
