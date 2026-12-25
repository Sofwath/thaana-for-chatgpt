from pathlib import Path
import subprocess,sys,os,concurrent.futures
def distance(a,b):
    dp=list(range(len(b)+1))
    for x in a:
        row=[dp[0]+1]
        for i,y in enumerate(b):row.append(min(row[-1]+1,dp[i+1]+1,dp[i]+(x!=y)))
        dp=row
    return dp[-1]
def score(file):
    truth=' '.join(file.with_suffix('.gt.txt').read_text().split())
    pred=subprocess.check_output(['tesseract',str(file),'stdout','--tessdata-dir','.', '-l',sys.argv[1],'--psm','13'],stderr=subprocess.DEVNULL,env=dict(os.environ,OMP_THREAD_LIMIT='1')).decode()
    return len(truth),distance(truth,' '.join(pred.split()))
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    scores=list(pool.map(score,sorted(Path('test').glob('*.png'))))
    total,errors=map(sum,zip(*scores))
    print(sys.argv[1],len(scores),total,errors,errors/total)
