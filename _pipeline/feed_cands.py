import json,re,urllib.request,glob,unicodedata,os,sys,time,difflib
sys.path.insert(0,'/tmp')
from stage2 import stage2
from ordutil import best_dup
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121 Safari/537.36'}
def norm(s):
    s=unicodedata.normalize('NFKC',s); s=re.sub(r'[\u064B-\u0652\u0640]','',s)
    for a,b in [('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه')]: s=s.replace(a,b)
    return ' '.join(re.sub(r'[^\w\u0600-\u06FF]+',' ',s).lower().split())
def clean(t):
    t=t.replace('📚','').replace('🔭','').replace('*','').replace('📌','')
    t=re.sub(r'PDF\s*مجان(ا|ًا|اً)?','',t); t=re.sub(r'\bPDF\b','',t)
    return re.sub(r'\s+',' ',t).strip(' -')
def sect(t):
    if re.match(r'^\s*(حل|اجاب|إجاب)',t): return 'homework'
    if re.search(r'نماذج|نموذج|امتحان|اختبار|تقييمات|تقييم|بوكلت|بوكليت|بنك أسئلة',t): return 'exams'
    if re.search(r'مراجعة|مراجعه|ملخص|تلخيص',t): return 'reviews'
    if re.search(r'كتاب',t): return 'books'
    return 'notes'
lib=json.load(open('/tmp/lib_now.json')); libt={norm(b['title']) for b in lib['books']}; libl=list(libt)
pushed=set()
# Only records that prove a file was actually pushed/rejected count as done.
# (A glob over /tmp/*cands*.json used to hide a wake's own candidates from the next wake.)
for f in glob.glob('/tmp/pushed_n*.json'):
    try:
        for x in json.load(open(f)).get('jobs',[]):
            if isinstance(x,dict) and x.get('ident'): pushed.add(x['ident'])
    except Exception: pass
rej=set(json.load(open('/tmp/wake_reject.json'))) if os.path.exists('/tmp/wake_reject.json') else set()
reju=set(json.load(open('/tmp/wake_reject_urls.json'))) if os.path.exists('/tmp/wake_reject_urls.json') else set()
ndone=set(json.load(open('/tmp/nodrive_done.json'))) if os.path.exists('/tmp/nodrive_done.json') else set()
if os.path.exists('/tmp/pushed_idents.json'): pushed |= set(json.load(open('/tmp/pushed_idents.json')))
cands=[];seen=set();tot=0;withid=0;nodrive=[]
for src,url in [('top','https://toptalim.blogspot.com/feeds/posts/default?alt=json&max-results=150'),
                ('yz','https://yallanzakeryalla.blogspot.com/feeds/posts/default?alt=json&max-results=150')]:
    d=None
    for a in range(4):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=30)); break
        except Exception as e:
            print('feed retry',src,e,flush=True); time.sleep(5)
    if not d: print('FEED FAIL',src,flush=True); continue
    for e in d['feed']['entry']:
        tot+=1
        date=e['published']['$t'][:10]
        body=e.get('content',{}).get('$t','') or e.get('summary',{}).get('$t','')
        ids=re.findall(r'drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:export=download&)?id=)([A-Za-z0-9_-]{20,})',body)
        if not ids:
            _u=([l['href'] for l in e['link'] if l['rel']=='alternate'] or [''])[0]
            if date>='2026-12-08' and _u not in ndone and _u not in reju: nodrive.append(dict(date=date,src=src,title=e['title']['$t'][:120],url=_u))
            continue
        withid+=1
        if date<'2026-12-04': continue
        t=clean(e['title']['$t'])
        st=stage2(t)
        if not st: continue
        n=norm(t)
        fid=ids[0]
        if fid in pushed or fid in rej or n in libt or n in seen: continue
        if any(n in x or x in n for x in libl): continue
        if best_dup(n,libl)[0]: continue
        alt=[l['href'] for l in e['link'] if l['rel']=='alternate']
        if alt and alt[0] in reju: continue
        seen.add(n)
        cands.append(dict(ident=fid,stage=st,section=sect(t),title=t,file='/downloads/new/'+fid+'.pdf',date=date,src=src,url=alt[0] if alt else ''))
json.dump(nodrive,open('/tmp/wake_nodrive.json','w'),ensure_ascii=False)
print('entries',tot,'with id',withid,'cands',len(cands),'nodrive-fresh',len(nodrive),flush=True)
for n in nodrive: print(' NODRIVE',n['date'],n['title'][:70],n['url'][:80])
for c in cands[:20]: print(' ',c['date'],c['stage'],c['section'],c['title'][:70])
json.dump(cands,open('/tmp/wake_cands.json','w'),ensure_ascii=False)
