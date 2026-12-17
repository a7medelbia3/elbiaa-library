import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ordutil import parts, ords, ordinal_ok, best_dup
FAIL=[]
def ck(name,cond):
    if not cond: FAIL.append(name)
def n(s):
    import re,unicodedata
    s=unicodedata.normalize('NFKC',s); s=re.sub(r'[\u064B-\u0652\u0640]','',s)
    for a,b in [('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه')]: s=s.replace(a,b)
    return ' '.join(re.sub(r'[^\w\u0600-\u06FF]+',' ',s).lower().split())

# 1. compound ordinals 11-19
for word,val in [('الحادي عشر',11),('الثاني عشر',12),('الثالث عشر',13),('الرابع عشر',14),('الخامس عشر',15),
                 ('السادس عشر',16),('السابع عشر',17),('الثامن عشر',18),('التاسع عشر',19)]:
    ck('compound %s=%d'%(word,val), ords(n('ملخص الاسبوع %s علوم'%word))=={val})
ck('ten', ords(n('ملخص الاسبوع العاشر علوم'))=={10})

# 2. distinct model numbers are not duplicates
lib1=n('النموذج الاسترشادي الاول تربيه فنيه بالاجابه ثالثه اعدادي ترم اول 2027')
new1=n('النموذج الاسترشادي الخامس تربيه فنيه بالاجابه ثالثه اعدادي ترم اول 2027')
ck('model 1 vs 5 not dup', best_dup(new1,[lib1])[0] is None)
lib2=n('النموذج الاسترشادي الثامن رياضيات بالاجابه ثالثه اعدادي ترم اول 2027')
new2=n('النموذج الاسترشادي الثاني عشر رياضيات بالإجابة ثالثه اعدادي ترم اول 2027')
ck('model 8 vs 12 not dup', best_dup(new2,[lib2])[0] is None)
ck('model digits 5 vs 12 not dup', best_dup(n('نموذج 12 رياضيات'),[n('نموذج 5 رياضيات')])[0] is None)

# 3. distinct week numbers are not duplicates
ck('week 12 vs 13 not dup', best_dup(n('تقييمات الاسبوع الثالث عشر تربية اسلامية ثالثه اعدادي ترم اول 2027'),
                                     [n('تقييمات الاسبوع الثاني عشر تربية اسلامية ثالثه اعدادي ترم اول 2027')])[0] is None)
ck('week 7 vs 9 not dup', best_dup(n('حل تقييمات الاسبوع التاسع اولي ثانوي'),
                                   [n('حل تقييمات الاسبوع السابع اولي ثانوي')])[0] is None)

# 4. grade wording still separates grades (must NOT be swallowed by the model fix)
ck('prim1 vs prim2 not dup', best_dup(n('تجميع التقييمات الاسبوعية تربية اسلامية بالاجابة ثانيه ابتدائي ترم اول 2027'),
                                      [n('تجميع التقييمات الاسبوعية تربية اسلامية بالاجابة اولي ابتدائي ترم اول 2027')])[0] is None)
ck('prep2 vs prep3 not dup', best_dup(n('تجميع تقييمات التربية الدينية الاسلامية للصف الثالث الاعدادي'),
                                      [n('تجميع تقييمات التربية الدينية الاسلامية للصف الثاني الاعدادي')])[0] is None)
ck('term 1 vs term 2 not dup', best_dup(n('مراجعة نهائية رياضيات اولي اعدادي ترم ثاني'),
                                        [n('مراجعة نهائية رياضيات اولي اعدادي ترم اول')])[0] is None)

# 5. the same item is still caught as a duplicate
same=n('تجميع التقييمات الاسبوعية تربية اسلامية بالاجابة اولي ابتدائي ترم اول 2027')
ck('identical is dup', best_dup(same,[same])[0]==same)
ck('republish +ad suffix is dup', best_dup(n('تجميع التقييمات الاسبوعية تربية اسلامية بالاجابة اولي ابتدائي ترم اول 2027 pdf'),
                                           [same])[0]==same)
# 6. parts() sanity
m,g,t=parts(n('النموذج الاسترشادي الخامس تربيه فنيه بالاجابه ثالثه اعدادي ترم اول 2027'))
ck('parts model',m=={5}); ck('parts grade',g==3); ck('parts term',t==1)
print('FAILED:',len(FAIL))
for f in FAIL: print('  -',f)
print('PASS' if not FAIL else 'FAIL')
