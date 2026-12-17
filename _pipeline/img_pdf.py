import json,re,os,sys,time,hashlib,urllib.request
import pymupdf
sys.path.insert(0,'/tmp')
from stamp import stamp, build_footer, FOOTER_PATH
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121 Safari/537.36'}
OUT='/downloads/stamped_new'; IMGDIR='/downloads/imgsrc'
os.makedirs(OUT,exist_ok=True); os.makedirs(IMGDIR,exist_ok=True)
if not os.path.exists(FOOTER_PATH): build_footer()

def get(u,timeout=30):
    req=urllib.request.Request(u,headers=UA)
    with urllib.request.urlopen(req,timeout=timeout) as r: return r.read()

def fetch_page(u):
    for a in range(4):
        try: return get(u).decode('utf-8','ignore')
        except Exception as e:
            print('  page retry',type(e).__name__,getattr(e,'code',''),flush=True); time.sleep(10)
    return None

SIZE=re.compile(r'/(s\d+|w\d+(-h\d+)?(-[a-z\-]+)?|d)/')
def variants(u):
    m=SIZE.search(u)
    if not m: return [u]
    base=u[:m.start()]+'/%s'+u[m.end():]
    return [base%'s1600',base%'w1200',u]

BADNAME=re.compile(r'log|logo|avatar|banner|icon|profile|favicon|header|footer',re.I)
SIZE=re.compile(r'/(s\d+(-[a-z]+)?|w\d+(-h\d+)?(-[a-z\-]+)?|d)/')
IMG=re.compile(r'https://blogger\.googleusercontent\.com/img/b/[A-Za-z0-9_\-]+/[^\s"\'<>\\]+?\.(?:jpg|jpeg|png|webp)')
def content_images(html):
    """post pages: keep filenames that appear with 2+ size variants (content images are
    emitted as thumbnail + lightbox/original). related-post thumbs appear once."""
    order=[]; variants={}
    for u in IMG.findall(html):
        fn=u.rsplit('/',1)[-1]
        key=re.sub(r'\.(jpg|jpeg|png|webp)$','',fn,flags=re.I)
        if BADNAME.search(fn): continue
        m=SIZE.search(u)
        tok=m.group(1) if m else ''
        if tok not in variants.setdefault(key,[]):
            variants[key].append(tok)
        if key not in order: order.append(key)
    keep=[k for k in order if len(variants[k])>=2]
    if not keep:
        keep=[k for k in order if re.match(r'^\d{5,}$',k)]
    first={}
    for u in IMG.findall(html):
        fn=u.rsplit('/',1)[-1]; key=re.sub(r'\.(jpg|jpeg|png|webp)$','',fn,flags=re.I)
        if key in keep and key not in first: first[key]=u
    return [first[k] for k in keep]

def dl_img(u,path):
    for v in variants(u):
        for a in range(2):
            try:
                b=get(v,40)
                if len(b)>15000 and (b[:3]==b'\xff\xd8\xff' or b[:8]==b'\x89PNG\r\n\x1a\n' or b[:4]==b'RIFF'):
                    open(path,'wb').write(b); return True
            except Exception: time.sleep(2)
    return False

def build(rec):
    html=fetch_page(rec['url'])
    if not html: return dict(rec,err='page fail')
    imgs=content_images(html)
    if not imgs: return dict(rec,err='no images')
    key=hashlib.md5(rec['url'].encode()).hexdigest()[:10]
    paths=[]
    for i,u in enumerate(imgs):
        p=os.path.join(IMGDIR,'%s_%03d.jpg'%(key,i))
        if dl_img(u,p): paths.append(p)
        time.sleep(0.2)
    if len(paths)<max(1,len(imgs)//2): return dict(rec,err='too few images %d/%d'%(len(paths),len(imgs)))
    doc=pymupdf.open()
    W=595.0
    for p in paths:
        pix=pymupdf.Pixmap(p)
        w,h=pix.width,pix.height
        H=W*h/w
        page=doc.new_page(width=W,height=H)
        page.insert_image(pymupdf.Rect(0,0,W,H),filename=p)
        pix=None
    raw=os.path.join(IMGDIR,'%s_raw.pdf'%key)
    doc.save(raw,garbage=3,deflate=True); doc.close()
    dst=os.path.join(OUT,'%s.pdf'%key)
    stamp(raw,dst)
    d=pymupdf.open(dst); n=d.page_count; d.close()
    return dict(rec,dst=dst,pages=n,ssize=os.path.getsize(dst),nimg=len(paths),err=None)

if __name__=='__main__':
    posts=json.load(open(sys.argv[1]))
    lim=int(sys.argv[2]) if len(sys.argv)>2 else len(posts)
    res=[]
    for rec in posts[:lim]:
        print('==',rec['title'][:60],flush=True)
        r=build(rec); print('  ->',r.get('err') or ('pages %d imgs %d MB %.1f'%(r['pages'],r['nimg'],r['ssize']/1e6)),flush=True)
        res.append(r)
    outp=sys.argv[3] if len(sys.argv)>3 else '/tmp/img_built.json'
    old=json.load(open(outp)) if os.path.exists(outp) else []
    old=[o for o in old if o['url'] not in {r['url'] for r in res}]+res
    json.dump(old,open(outp,'w'),ensure_ascii=False)
