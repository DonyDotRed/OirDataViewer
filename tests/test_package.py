"""Checks source images, responsive navigation, and optional automatic folder import."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json,sys,time,subprocess,tempfile,shutil
BASE=Path(__file__).resolve().parents[1]
errors=[];out={}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
 out['browser']=b.version
 t=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
 t.set_default_timeout(14000)
 for name,path in [('package',BASE/'index.html')]+([('standalone',Path(sys.argv[1]))] if len(sys.argv)>1 else []):
  a=time.monotonic()
  t.goto(path.resolve().as_uri(),timeout=30000)
  t.wait_for_selector('.steps')
  out[name]={'open_ms':round(1000*(time.monotonic()-a))}
  out[name]['decoded']=t.evaluate("""async()=>{
   let ok=0;for(const [k,count] of Object.entries({p:192,b:42,r:76})){
    if(PAGES[k].length!==count)throw Error(k);
    for(let i=1;i<=count;i++){
      const img=new Image();img.src=typeof INLINE!=='undefined'?'data:image/webp;base64,'+INLINE[k+i]:'reader/'+k+i+'.webp';
      await img.decode();if(Math.max(img.naturalWidth,img.naturalHeight)<1300)throw Error(k+i);
      img.src='';ok++;
    }
   }
   return ok
  }""")
  assert out[name]['decoded']==310
  assert t.evaluate('NOTES.every(([part,p,h,q,e,f,a,s,b,r])=>tabs[s]&&+p>0&&+p+2<=192&&+b>0&&+b<=42&&+r>0&&+r<=76)')
  t.evaluate('ui.font=22;ui.dark=true;ui.level="pro";applyTheme()')
  for w in [1440,1280,1024,768,390,360,320]:
   t.set_viewport_size({'width':w,'height':820});t.wait_for_timeout(150)
   for tab in t.evaluate('Object.keys(tabs)'):
    t.evaluate('(tab)=>goTab(tab)',tab)
    width=t.evaluate("document.documentElement.scrollWidth")
    if width>w+1:errors.append([name,w,tab,width])
  t.evaluate('goTab("dose")')
  t.locator('#bottom [data-act=menu]').tap();t.wait_for_timeout(350)
  t.locator('#rail [data-act="go:read"]').tap();assert t.evaluate('ui.tab')=='read'
  out[name]['large_dark_screens']=84
  t.set_viewport_size({'width':390,'height':844})
  print('Checked',name,file=sys.stderr,flush=True)
 with tempfile.TemporaryDirectory() as td:
  root=Path(td)
  for f in ['index.html','style.css','run_local.py']:shutil.copyfile(BASE/f,root/f)
  shutil.copytree(BASE/'js',root/'js')
  (root/'IRData').mkdir()
  data=(BASE/'IRData/Co-60.ird').read_bytes()
  # A synthetic identifier for I/O testing only.
  data=data.replace(b'Co-60',b'Co-70').replace(bytes([26,2,54,48,0,0]),bytes([26,2,55,48,0,0]))
  data=data[:50]+b'70'+data[52:]
  (root/'IRData/Co-70.ird').write_bytes(data)
  (root/'IRData/Cs-99.ird').write_bytes(b'truncated')
  server=subprocess.Popen([sys.executable,str(root/'run_local.py'),'--no-browser'],stdout=subprocess.PIPE,text=True)
  try:
   url=server.stdout.readline().split()[2]
   t.goto(url)
   t.wait_for_timeout(1500)
   print(t.url,t.evaluate("typeof scanText==='string'?[scanText,fileReport]:document.body.innerText.substring(0,100)"),errors,file=sys.stderr,flush=True)
   t.wait_for_function("catalog.has('Co-70')&&!fileBusy")
   assert t.evaluate("catalog.size===17&&fileReport.some(r=>r[1]==='제외')&&catalog.get('Co-70').source==='IRData'")
   t.evaluate("selectNuc('Co-70')");assert t.evaluate("dataset.nuclide==='Co-70'&&val().I>0")
   out['loopback_file_check']='1 accepted, 1 rejected, on-demand load OK'
  finally:
   server.terminate();server.wait()
 b.close()
 out['errors']=errors
 print(json.dumps(out,ensure_ascii=False,indent=2))
 assert not errors
