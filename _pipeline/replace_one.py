import sys,json,os,glob,base64,time,datetime,urllib.request,urllib.error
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

path_in_repo=sys.argv[1]
new_pdf=sys.argv[2]
import pymupdf
d=pymupdf.open(new_pdf); pages=d.page_count; d.close()
size=os.path.getsize(new_pdf)
with open(new_pdf,'rb') as f: data=f.read()
blob=api('POST','/git/blobs',{'content':base64.b64encode(data).decode(),'encoding':'base64'})
if 'sha' not in blob: print('blob fail',blob); raise SystemExit(1)
head=api('GET','/git/ref/heads/'+PB); hsha=head['object']['sha']
hc=api('GET','/git/commits/'+hsha)
tree=api('POST','/git/trees',{'base_tree':hc['tree']['sha'],'tree':[{'path':path_in_repo,'mode':'100644','type':'blob','sha':blob['sha']}]})
if 'sha' not in tree: print('tree fail',tree); raise SystemExit(1)
cm=api('POST','/git/commits',{'message':'استبدال نسخة أفضل: %s'%os.path.basename(path_in_repo)[:60],'tree':tree['sha'],'parents':[hsha]})
up=api('PATCH','/git/refs/heads/'+PB,{'sha':cm['sha'],'force':True})
print('pdfs ref',up.get('object',{}).get('sha') or up)
mh=api('GET','/git/ref/heads/main'); ms=mh['object']['sha']
mt=api('GET','/git/commits/'+ms)['tree']['sha']
lj=[e for e in api('GET','/git/trees/'+mt)['tree'] if e['path']=='library.json'][0]
lib=json.loads(base64.b64decode(api('GET','/git/blobs/'+lj['sha'])['content']))
hit=[b for b in lib['books'] if b['file']==path_in_repo]
if not hit: print('no library entry for path'); raise SystemExit(1)
for b in hit:
    print('old',b['pages'],b['size'],'->',pages,size)
    b['pages']=pages; b['size']=size
lib['count']=len(lib['books']); lib['updated']=datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.%fZ')
out=json.dumps(lib,ensure_ascii=False,indent=2).encode()+b'\n'
nb=api('POST','/git/blobs',{'content':base64.b64encode(out).decode(),'encoding':'base64'})
from fastidx import build_fast_index, index_tree_entries
try:
    _fx=index_tree_entries(api,build_fast_index(lib))
except SystemExit as e:
    print('fast index skip',e); _fx=[]
nt2=api('POST','/git/trees',{'base_tree':mt,'tree':[{'path':'library.json','mode':'100644','type':'blob','sha':nb['sha']}]+_fx})
cm2=api('POST','/git/commits',{'message':'الفهرس: تحديث بيانات ملف مستبدل','tree':nt2['sha'],'parents':[ms]})
api('PATCH','/git/refs/heads/main',{'sha':cm2['sha']})
print('index commit',cm2.get('sha'),'total',lib['count'])
