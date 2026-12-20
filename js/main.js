'use strict';
const screens={dose:screenDose,multi:screenMulti,compare:compareScreen,plan:planScreen,air:screenAir,body:screenBody,decay:screenDecay,wbc:screenWbc,read:screenRead,notes:screenNotes,quiz:quizScreen,data:dataScreen};
const lives={dose:resultDose,multi:multiLive,compare:compareLive,plan:planLive,air:airLive,body:bodyLive,decay:decayLive,wbc:wbcLive};
function render(){
 $('#pop').hidden=true;graphs={};
 const el=$('#work');el.innerHTML=screens[ui.tab]();updateLive();
 const select=$('.index .entry.sel');if(select&&select.parentElement.scrollHeight>select.parentElement.clientHeight)select.parentElement.scrollTop=select.offsetTop-select.parentElement.offsetTop-30;
}
function fillTable(){
 const el=$('#rawTable');if(!el)return;const [h,...r]=rawRows();el.innerHTML=table(h,r.map(a=>a.map((n,j)=>j===0?act('day:'+n,f(n,6),'tiny'):f(n,6))))
}
let drag=null;
function updateLive(){
 const el=$('#live');if(!el)return;
 const prev=$('#tableDetail')?.open;
 if(hasError()){el.innerHTML=msg('표시된 입력값의 단위와 범위를 확인하세요.',true);bestFit=null;return}
 let html=S.nuc==='H-3'&&['dose','multi','compare','plan'].includes(ui.tab)?msg('HTO의 농도 단위 등 별도 처리가 필요해 H-3 계산은 지원하지 않습니다.',true):lives[ui.tab]();
 const oldTimeline=el.querySelector('.timeline');
 if(oldTimeline&&(timer||(drag&&oldTimeline.contains(drag)))){
  const tmp=document.createElement('div');tmp.innerHTML=html;
  if(tmp.querySelector('.timeline')){
   const oldBox=oldTimeline.parentNode.parentNode;
   const newBox=tmp.querySelector('.timeline').parentNode.parentNode;
   let oc=oldTimeline.parentNode,nc=tmp.querySelector('.timeline').parentNode;
   if(timer){
    oldTimeline.querySelector('input').value=nc.querySelector('input').value;
    const button=oldTimeline.querySelector('button');
    if(button.title!=='일시정지'){button.title='일시정지';button.setAttribute('aria-label','일시정지');button.innerHTML=icon('pause')}
   }
   for(let e of [...oc.children])if(e!==oldTimeline)e.remove();
   oldTimeline.querySelector('.clock').textContent=nc.querySelector('.clock').textContent;
   for(let e of [...nc.children])if(!e.classList.contains('timeline'))oc.insertBefore(e,oldTimeline);
   if(oldBox!==el&&oldBox.lastElementChild!==oc)oldBox.lastElementChild.replaceWith(newBox.lastElementChild);
   const focus=oldBox===el?oc:oldBox,focusNew=newBox===tmp?nc:newBox;
   let after=false,more=[];
   for(const e of [...el.children])if(e!==focus)e.remove();
   for(const e of [...tmp.children]){
    if(e===focusNew){after=true;continue}
    if(after)more.push(e);else el.insertBefore(e,focus)
   }
   el.append(...more);
   graphsDraw();return
  }
 }
 el.innerHTML=html;graphsDraw();
 if(prev&&$('#tableDetail')){$('#tableDetail').open=true;fillTable()}
}
function goTab(t,top=true){
 if(!screens[t])return;stop();drag=null;$('#modal').close();document.body.classList.remove('open');ui.tab=t;
 nav();render();if(top)window.scrollTo(0,0)
}
function help(){
 modal('OIR Lab 사용 안내',`<div class="stack article"><h3>7일 뒤 전신 1,000 Bq를 측정했다면</h3><p>기본 예시는 Co-60 흡입 M형 5 µm입니다. 섭취 후 7일의 전신 잔류분율 약 5.55%로 나누면 약 18,018 Bq이고, e(50)을 곱하면 약 0.112 mSv입니다.</p>
 <ol><li>핵종과 섭취 경로를 고른 뒤 실제 물질명과 시료 단위를 확인합니다.</li><li>시간 막대를 움직입니다. 측정값을 고정하는 역산과 섭취량을 고정하는 예측이 어떻게 다른지 비교합니다.</li><li>전문가 모드에서 보간 방법과 선량 단위를 설정합니다. 저장한 시나리오는 비교 탭에 모입니다.</li><li>노트나 원문으로 이동합니다. / 키로 검색하고 원문에서는 ← → 키로 페이지를 바꿉니다.</li></ol>
 ${msg('교육·연구용입니다. IRD 판독 구조와 시간축은 첨부 데이터에서 추론했습니다. 간·골격·갑상선 등 ＊ 채널명은 추정입니다. 공식 선량 기록이나 건강 판단 전 공식 OIR Viewer와 기관 절차를 통해 독립 검토하세요.',true)}
 <div class="row">${go('data','핵종 추가')+go('notes','노트')+go('read','원문')+act('resume','설정 열기','tiny')}</div>${refLinks()}</div>`)
}
function fontModal(){
 modal('글자 크기와 화면',`<div class="stack"><div class="between"><b>본문 크기</b><div class="row">${ib('fontMin','minus','작게','')+tag(ui.font+' px')+ib('fontPlus','plus','크게','')}</div></div>${act('fontReset','기본 크기 16 px')}<p class="desc">모바일에서는 하단 전체 메뉴를 열어 모든 실험과 원문으로 이동할 수 있습니다.</p>${btn('theme',ui.dark?'sun':'moon',ui.dark?'밝은 화면':'어두운 화면')+btn('help','help','사용 안내')}</div>`)
}
function change(id,v){
 if(id==='level'){ui.level=v;remember('level',v);nav();render();return}
 if(id==='book'){pageQ='';onlyMarks=false;page(v,reader[v]);return}
 if(id==='viewMode'){viewMode=v;mag=100;render();return}
 if(id.startsWith('lab.')){
  let k=id.slice(4),l=labs[ui.tab];l[k]=typeof l[k]==='number'?+v:v;
  if(k==='kind')render();else{if(k==='particle')$('[data-r="lab.particle"]').value=v;updateLive()}return
 }
 S[id]=typeof defaults[id]==='number'?+v:v;
 if(id==='speed')return;
 if(['route','size','mat','key'].includes(id)){if(id==='route')S.mat='';choose(true)}
 if(id==='span'&&S.t>S.span)S.t=Math.min(S.span,getMax());
 render()
}
function play(){
 if(timer)return stop();
 let el=$('.timeline input');if(!el||hasError())return;
 let id=el.dataset.r,min=+el.min,max=+el.max,t=+el.value;
 if(max<=min)return toast('해당 시료에는 재생 가능한 다른 시점이 없습니다.');
 if(t>=max)t=min;
 const dates=id==='t'&&S.method==='grid'?row.main[S.key].xs.filter(x=>x>=min&&x<=max):null;
 timer=setInterval(()=>{
 let delta=Math.max(id==='t'&&S.key>=64?1:0,(max-min)*S.speed/100);
 let next=dates?(dates.find(v=>v>t+1e-10)??max):t+delta;
 if(id==='t'&&S.key>=64)next=Math.round(next);
 t=Math.min(max,next);
 if(id==='t')moveTime(t);else{labs[ui.tab][id.slice(4)]=+t.toFixed(6);$('[data-n="'+id+'"]').value=+t.toFixed(6);updateLive()}
 if(t>=max||!$('.timeline'))stop()
 },100);
}
function showTip(el){
 let b=el.getBoundingClientRect(),p=$('#pop');p.textContent=el.dataset.tip;p.hidden=false;
 p.style.left=clamp(b.left-80,8,innerWidth-p.offsetWidth-8)+'px';p.style.top=(b.bottom+p.offsetHeight+12<innerHeight?b.bottom+7:b.top-p.offsetHeight-7)+'px'
}
function loadCase(x){
 const o=x?.settings;
 if(!o||!catalog.has(o.nuc))return toast('이 핵종의 자료를 먼저 추가하세요.');
 const a={...defaults};
 for(let k in a){
   if(typeof o[k]!==typeof a[k])return toast('조건 파일 형식이 올바르지 않습니다.');
   if(typeof o[k]==='number'&&(!Number.isFinite(o[k])||o[k]<0&&k!=='offset'||Math.abs(o[k])>1e15))return toast('수치 범위 오류');
   a[k]=o[k]
 }
 if(!['mSv','µSv','Sv'].includes(a.doseUnit)||!['forward','inverse','dose'].includes(a.mode)||!['log','grid','linear'].includes(a.method)||!['m','M','z'].includes(a.chart)||a.count>5000||a.searchDays>180||!Number.isInteger(a.searchDays)||a.speed>4||a.speed<=0||a.period>18250||a.t>18250||!OIR.order.includes(a.key)||!OIR.sizes.includes(a.size))return toast('지원하지 않는 조건입니다.');
 selectNuc(a.nuc,a,'dose').then(()=>{if(dataset.stamp!==x.version)toast('저장 당시와 데이터 판본이 다릅니다. 조건을 다시 검토하세요.')})
}
function transfer(kind){
 const d=OIR.wbc(labs.wbc);
 if(kind==='sendAir'){let l=labs.air;S.size=DEP[l.breath][l.particle][0];S.route='A';S.mat='';S.mode='forward';S.forward=+(l.con*l.dur*[.54,1.5,1.2][l.breath]/l.pf).toPrecision(12)}
 else if(kind==='sendWBC'){S.key=32;S.mode='inverse';S.inverse=+d.A.toPrecision(9)}
 else{S.key=32;S.threshold=+d.MDA.toPrecision(9)}
 choose(true);goTab(kind==='sendMDA'?'plan':'dose');toast('적용했습니다. 핵종과 측정 조건이 일치하는지 확인하세요.')
}
function resetSample(){
 S={...defaults};selectNuc('Co-60')
}
function doAction(action){
 const [id,x,y]=action.split(':');
 if(!['play','zoom','cancelFiles'].includes(id))stop();
 switch(id){
 case 'go':return goTab(x);
 case 'set':return change(x,y);
 case 'close':return $('#modal').close();
 case 'menu':return document.body.classList.toggle('open');
 case 'theme':ui.dark=!ui.dark;remember('dark',ui.dark);applyTheme();if($('#modal').open)$('#modal').close();nav();return render();
 case 'font':return fontModal();
 case 'fontPlus':case 'fontMin':case 'fontReset':
 ui.font=id==='fontReset'?16:clamp(ui.font+(id==='fontPlus'?1:-1),14,22);remember('font',ui.font);applyTheme();graphsDraw();return fontModal();
 case 'help':return help();
 case 'find':$('#allQ').value=x;$('#allResults').innerHTML=unified(x);return;
 case 'search':modal('통합 검색',searchBox('allQ','핵종·메뉴·노트·원문 검색')+`<div id="allResults" class="space">${unified('')}</div>`);return $('#allQ').focus();
 case 'reset':return resetSample();
 case 'pin':pinCase();if(ui.tab==='compare')render();return;
 case 'export':return exportDose();
 case 'print':$('#modal').close();return window.print();
 case 'curveCSV':case 'singleCSV':case 'json':return doExport(id);
 case 'nuclides':return nucPicker();
 case 'nuc':$('#modal').close();return selectNuc(x,{},['multi','compare','plan'].includes(ui.tab)?ui.tab:'dose');
 case 'nnext':case 'nprev':fileOffset=Math.max(0,fileOffset+(id==='nnext'?60:-60));$('#list').innerHTML=catalogList(nucQuery,fileOffset);return;
 case 'row':row=dataset.rows[+x];S.route=row.route;S.mat=row.name;if(row.size)S.size=row.size;choose(true);return goTab('dose');
 case 'play':return play();
 case 'zoom':return expandPlot(x);
 case 'firstValid':{let ss=row.main[S.key];let t=ss.xs.find((d,i)=>ss.ys[i]>0);if(t==null)return toast('양의 분율이 없습니다.');S.t=t;return render()}
 case 'day':S.t=+x;if(S.t>S.span)S.span=S.t;return goTab('dose');
 case 'demo':obsText=demoObs();return render();
 case 'refit':return updateLive();
 case 'fitCSV':if(!bestFit||hasError())return toast('유효한 관측 자료를 입력하세요.');return csv('OIR_fit',[[descRow(),S.fit,'I Bq',bestFit.I,'E Sv',bestFit.E,'시점 보정',bestFit.lag],['일','대상','M','표준불확도','m','예측 Bq','표준잔차'],...bestFit.values.map(o=>[o.t,nameKey(o.key),o.M,o.s,o.m,o.pred,o.res])]);
 case 'load':return loadCase(caseList[+x]);
 case 'del':caseList.splice(+x,1);remember('cases',caseList);return render();
 case 'casesCSV':return csv('OIR_cases',[['조건','대상','경과일','M Bq','I Bq','E Sv','자료일시','입력설정'],...caseList.map(c=>[c.label,c.sample,c.t,c.M,c.I,c.E,c.version,JSON.stringify(c.settings)])]);
 case 'sum':$('#sum').innerHTML=`<div class="stack space">${msg('서로 독립된 섭취만 선택하세요. 같은 사건의 대안 시나리오와 반복 측정은 중복 합산하면 안 됩니다.',true)}${caseList.map((c,i)=>`<label><input type="checkbox" class="summand" value="${i}"> ${i+1}. ${esc(c.label)} · ${c.t}일 · ${fmtDose(c.E)}</label>`).join('')}<b id="totalDose">합계 0</b></div>`;return;
 case 'labReset':labs[ui.tab]={...presets[ui.tab]};return render();
 case 'sendAir':case 'sendWBC':case 'sendMDA':return transfer(id);
 case 'folder':case 'many':case 'resume':return $('#'+id).click();
 case 'validate':return importList([...catalog.entries()].map(([n,q])=>({...q,name:n+'.ird'})),true);
 case 'clearFiles':if(fileBusy||runningCheck)return toast('검사 중지 후 실행하세요.');for(let k of catalog.keys())if(!PACK[k]){catalog.delete(k);cache.delete(k)}scanText='추가한 목록을 비웠습니다. 원본 파일은 유지됩니다.';fileReport=[];if(!catalog.has(S.nuc))return selectNuc('Co-60',{},'data');nav();return render();
 case 'cancelFiles':if(!fileBusy)return toast('검사가 실행 중이지 않습니다.');abortFiles=true;return;
 case 'verifyRefs':return verifyRefs();
 case 'templateRefs':return clearCheck([S.nuc,row.idx+1,S.key,S.t,'m','',1].join(','));
 case 'exampleRefs':return clearCheck(demoChecks);
 case 'reportRefs':return reportRows.length?csv('OIR_Reference_Check',[checkTitles,...reportRows]):toast('수치 대조를 먼저 실행하세요.');
 case 'cancelRefs':if(runningCheck)cancelCheck=true;else toast('진행 중인 수치 대조가 없습니다.');return;
 case 'rowCSV':case 'rawCSV':case 'organCSV':case 'scanCSV':return dataCSV(id);
 case 'license':return modal('OIR Data Viewer',`<div class="reading">${esc(LICENSE)}</div>`);
 case 'note':case 'nextNote':case 'prevNote':noteNo=id==='note'?+x:(noteNo+(id==='nextNote'?1:-1)+NOTES.length)%NOTES.length;remember('noteNo',noteNo);goTab('notes');if(innerWidth<771)$('.article').scrollIntoView();return;
 case 'done':done=done.includes(noteNo)?done.filter(i=>i!==noteNo):[...done,noteNo];remember('done',done);return render();
 case 'saveNotes':return saveFile('OIR_Notes.md','# OIR Lab · 학습 노트\n\n'+NOTES.map(([part,p,h,w,ex,formula,adv,tab,b,r],i)=>`## ${part} ${h} ${done.includes(i)?'✓':''}\n\n${w}\n\n${formula}\n\n${ex}\n\n${adv}\n\nICRP 130 p.${p} · 기초 #${b} · RHRI #${r}\n\n내 메모　${memo[i]||''}\n`).join('\n')+'\n## 참고 자료\n\n'+refs.map(([h,l])=>`- [${h}](${l})`).join('\n'));
 case 'page':return page(x,+y);
 case 'prevPage':case 'nextPage':return page(reader.book,reader[reader.book]+(id==='nextPage'?1:-1));
 case 'focus':focusRead=!focusRead;return render();
 case 'smaller':case 'larger':case 'fitpage':mag=id==='fitpage'?100:clamp(mag+(id==='larger'?25:-25),50,350);return render();
 case 'bookmark':{const k=reader.book+reader[reader.book];bookmarks=bookmarks.includes(k)?bookmarks.filter(a=>a!==k):[...bookmarks,k];remember('marks',bookmarks);return render()}
 case 'marks':onlyMarks=!onlyMarks;return render();
 case 'answer':answers[question]=+x;return render();
 case 'nextQuiz':case 'prevQuiz':question=(question+(id==='nextQuiz'?1:-1)+QUIZ.length)%QUIZ.length;return render();
 case 'quizReset':answers={};question=0;return render()
 }
}
document.addEventListener('click',e=>{
 const tipEl=e.target.closest('[data-tip]');if(tipEl){showTip(tipEl);return}$('#pop').hidden=true;
 if(e.target===$('#veil'))document.body.classList.remove('open');
 const b=e.target.closest('[data-act]');if(b){doAction(b.dataset.act);return}
});
document.addEventListener('pointerover',e=>{if(e.target.dataset?.tip)showTip(e.target)});
document.addEventListener('pointerout',e=>{if(e.target.dataset?.tip&&e.pointerType==='mouse')$('#pop').hidden=true});
document.addEventListener('focusin',e=>{if(e.target.dataset?.tip)showTip(e.target);else $('#pop').hidden=true});
window.addEventListener('scroll',()=>$('#pop').hidden=true,{passive:true});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){document.body.classList.remove('open');$('#pop').hidden=true;stop()}
 if($('#modal').open||e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='/'){e.preventDefault();doAction('search')}
 if(e.key==='Enter'&&e.target.matches('.organ'))doAction(e.target.dataset.act);
 if(ui.tab==='read'&&['ArrowLeft','ArrowRight'].includes(e.key))doAction(e.key==='ArrowLeft'?'prevPage':'nextPage')
});
document.addEventListener('toggle',e=>{if(e.target.id==='tableDetail'&&e.target.open)fillTable()},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
document.addEventListener('pointerdown',e=>{if(e.target.matches('input[type=range]')){stop();drag=e.target}});
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>{if(drag){drag=null;requestAnimationFrame(()=>updateLive())}});
let schedule=0,debounce;
document.addEventListener('input',e=>{
 const el=e.target,q=el.value;
 if(el.id==='filter'){nucQuery=q;fileOffset=0;$('#list').innerHTML=catalogList(q);return}
 if(el.id==='controlText'){controlText=q;reportRows=[];checkProgress='';$('#checkTable').innerHTML='';$('#checkProgress').textContent='';return}
 if(el.id==='memo'){memo[noteNo]=q;$('#saved').textContent=remember('memo',memo)?'저장됨':'이 창에서만 유지됩니다. 내 메모 저장을 사용하세요.';return}
 if(el.id==='noteQ'){noteQ=q;$('#noteList').innerHTML=noteList(q);return}
 if(el.id==='pageQ'){pageQ=q;$('#bookList').innerHTML=bookList();return}
 if(el.id==='terms'){$('#termList').innerHTML=termList(q);return}
 if(el.id==='allQ'){clearTimeout(debounce);debounce=setTimeout(()=>{if($('#allResults'))$('#allResults').innerHTML=unified(q)},120);return}
 if(el.id==='obs'){obsText=q;clearTimeout(debounce);bestFit=null;debounce=setTimeout(()=>{if(ui.tab==='multi')updateLive()},155);return}
 let k=el.dataset.n||el.dataset.r;if(!k)return;stop();
 if(q===''||!el.validity.valid){el.classList.add('invalid');if(el.closest('#live')){if($('#pastCalc'))$('#pastCalc').innerHTML=msg('값의 범위를 확인하세요.',true)}else updateLive();return}
 el.classList.remove('invalid');
 if(k.startsWith('lab.'))labs[ui.tab][k.slice(4)]=+q;else S[k]=+q;
 if(['sensitivity','past','gap'].includes(k)&&$('#pastCalc')){$('#pastCalc').innerHTML=hasError()?msg('입력 범위를 확인하세요.',true):pastCalc();return}
 if(el.dataset.r){
  const twin=$('[data-n="'+k+'"],[data-s="'+k+'"]');if(twin)twin.value=q;
  if(k==='t'){moveTime(+q);return}
 }else{let r=$('[data-r="'+k+'"]');if(r)r.value=q}
 cancelAnimationFrame(schedule);schedule=requestAnimationFrame(()=>updateLive());
});
document.addEventListener('change',async e=>{
 let el=e.target;
 if(el.dataset.s){stop();change(el.dataset.s,el.value);return}
 if(el.id==='pnum')return page(reader.book,+el.value);
 if(el.id==='resume'){const fl=el.files[0];el.value='';if(!fl)return;$('#modal').close();try{if(fl.size>50000)throw Error();const o=JSON.parse(await fl.text());if(o.app!=='OIR1')throw Error();loadCase(o)}catch{toast('OIR Lab에서 저장한 JSON 파일을 선택하세요.')}return}
 if(el.id==='folder'||el.id==='many'){const files=Array.from(el.files);el.value='';return importList(files)}
 if(el.classList.contains('summand'))$('#totalDose').textContent='합계 '+fmtDose($$('.summand:checked').reduce((s,c)=>s+caseList[c.value].E,0))
});
document.addEventListener('dragover',e=>{if($('#drop')){e.preventDefault();$('#drop').classList.add('over')}});
document.addEventListener('dragleave',()=>$('#drop')?.classList.remove('over'));
document.addEventListener('drop',async e=>{
 if(!$('#drop'))return;e.preventDefault();$('#drop').classList.remove('over');
 const items=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),files=[...e.dataTransfer.files];
 if(!items.some(x=>x.isDirectory))return importList(files);
 const entries=[];async function collect(d){if(d.isFile){entries.push(await new Promise((y,n)=>d.file(y,n)));return}const r=d.createReader();for(;;){let list=await new Promise((y,n)=>r.readEntries(y,n));if(!list.length)break;for(let q of list)await collect(q)}}
 try{for(const q of items)await collect(q);importList(entries)}catch{toast('폴더 선택 버튼으로 다시 불러오세요.')}
});
window.addEventListener('resize',()=>{clearTimeout(graphTimer);graphTimer=setTimeout(graphsDraw,90)});
applyTheme();dataset=OIR.parse(decode(PACK[S.nuc]),S.nuc);keepCache(S.nuc,dataset);choose(true);goTab('dose');loadDirectory();

