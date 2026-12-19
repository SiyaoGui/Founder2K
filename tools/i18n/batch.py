# Print the next batch of untranslated source strings: id<TAB>source (newlines shown as \n)
import os
W=os.path.dirname(os.path.abspath(__file__))
SITE=os.environ.get('F2K_SITE', os.path.join(W,'site'))
import json,glob,sys,re
reg=json.load(open(f'{W}/registry.json',encoding='utf-8'))
rows=json.load(open(f'{W}/strings.json',encoding='utf-8'))
import hashlib
pos={hashlib.sha1((r['kind']+'\u0001'+r['s']).encode()).hexdigest()[:6]:i for i,r in enumerate(rows)}
done=set()
for f in glob.glob(f'{W}/tx/*.tsv'):
    for line in open(f,encoding='utf-8'):
        if not line.strip() or line.startswith('#'): continue
        k=line.split('\t',1)[0]
        if k[:1] in '=~':
            src=k[1:].replace('\\n','\n')
            for i,v in reg.items():
                if v['s']==src: done.add(i)
        else: done.add(k.strip())
limit_chars=int(sys.argv[1]) if len(sys.argv)>1 else 3500
only=sys.argv[2] if len(sys.argv)>2 else None
todo=[(v['rank'],pos.get(k,10**9),k,v) for k,v in reg.items() if k not in done and k in pos and (not only or any(only in f for f in v['files']))]
todo.sort()
n=0;c=0
CJK=re.compile(r'[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]')
left=len(todo)
for _,_,k,v in todo:
    s=v['s'].replace('\\','\\\\').replace('\n','\\n').replace('\t','\\t')
    cc=len(CJK.findall(v['s']))
    if c and c+cc>limit_chars: break
    print(f"{k}\t{'P ' if v['kind']=='pattern' else ''}{s}")
    n+=1;c+=cc
print(f"# batch {n} strings, {c} CJK chars; remaining after this batch: {left-n}", file=sys.stderr)
