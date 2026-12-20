"""Optional development verification. Supply Chromium via CHROME_BIN."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json,sys,time,io,zipfile,tempfile
BASE=Path(__file__).resolve().parents[1]
URL=sys.argv[1] if len(sys.argv)>1 else (BASE/'index.html').as_uri()
errors=[];out={'screens':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
 pg=browser.new_page(viewport={'width':1440,'height':960})
 pg.set_default_timeout(9000)
 pg.on('pageerror',lambda e: errors.append(str(e)))
 pg.on('console',lambda m: errors.append(m.text[:300]) if m.type=='error' else None)
 t=time.perf_counter();pg.goto(URL);pg.wait_for_selector('.steps')
 out['open_ms']=round((time.perf_counter()-t)*1000)
 js=pg.evaluate
 act=lambda a: pg.locator('[data-act="'+a+'"]').first.click()
 def change(a,v):pg.locator('[data-s="'+a+'"]').first.select_option(str(v))
 def fill(a,v):pg.locator('[data-n="'+a+'"]').first.fill(str(v));pg.wait_for_timeout(75)
 def tab(a):pg.evaluate('(a)=>goTab(a)',a)
 def shot(a):
  if os.getenv('PREVIEW_PATH'):pg.screenshot(path=os.path.join(os.environ['PREVIEW_PATH'],a+'.png'))
 for w in [1440,1280,1024,768,390,360,320]:
  pg.set_viewport_size({'width':w,'height':880});pg.wait_for_timeout(170)
  for name in js('Object.keys(tabs)'):
   tab(name)
   metric=js('''()=>({width:document.documentElement.scrollWidth,body:document.querySelector('main').innerText.length,plot:[...document.querySelectorAll('.plot')].some(el=>/NaN|Infinity/.test(el.innerHTML))})''')
   if metric['width']>w+1 or metric['body']<24 or metric['plot']:errors.append([w,name,metric])
   if w==390 and name in ['dose','wbc','read','body','notes','air','multi']:shot(name+str(w))
   if w==1280 and name in ['dose','air','multi','body']:shot(name+str(w))
  out['screens'].append([w,12])
 pg.set_viewport_size({'width':1366,'height':880});tab('dose')
 act('set:level:pro');change('key',64);fill('t',.5);assert js('!document.querySelector(".steps")')
 fill('t',1);assert js('val().m>0')
 change('key',32);change('size',3);change('route','G');change('route','B');change('route','A');change('size',5)
 act('reset');pg.wait_for_timeout(100);fill('inverse',1000)
 assert abs(js('val().E')-.000111521804)<1e-10
 fill('inverse',-100);assert js('!document.querySelector(".steps")')
 fill('inverse',1000);fill('t',7.2);change('method','grid');assert js('!document.querySelector(".steps")')
 change('method','log');fill('t',7)
 act('set:mode:forward');fill('forward',1000);d=js('val().E');fill('t',10);assert d==js('val().E')
 act('set:mode:dose');fill('dose',2);assert abs(js('val().E')-.002)<1e-10
 act('set:mode:inverse');act('pin');tab('compare');assert js('caseList.length===1')
 act('sum');pg.locator('.summand').first.check();assert 'mSv' in pg.locator('#totalDose').inner_text()
 act('load:0');pg.wait_for_timeout(150);act('nuclides');pg.locator('#filter').fill('cs137');act('nuc:Cs-137');pg.wait_for_timeout(80)
 assert js('S.nuc')=='Cs-137'
 act('reset');pg.wait_for_timeout(80);act('play');pg.wait_for_timeout(500);act('play');assert js('S.t>7')
 pg.locator('.timeline input').scroll_into_view_if_needed();box=pg.locator('.timeline input').bounding_box()
 pg.mouse.move(box['x']+8,box['y']+12);pg.mouse.down();pg.mouse.move(box['x']+box['width']*.7,box['y']+12,steps=12);pg.mouse.up();pg.wait_for_timeout(150)
 assert 18<js('S.t')<24,js('S.t')
 pg.locator('[data-act^="zoom:"]').first.click();assert pg.locator('dialog .plot svg').count()==1;act('close')
 act('export')
 with pg.expect_download() as download:act('singleCSV')
 assert '선량계수' in Path(download.value.path()).read_text(encoding='utf-8-sig')
 with pg.expect_download() as dj:act('json')
 act('close')
 pg.locator('#resume').set_input_files(dj.value.path());pg.wait_for_timeout(100)
 pg.locator('#tableDetail summary').click();pg.wait_for_timeout(100);assert pg.locator('#rawTable tbody tr').count()>200
 tab('multi');act('demo');assert js('bestFit.values.length===5')
 act('set:fit:log');fill('searchDays',5);assert js('!!bestFit')
 pg.locator('#obs').fill('1,2,0,32');pg.wait_for_timeout(280);assert js('!bestFit')
 tab('body');change('lab.kind','gut');fill('lab.fa',.2);act('play');pg.wait_for_timeout(400);act('play')
 tab('wbc');act('sendWBC');assert js('S.mode==="inverse"')
 tab('air');act('sendAir');assert js('S.forward===960&&S.size===5&&S.route==="A"')
 tab('read');pg.locator('#pnum').fill('119');pg.locator('#pnum').press('Tab');pg.wait_for_timeout(100)
 assert js('reader.p===119')
 act('larger');act('bookmark');act('set:viewMode:text');assert 'intake' in pg.locator('.reading').inner_text()
 act('set:book:r');act('set:viewMode:pic');pg.locator('#pnum').fill('58');pg.locator('#pnum').press('Tab');pg.wait_for_selector('.sourcepage img')
 pg.wait_for_function('reader.r===58 && document.querySelector(".sourcepage img").naturalWidth>1000')
 act('set:book:b');act('nextPage');pg.wait_for_timeout(100)
 tab('notes');act('note:5');pg.locator('#memo').fill('검증 메모');act('done');assert js("memo[5]==='검증 메모'&&done.includes(5)")
 tab('quiz');act('answer:2');act('nextQuiz');assert js('question===1')
 tab('data');act('validate');pg.wait_for_function('!fileBusy');assert js('fileReport.length===16 && fileReport.every(r=>r[1]==="통과")')
 pg.locator('#refPanel summary').click();act('verifyRefs');pg.wait_for_function('!runningCheck')
 assert js('reportRows.length===30&&reportRows.every(r=>r[10]==="일치")'),js('reportRows.filter(r=>r[10]!=="일치")')
 pg.locator('#controlText').fill('Co-60,23,32,7,e,1e-9,0.1\nTh-99,1,32,1,m,.5,1\nCo-60,1,64,.5,m,.001,1')
 act('verifyRefs');pg.wait_for_function('!runningCheck')
 assert js('reportRows.map(x=>x[10]).join()')=='차이,검토,검토'
 act('exampleRefs');out['reference_test']='30 matched, 1 mismatch and 2 invalid inputs identified'
 a=io.BytesIO()
 with zipfile.ZipFile(a,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('IRData/Co-60.ird',(BASE/'IRData/Co-60.ird').read_bytes())
  z.writestr('IRData/X-123.ird',b'x'*123)
 js('catalog.delete("Co-60");cache.delete("Co-60")')
 pg.locator('#many').set_input_files({'name':'IRData.zip','mimeType':'application/zip','buffer':a.getvalue()})
 pg.wait_for_function('!fileBusy && fileReport.length===2')
 assert js('catalog.get("Co-60")?.source==="ZIP"&&fileReport[1][1]==="제외"'),js('fileReport')
 act('nuc:Co-60');pg.wait_for_timeout(100);assert js('dataset.nuclide==="Co-60"')
 tab('data')
 out['stress']=js('''async()=>{
 const total=520, b=new Uint8Array(decode(PACK['Co-60'])),items=[],enc=new TextEncoder();
 // Fabricated header identities for I/O tests only. No scientific use.
 let start=performance.now(),beat=0,prev=start,maxGap=0;
 const pulse=setInterval(()=>{const now=performance.now();maxGap=Math.max(maxGap,now-prev);prev=now;beat++},16);
 const names=[];for(let j=0;j<total;j++){
 const str=String(200+j),name='Co-'+str+'.ird',p=new Uint8Array(b.length+1);
 p.set(b.slice(0,43));p.set(enc.encode('Co-'+str),43);p.set([26,3,...enc.encode(str),0],49);p.set(b.slice(54),55);
 for(let i=315;i<p.length-6;i++)if(p[i]===26&&p[i+1]===2&&p[i+2]===54&&p[i+3]===48&&p[i+4]===0&&p[i+5]===0)p.set([26,3,...enc.encode(str),0],i);
 items.push(new File([p],name));names.push(name.slice(0,-4));if(j%10===0)await new Promise(r=>setTimeout(r,1))
 }
 let mid=performance.now();prev=mid;beat=0;maxGap=0;await importList(items);let end=performance.now();
 clearInterval(pulse);
 let n=0,t=performance.now();for(let i=0;i<100;i++){document.querySelector('#list').innerHTML=catalogList(String(2+i%8));n++}let search=(performance.now()-t)/n;
 let select=[];for(let i=0;i<15;i++){t=performance.now();await selectNuc(names[i]);select.push(performance.now()-t)}
 let vals=[];for(let i=0;i<50;i++){t=performance.now();S.t=i/2+1;updateLive();document.querySelector('#live').offsetHeight;vals.push(performance.now()-t)}
 return {total,scanEngine,added:fileReport.filter(x=>x[1]==='등록').length,bytes:items.reduce((s,f)=>s+f.size,0),ms:end-mid,beats:beat,maxGap,search_ms:search,cache:cache.size,select_median_ms:select.sort((a,b)=>a-b)[7],redraw_p50:vals.sort((a,b)=>a-b)[24],redraw_p95:vals[47],catalog:catalog.size}
 }''')
 assert out['stress']['added']==520 and out['stress']['cache']==6,out
 out['errors']=errors
 print(json.dumps(out,ensure_ascii=False,indent=2),flush=True)
 assert not errors,errors
 browser.close()
