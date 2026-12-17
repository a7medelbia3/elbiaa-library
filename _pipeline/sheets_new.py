import json,pymupdf
from PIL import Image,ImageDraw
rec=json.load(open('/tmp/new_stamped.json'))
TH=340
def thumb(path):
    d=pymupdf.open(path); p=d[0]
    r=p.rect
    z=TH/r.height
    pix=p.get_pixmap(matrix=pymupdf.Matrix(z,z))
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples); d.close(); return im
per=12
for s in range(0,len(rec),per):
    chunk=rec[s:s+per]
    ims=[thumb(c['dst']) for c in chunk]
    cols,rows=4,3
    cw=max(i.width for i in ims)+8; ch=max(i.height for i in ims)+26
    sheet=Image.new('RGB',(cols*cw,rows*ch),'white'); dr=ImageDraw.Draw(sheet)
    for k,(c,im) in enumerate(zip(chunk,ims)):
        x=(k%cols)*cw+4; y=(k//cols)*ch+22
        sheet.paste(im,(x,y))
        dr.text((x,y-18),'#%d p%s %s'%(s+k,c.get('pages',''),c['title'][:26]),fill='black')
    out='/downloads/news_%d.png'%(s//per+1)
    sheet.save(out); print(out,sheet.size,len(chunk))
