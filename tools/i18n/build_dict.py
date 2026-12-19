# Merge translation files into the site's dictionaries.
import os
W=os.path.dirname(os.path.abspath(__file__))
SITE=os.environ.get('F2K_SITE', os.path.join(W,'site'))
import json,glob,hashlib,os,sys
reg=json.load(open(f'{W}/registry.json',encoding='utf-8'))
cur=set(hashlib.sha1((r['kind']+'\u0001'+r['s']).encode()).hexdigest()[:6] for r in json.load(open(f'{W}/strings.json',encoding='utf-8')))
D={l:{'exact':{},'patterns':[]} for l in ('da','en','zh')}
unesc=lambda x: x.replace('\\n','\n').replace('\\t','\t')
bad=[]
for f in sorted(glob.glob(f'{W}/tx/*.tsv')):
    for ln,line in enumerate(open(f,encoding='utf-8'),1):
        line=line.rstrip('\n')
        if not line.strip() or line.startswith('#'): continue
        cols=line.split('\t')
        key=cols[0]
        if key.startswith('='): src,kind=unesc(key[1:]),'exact'
        elif key.startswith('~'): src,kind=unesc(key[1:]),'pattern'
        else:
            if key not in reg: bad.append(f'{os.path.basename(f)}:{ln} unknown id {key}'); continue
            src,kind=reg[key]['s'],reg[key]['kind']
            if key not in cur: continue  # text no longer in the site
        if len(cols)<3: bad.append(f'{os.path.basename(f)}:{ln} too few columns'); continue
        vals={'en':unesc(cols[1]),'da':unesc(cols[2])}
        if len(cols)>3 and cols[3].strip(): vals['zh']=unesc(cols[3])
        for l,v in vals.items():
            if v=='∅': v=''
            elif not v or v=='=' or v==src: continue
            if kind=='exact': D[l]['exact'][src]=v
            else: D[l]['patterns'].append([src,v])
blob=json.dumps(D,ensure_ascii=False,sort_keys=True)
ver=hashlib.sha1(blob.encode()).hexdigest()[:10]
for target in [f'{SITE}/public/i18n', f'{SITE}/dist/client/i18n']:
    if target.endswith('client/i18n') and not os.path.isdir(f'{SITE}/dist/client'): continue
    os.makedirs(target,exist_ok=True)
    for l in D: json.dump(D[l],open(f'{target}/{l}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
open(f'{SITE}/app/i18n/version.ts','w').write(f'export const I18N_VERSION = "{ver}";\n')
print('version',ver,{l:(len(D[l]['exact']),len(D[l]['patterns'])) for l in D})
for b in bad[:20]: print('WARN',b)
