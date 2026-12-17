import re,difflib
ORD={'الاول':1,'اول':1,'اولي':1,'الاولي':1,'الثاني':2,'ثاني':2,'ثانيه':2,'الثانيه':2,'تاني':2,'تانيه':2,
'الثالث':3,'ثالث':3,'ثالثه':3,'الثالثه':3,'تالت':3,'تالته':3,'الرابع':4,'رابع':4,'رابعه':4,'الرابعه':4,
'الخامس':5,'خامس':5,'خامسه':5,'الخامسه':5,'السادس':6,'سادس':6,'سادسه':6,'السادسه':6,'السابع':7,'سابع':7,'سابعه':7,
'الثامن':8,'ثامن':8,'ثامنه':8,'التاسع':9,'تاسع':9,'تاسعه':9,'العاشر':10,'عاشر':10,'عاشره':10}
TEEN={'الحادي':11,'الحادى':11,'الثاني':12,'الثالث':13,'الرابع':14,'الخامس':15,'السادس':16,'السابع':17,'الثامن':18,'التاسع':19}
GRADENEXT={'ابتدائي','ابتدائى','اعدادي','اعدادى','ثانوي','ثانوى',
           'الابتدائي','الابتدائى','الاعدادي','الاعدادى','الثانوي','الثانوى'}
TERMPREV={'ترم','الترم','فصل','الفصل'}
def parts(n):
    """Split a normalized title into (model_ordinals, grade_ordinal, term_ordinal).
    model_ordinals = numbers that identify the item itself (model no., week no., count).
    grade/term ordinals are context, compared separately."""
    w=n.split(); model=set(); grade=None; term=None
    for i,x in enumerate(w):
        nxt=w[i+1] if i+1<len(w) else ''
        prv=w[i-1] if i else ''
        val=None
        if x in TEEN and nxt=='عشر': val=TEEN[x]
        elif x in ORD: val=ORD[x]
        elif re.fullmatch(r'\d{1,2}',x): val=int(x)
        if val is None: continue
        if nxt in GRADENEXT: grade=val; continue
        if prv in TERMPREV: term=val; continue
        model.add(val)
    return model,grade,term
def ords(n):
    return parts(n)[0]
def ordinal_ok(a,b):
    ma,ga,ta=parts(a); mb,gb,tb=parts(b)
    if ma and mb and not (ma & mb): return False
    if ga is not None and gb is not None and ga!=gb: return False
    if ta is not None and tb is not None and ta!=tb: return False
    return True
def best_dup(n, liblist, cutoff=0.93):
    best=None; bs=0.0
    for x in liblist:
        if not ordinal_ok(n,x): continue
        r=difflib.SequenceMatcher(None,x,n).ratio()
        if r>bs: bs=r; best=x
    return (best,bs) if bs>=cutoff else (None,bs)
