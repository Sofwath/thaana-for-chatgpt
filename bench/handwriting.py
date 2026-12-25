"""Aggregate scores only. Inputs stay on the evaluator's machine."""
import argparse
import json
from collections import defaultdict
from pathlib import Path


def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        old,row=row,[i]
        for j,y in enumerate(b,1):
            row.append(min(row[-1]+1,old[j]+1,old[j-1]+(x!=y)))
    return row[-1]


def evaluate(rows):
    seen=set()
    splits=defaultdict(set)
    authors=defaultdict(lambda:[0,0])
    counts=dict(train=0,test=0)
    for row in rows:
        key,writer,split=(row[k].strip() for k in ('id','writer','split'))
        if not writer or not key or key in seen or split not in counts:
            raise ValueError('Require unique IDs, writer IDs and train/test labels')
        seen.add(key)
        splits[split].add(writer)
        counts[split]+=1
        if split=='test':
            reference=' '.join(row['reference'].split())
            guess=' '.join(row['prediction'].split())
            if not reference or max(len(reference),len(guess))>2000:
                raise ValueError('Invalid line length')
            authors[writer][0]+=distance(reference,guess)
            authors[writer][1]+=len(reference)
    if not all(counts.values()) or splits['train'] & splits['test']:
        raise ValueError('Require nonempty splits with disjoint writers')
    edits,chars=map(sum,zip(*authors.values()))
    return dict(lines=counts,test_writers=len(authors),characters=chars,edits=edits,
                cer=edits/chars,mean_writer_cer=sum(e/n for e,n in authors.values())/len(authors))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('manifest',type=Path)
    with parser.parse_args().manifest.open(encoding='utf8') as handle:
        print(json.dumps(evaluate(json.loads(line) for line in handle if line.strip())))
