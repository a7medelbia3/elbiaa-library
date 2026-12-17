import json,os,sys,hashlib,signal
sys.path.insert(0,'/tmp')
import pymupdf
from stamp import stamp, build_footer, FOOTER_PATH
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FUTimeout
cands=json.load(open('/tmp/new_cands.json'))
if not os.path.exists(FOOTER_PATH): build_footer()
os.makedirs('/downloads/stamped_new',exist_ok=True)

class TO(Exception): pass
def handler(s,f): raise TO()
signal.signal(signal.SIGALRM, handler)

def one(c):
    dst='/downloads/stamped_new/%s.pdf'%hashlib.md5(c['file'].encode()).hexdigest()[:12]
    signal.alarm(45)
    try:
        stamp(c['file'],dst)
        d=pymupdf.open(dst); n=d.page_count; d.close()
        c.update(dst=dst,ssize=os.path.getsize(dst),pages=n,err=None)
    except TO:
        c.update(dst=dst,ssize=-1,pages=0,err='timeout')
    except Exception as e:
        c.update(dst=dst,ssize=-1,pages=0,err=str(e)[:100])
    finally:
        signal.alarm(0)
    return c

good=[]
for i,c in enumerate(cands):
    c=one(c)
    if c['err']: print(' BAD',c['err'],c['title'][:50],flush=True)
    else: good.append(c)
    print('done %d/%d'%(i+1,len(cands)),flush=True)
json.dump(good,open('/tmp/new_stamped.json','w'),ensure_ascii=False)
print('stamped',len(good),'MB',round(sum(c['ssize'] for c in good)/1e6,1))
