import json,sys,os,hashlib
sys.path.insert(0,'/tmp')
import pymupdf
from stamp import stamp, build_footer, FOOTER_PATH
if not os.path.exists(FOOTER_PATH): build_footer()
c=json.load(open('/tmp/new_cands.json'))
sel=[x for x in c if x['ident']==sys.argv[1]]
x=sel[0]
os.makedirs('/downloads/stamped_new',exist_ok=True)
dst='/downloads/stamped_new/%s.pdf'%hashlib.md5(x['file'].encode()).hexdigest()[:12]
stamp(x['file'],dst)
d=pymupdf.open(dst); n=d.page_count; d.close()
x.update(dst=dst,ssize=os.path.getsize(dst),pages=n,err=None)
rec=json.load(open('/tmp/new_stamped.json'))
rec=[r for r in rec if r['ident']!=x['ident']]+[x]
json.dump(rec,open('/tmp/new_stamped.json','w'),ensure_ascii=False)
print('stamped',x['title'][:50],'pages',n,'MB %.1f'%(os.path.getsize(dst)/1e6))
