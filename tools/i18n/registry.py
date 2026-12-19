# Build registry (id -> source) and print batches for translation.
import os
W=os.path.dirname(os.path.abspath(__file__))
SITE=os.environ.get('F2K_SITE', os.path.join(W,'site'))
import json,hashlib,sys,re,os
rows=json.load(open(f'{W}/strings.json',encoding='utf-8'))
reg_path=f'{W}/registry.json'
reg=json.load(open(reg_path,encoding='utf-8')) if os.path.exists(reg_path) else {}
def hid(kind,s): return hashlib.sha1((kind+'\u0001'+s).encode()).hexdigest()[:6]
order=['app/club.tsx','app/journeys.tsx','app/platform.tsx','app/platform-content.ts','app/herstartup.tsx','app/women-program.tsx','app/women-matching.ts','app/resource-library.tsx',
'app/signin/signin.tsx','app/signin/page.tsx','app/layout.tsx','app/factory/page.tsx','app/factory/factory.tsx','app/factory/flow.tsx','app/factory/tools.tsx','app/factory/vault.ts',
'app/api/account/route.ts','app/api/records/route.ts','app/api/platform/route.ts','app/api/herstartup/route.ts','app/api/women-program/route.ts','app/api/factory/route.ts','app/api/factory/model.ts','app/api/factory/store.ts','app/api/factory/trace.ts','app/api/factory/checks.ts',
'app/api/factory/knowledge.ts','app/api/factory/templates.ts','app/venue/venue.tsx','app/venue/team-board.tsx','app/venue/media-panel.tsx','app/venue/device-check.tsx','app/venue/grouping.ts','app/api/venue/route.ts','app/api/venue/source.ts','app/api/venue/media.ts','app/api/venue/webhook/route.ts','app/funding-calendar.json']
rank={f:i for i,f in enumerate(order)}
for r in rows:
    i=hid(r['kind'],r['s'])
    reg.setdefault(i,{'s':r['s'],'kind':r['kind']})
    reg[i]['files']=r['files']; reg[i]['rank']=min(rank.get(f,999) for f in r['files'])
json.dump(reg,open(reg_path,'w',encoding='utf-8'),ensure_ascii=False)
print('registry',len(reg))
