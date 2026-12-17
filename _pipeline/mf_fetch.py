import json,re,os,sys,time,urllib.request,hashlib
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36'}
OUT='/downloads/mfsrc'
os.makedirs(OUT,exist_ok=True)

def get(u,timeout=45):
    return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=timeout).read()

def post_mediafire(url):
    for a in range(3):
        try:
            h=get(url).decode('utf-8','ignore')
            break
        except Exception as e:
            print('  page retry',type(e).__name__,getattr(e,'code',''),flush=True); time.sleep(20)
    else:
        return []
    links=[]
    for m in re.finditer(r'https://www\.mediafire\.com/file/([A-Za-z0-9]+)/([^"\'<>\s]+)',h):
        u='https://www.mediafire.com/file/%s/%s'%(m.group(1),m.group(2))
        if not u.endswith('/file'): u=u+'/file'
        if u not in links: links.append(u)
    return links

def direct(mf):
    try:
        h=get(mf).decode('utf-8','ignore')
    except Exception as e:
        print('  mf page err',type(e).__name__,flush=True); return None
    m=re.search(r'href="(https://download[0-9]*\.mediafire\.com/[^"]+)"',h)
    return m.group(1) if m else None

def dl(mf,path):
    d=direct(mf)
    if not d: return False
    try:
        b=get(d,120)
    except Exception as e:
        print('  dl err',type(e).__name__,flush=True); return False
    if b[:4]!=b'%PDF': return False
    open(path,'wb').write(b); return True

if __name__=='__main__':
    cands=json.load(open(sys.argv[1]))
    only=sys.argv[2] if len(sys.argv)>2 else None
    res={}
    for c in cands:
        if only and c['ident']!=only: continue
        url=c.get('url') or ''
        if 'toptalim' not in url: continue
        print('==',c['ident'][:12],c['title'][:50],flush=True)
        links=post_mediafire(url)
        print('  mediafire links',len(links),flush=True)
        got=[]
        for i,mf in enumerate(links):
            p=os.path.join(OUT,'%s_%d.pdf'%(c['ident'],i))
            if os.path.exists(p) and open(p,'rb').read(4)==b'%PDF':
                got.append(p); continue
            if dl(mf,p):
                import pymupdf
                d=pymupdf.open(p); n=d.page_count; d.close()
                print('   ok %d pages %d %s'%(i,n,mf[-40:]),flush=True); got.append(p)
            else:
                print('   fail %d %s'%(i,mf[-40:]),flush=True)
            time.sleep(2)
        res[c['ident']]=got
        time.sleep(6)
    json.dump(res,open('/tmp/mf_fetched.json','w'))
    for k,v in res.items(): print(k[:12],len(v),[os.path.basename(x) for x in v])
