import json,glob,base64,urllib.request,time
import ghauth
K=ghauth.token()
R='a7medelbia3/elbiaa-library'
def api(path):
    req=urllib.request.Request('https://api.github.com/repos/'+R+path,headers={'Authorization':'Bearer '+K,'Accept':'application/vnd.github+json','User-Agent':'x','Cache-Control':'no-cache'})
    with urllib.request.urlopen(req,timeout=120) as r: return json.load(r)
msha=api('/git/ref/heads/main')['object']['sha']
mt=api('/git/commits/'+msha)['tree']['sha']
lj=[e for e in api('/git/trees/'+mt)['tree'] if e['path']=='library.json'][0]
lib=json.loads(base64.b64decode(api('/git/blobs/'+lj['sha'])['content']))
json.dump(lib,open('/tmp/lib_now.json','w'),ensure_ascii=False)
print('main',msha[:8],'count',lib['count'])
