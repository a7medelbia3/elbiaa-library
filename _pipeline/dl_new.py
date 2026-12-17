import json,os,urllib.request,time
from concurrent.futures import ThreadPoolExecutor
cands=json.load(open('/tmp/new_cands.json'))
os.makedirs('/downloads/new',exist_ok=True)
def dl(c):
    fn=c['file']
    if os.path.exists(fn) and os.path.getsize(fn)>20000:
        with open(fn,'rb') as f: return f.read(5)==b'%PDF-'
    for a in range(2):
        try:
            try:
                urllib.request.urlretrieve('https://drive.google.com/uc?export=download&id='+c['ident'],fn)
            except Exception:
                pass
            if not (os.path.exists(fn) and open(fn,'rb').read(5)==b'%PDF-'):
                urllib.request.urlretrieve('https://drive.usercontent.google.com/download?id='+c['ident']+'&export=download&confirm=t',fn)
            with open(fn,'rb') as f: ok=f.read(5)==b'%PDF-'
            if ok: return True
            os.remove(fn)
        except Exception: time.sleep(1)
    return False
with ThreadPoolExecutor(8) as ex: res=list(ex.map(dl,cands))
good=[c for c,ok in zip(cands,res) if ok]
print('downloaded',len(good),'of',len(cands),'MB',round(sum(os.path.getsize(c['file']) for c in good)/1e6,1))
for c,ok in zip(cands,res):
    if not ok: print(' FAIL',c['title'][:60])
json.dump(good,open('/tmp/new_cands_ok.json','w'),ensure_ascii=False)
