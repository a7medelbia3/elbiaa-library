import sys,json,os,re,glob,base64,subprocess,shutil,time,datetime,unicodedata,urllib.request,urllib.error
import ghauth
K=ghauth.token()
R='a7medelbia3/elbiaa-library'; PB='pdfs-store'
def api(method,path,body=None,tries=3):
    err=None
    for a in range(tries):
        data=json.dumps(body).encode() if body is not None else None
        req=urllib.request.Request('https://api.github.com/repos/'+R+path,method=method,data=data,
            headers={'Authorization':'Bearer '+K,'Accept':'application/vnd.github+json','User-Agent':'lib-up'})
        try:
            with urllib.request.urlopen(req,timeout=300) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            err={'error':e.code,'msg':e.read().decode()[:300]}
            if e.code in (500,502,503): time.sleep(3); continue
            return err
        except Exception as e:
            err={'error':-1,'msg':str(e)[:150]}; time.sleep(3)
    return err
def slug(s):
    s=unicodedata.normalize('NFKC',s); s=re.sub(r'[^\w\u0600-\u06FF]+','-',s).strip('-').lower(); return s[:90]
tag=sys.argv[1]; a=int(sys.argv[2]); b=int(sys.argv[3])
# ---- daily cap (200 additions per Africa/Cairo day), enforced in the push path ----
from zoneinfo import ZoneInfo
CAP=200
COUNT_FILE='/tmp/day_counts.json'
def _day():
    return datetime.datetime.now(ZoneInfo('Africa/Cairo')).date().isoformat()
counts=json.load(open(COUNT_FILE)) if os.path.exists(COUNT_FILE) else {}
day=_day(); used=int(counts.get(day,0)); allow=max(0,CAP-used)
print('CAP day %s used %d allowance %d'%(day,used,allow),flush=True)
if allow==0:
    print('CAP REACHED: %s already has %d additions (cap %d) -> push refused, nothing uploaded'%(day,used,CAP),flush=True)
    raise SystemExit(2)
cands=json.load(open('/tmp/big_cands.json'))[a:b]
if len(cands)>allow:
    print('CAP: batch trimmed from %d to %d (allowance left today)'%(len(cands),allow),flush=True)
    cands=cands[:allow]
if not cands:
    print('CAP: no candidates left to push',flush=True); raise SystemExit(2)
root='/tmp/stage_'+tag; shutil.rmtree(root,ignore_errors=True); os.makedirs(root)
jobs=[]
for c in cands:
    path='pdfs/%s/%s/%s.pdf'%(c['stage'],c['section'],c['title'])
    d=os.path.join(root,path); os.makedirs(os.path.dirname(d),exist_ok=True)
    try: os.link(c['dst'],d)
    except OSError: shutil.copy2(c['dst'],d)
    assert os.path.getsize(d)==c['ssize'], path
    jobs.append(dict(path=path,title=c['title'],stage=c['stage'],section=c['section'],pages=c['pages'],size=c['ssize'],id=slug(c['title'])))
print('jobs',len(jobs),'MB',round(sum(j['size'] for j in jobs)/1e6,1),flush=True)
for cmd in (['git','init','-q','.'],['git','config','user.email','a@b'],['git','config','user.name','elbiaa'],['git','add','-A']):
    subprocess.run(cmd,cwd=root,check=True)
tree=subprocess.run(['git','write-tree'],cwd=root,check=True,capture_output=True,text=True).stdout.strip()
com=subprocess.run(['git','commit-tree',tree,'-m','batch '+tag],cwd=root,check=True,capture_output=True,text=True).stdout.strip()
url='https://x-access-token:%s@github.com/%s.git'%(K,R)
t0=time.time()
r=subprocess.run(['git','-c','http.postBuffer=1048576000','push','-q','--force',url,'%s:refs/heads/tmp-%s'%(com,tag)],cwd=root,capture_output=True,text=True)
print('push rc',r.returncode,round(time.time()-t0,1),'s',flush=True)
if r.returncode: print((r.stderr or '').replace(K,'TOKEN')[:400]); raise SystemExit(1)
for j in jobs: j['blob']=subprocess.run(['git','rev-parse',tree+':'+j['path']],cwd=root,check=True,capture_output=True,text=True).stdout.strip()
head=api('GET','/git/ref/heads/'+PB); hsha=head['object']['sha']; hc=api('GET','/git/commits/'+hsha)
nt=api('POST','/git/trees',{'base_tree':hc['tree']['sha'],'tree':[{'path':j['path'],'mode':'100644','type':'blob','sha':j['blob']} for j in jobs]})
if 'sha' not in nt: print('tree fail',nt); raise SystemExit(1)
cm=api('POST','/git/commits',{'message':'إضافة %d ملف جديد (مستامب)'%len(jobs),'tree':nt['sha'],'parents':[hsha]})
up=api('PATCH','/git/refs/heads/'+PB,{'sha':cm['sha'],'force':True})
print('pdfs ref',up.get('object',{}).get('sha') or up,flush=True)
mh=api('GET','/git/ref/heads/main'); ms=mh['object']['sha']
mt=api('GET','/git/commits/'+ms)['tree']['sha']
lj=[e for e in api('GET','/git/trees/'+mt)['tree'] if e['path']=='library.json'][0]
lib=json.loads(base64.b64decode(api('GET','/git/blobs/'+lj['sha'])['content']))
have={b['file'] for b in lib['books']}; today=datetime.date.today().isoformat(); added=0
for j in jobs:
    if j['path'] in have: continue
    lib['books'].append(dict(id=j['id'],title=j['title'],stage=j['stage'],section=j['section'],file=j['path'],ref=None,pages=j['pages'],size=j['size'],date=today,desc='')); added+=1
ORD=['prim1','prim2','prim3','prim4','prim5','prim6','prep1','prep2','prep3','sec1','sec2','sec3','primary','other']
lib['books'].sort(key=lambda x:(ORD.index(x['stage']) if x['stage'] in ORD else 99,x['section'],x['title']))
lib['count']=len(lib['books']); lib['updated']=datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.%fZ')
ids=[x['id'] for x in lib['books']]; dups=sorted({i for i in ids if ids.count(i)>1})
for d in dups:
    k=0
    for x in lib['books']:
        if x['id']==d:
            k+=1
            if k>1: x['id']=d+'-%d'%k
out=json.dumps(lib,ensure_ascii=False,indent=2).encode()+b'\n'
nb=api('POST','/git/blobs',{'content':base64.b64encode(out).decode(),'encoding':'base64'})
from fastidx import build_fast_index, index_tree_entries
try:
    _fx=index_tree_entries(api,build_fast_index(lib))
except SystemExit as e:
    print('fast index skip',e); _fx=[]
nt2=api('POST','/git/trees',{'base_tree':mt,'tree':[{'path':'library.json','mode':'100644','type':'blob','sha':nb['sha']}]+_fx})
cm2=api('POST','/git/commits',{'message':'الفهرس: إضافة %d ملف جديد'%added,'tree':nt2['sha'],'parents':[ms]})
api('PATCH','/git/refs/heads/main',{'sha':cm2['sha']})
print('index total',lib['count'],'added',added,'commit',cm2.get('sha','ERR'),flush=True)
counts[day]=int(counts.get(day,0))+added
json.dump(counts,open(COUNT_FILE,'w'))
print('CAP day %s now %d of %d'%(day,counts[day],CAP),flush=True)
json.dump({'jobs':jobs,'lib_commit':cm2.get('sha'),'pdfs_commit':cm.get('sha')},open('/tmp/pushed_%s.json'%tag,'w'),ensure_ascii=False)
try:
    pid='/tmp/pushed_idents.json'; ids=set(json.load(open(pid))) if os.path.exists(pid) else set()
    ids |= {c['ident'] for c in cands if c.get('ident')}
    json.dump(sorted(ids),open(pid,'w'))
except Exception as e: print('ident log skip',e)
json.dump(lib,open('/tmp/lib_after_%s.json'%tag,'w'),ensure_ascii=False)
