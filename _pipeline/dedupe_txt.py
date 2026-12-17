import json,subprocess,hashlib,sys
src=json.load(open(sys.argv[1]))
def txt(f):
    return subprocess.run(['pdftotext',f,'-'],capture_output=True,text=True).stdout
def head(f):
    t=txt(f)
    body=' '.join(t.split())
    if len(body)<200:
        return None  # scanned/image-only: no text to compare, keep it
    return hashlib.md5(body[:4000].encode()).hexdigest()
seen={}
keep=[]
for c in src:
    try:
        h=head(c['file'])
    except Exception:
        continue
    if h is None:
        keep.append(c); continue
    if h in seen:
        print('DUP drop',c['title'][:50],'==',seen[h][:40]); continue
    seen[h]=c['title']; keep.append(c)
json.dump(keep,open('/tmp/new_cands.json','w'),ensure_ascii=False)
print('kept',len(keep),'of',len(src))
