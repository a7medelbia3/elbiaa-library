import json,re,unicodedata,difflib,sys
sys.path.insert(0,'/tmp')
from ordutil import best_dup
def norm(s):
    s=unicodedata.normalize('NFKC',s); s=re.sub(r'[\u064B-\u0652\u0640]','',s)
    s=s.translate(str.maketrans('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669','0123456789'))
    for a,b in [('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه')]: s=s.replace(a,b)
    return ' '.join(re.sub(r'[^\w\u0600-\u06FF]+',' ',s).lower().split())
lib=json.load(open('/tmp/lib_now.json'))
lt=[norm(b['title']) for b in lib['books']]
lset=set(lt)
cands=json.load(open(sys.argv[1]))
kept=[];dropped=0
for c in cands:
    n=norm(c['title'])
    if n in lset: dropped+=1; print(' dupExact',c['title'][:60]); continue
    hit=None
    for x in lt:
        if n and (n in x or x in n): hit=x; break
    if not hit:
        m=best_dup(n,lt)[0]
        hit=m if m else None
    if hit: dropped+=1; print(' dupFuzzy',c['title'][:55],'~~',hit[:45]); continue
    kept.append(c)
print('kept',len(kept),'dropped',dropped)
json.dump(kept,open(sys.argv[2],'w'),ensure_ascii=False)
for c in kept[:30]: print('  ',c['date'],c['stage'],c['section'],c['title'][:65])
