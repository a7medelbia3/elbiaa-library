import json,re,urllib.request,glob,base64,sys,unicodedata,os
sys.path.insert(0,'/tmp')
from stage2 import stage2
from concurrent.futures import ThreadPoolExecutor
import ghauth
K=ghauth.token()
R='a7medelbia3/elbiaa-library'
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121 Safari/537.36'}
def api(path):
    req=urllib.request.Request('https://api.github.com/repos/'+R+path,headers={'Authorization':'Bearer '+K,'Accept':'application/vnd.github+json','User-Agent':'x'})
    with urllib.request.urlopen(req,timeout=120) as r: return json.load(r)
# 1. fresh library
msha=api('/git/ref/heads/main')['object']['sha']
mt=api('/git/commits/'+msha)['tree']['sha']
lj=[e for e in api('/git/trees/'+mt)['tree'] if e['path']=='library.json'][0]
lib=json.loads(base64.b64decode(api('/git/blobs/'+lj['sha'])['content']))
json.dump(lib,open('/tmp/lib_now.json','w'),ensure_ascii=False)
print('lib',lib['count'],flush=True)
def norm(s):
    s=unicodedata.normalize('NFKC',s); s=re.sub(r'[\u064B-\u0652\u0640]','',s)
    for a,b in [('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه')]: s=s.replace(a,b)
    return ' '.join(re.sub(r'[^\w\u0600-\u06FF]+',' ',s).lower().split())
libt={norm(b['title']) for b in lib['books']}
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
def feed(url):
    for a in range(3):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=25))
            return d['feed']['entry']
        except Exception as e:
            print('feed retry',e,flush=True)
    return []
posts=[]
for e in feed('https://toptalim.blogspot.com/feeds/posts/default?alt=json&max-results=150'):
    posts.append(dict(src='top',date=e['published']['$t'][:10],url=[l['href'] for l in e['link'] if l['rel']=='alternate'][0],title=e['title']['$t']))
for e in feed('https://yallanzakeryalla.blogspot.com/feeds/posts/default?alt=json&max-results=150'):
    posts.append(dict(src='yz',date=e['published']['$t'][:10],url=[l['href'] for l in e['link'] if l['rel']=='alternate'][0],title=e['title']['$t']))
print('feed posts',len(posts),'dates',posts[0]['date'] if posts else '-',flush=True)
json.dump(posts,open('/tmp/wake_posts.json','w'),ensure_ascii=False)
posts=[p for p in posts if p['date']>='2026-12-04']
print('in window',len(posts),flush=True)
def one(p):
    h=None
    for a in range(3):
        try:
            h=urllib.request.urlopen(urllib.request.Request(p['url'],headers=UA),timeout=20).read().decode('utf-8','ignore'); break
        except Exception: h=None
    if h is None: return dict(p,fail=True)
    ids=re.findall(r'drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:export=download&)?id=)([A-Za-z0-9_-]{20,})',h)
    t=re.search(r'<title>(.*?)</title>',h,re.S)
    t=t.group(1).strip() if t else p['title']
    for a,b in [('&#8211;','-'),('&#8217;',"'"),('&amp;','&'),('&#8220;','"'),('&#8221;','"'),('&#160;',' ')]: t=t.replace(a,b)
    return dict(p,title2=re.sub(r'\s+',' ',t)[:170],id=ids[0] if ids else None)
with ThreadPoolExecutor(10) as ex: out=list(ex.map(one,posts))
print('fetched',len(out),'fail',sum(1 for r in out if r.get('fail')),'ids',sum(1 for r in out if r.get('id')),flush=True)
json.dump(out,open('/tmp/wake_posts_ids.json','w'),ensure_ascii=False)
pushed=set()
for f in glob.glob('/tmp/*cands*.json'):
    try:
        for x in json.load(open(f)):
            if isinstance(x,dict) and x.get('ident'): pushed.add(x['ident'])
    except Exception: pass
rej=set(json.load(open('/tmp/wake_reject.json'))) if os.path.exists('/tmp/wake_reject.json') else set()
cands=[];seen=set()
for r in out:
    if not r.get('id') or r['id'] in pushed or r['id'] in rej: continue
    t=clean(r['title2'])
    st=stage2(t)
    if not st: continue
    n=norm(t)
    if n in libt or n in seen: continue
    seen.add(n)
    cands.append(dict(ident=r['id'],stage=st,section=sect(t),title=t,file='/downloads/new/'+r['id']+'.pdf',date=r['date'],src=r['src'],url=r['url']))
print('cands',len(cands),flush=True)
for c in cands[:40]: print(' ',c['date'],c['stage'],c['section'],c['title'][:70])
json.dump(cands,open('/tmp/wake_cands.json','w'),ensure_ascii=False)
