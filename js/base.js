'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keymap={calc:'M3 3h18v18H3z M7 7h10 M7 11h1m4 0h1m4 0h.1M7 15h1m4 0h1m4 0v3M7 18h1m4 0h1',pulse:'M2 12h5l3-9 4 18 3-9h5',compare:'M4 19V8h4v11H4zM10 19V3h4v16h-4zM16 19V11h4v8z',calendar:'M3 5h18v16H3zM3 10h18M8 3v5m8-5v5M7 14h3m4 0h3m-10 3h3',wind:'M2 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3',flow:'M9 3h6v5H9zM2 16h7v5H2zM15 16h7v5h-7zM12 8v4H5v4m7-4h7v4',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',scope:'M3 3h18v15H3z M3 11h4l2-5 3 9 3-6 2 2h4 M8 21h8 M12 18v3',book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',file:'M5 3h10l4 4v14H5z M14 3v6h5M9 13h6M9 17h5',db:'M3 6c0-5 18-5 18 0S3 11 3 6v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',quiz:'M2 9l10-5 10 5-10 5L2 9zm4 3v5q6 5 12 0v-5m4-3v7',right:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',down:'M6 9l6 6 6-6',menu:'M3 5h18M3 12h18M3 19h18',help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.3 1-1.5 1-1.5 2.5M12 17h.01',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z',save:'M5 3h14v18l-7-5-7 5z',reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 16V3M7 8l5-5 5 5M4 16v5h16v-5',plus:'M12 4v16m-8-8h16',minus:'M4 12h16',close:'M5 5l14 14M19 5 5 19',play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',zoom:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',search:'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0m-2 5 6 6',chart:'M3 3v18h18M6 7l4 5 4-2 6 7',sliders:'M3 7h4m4 0h10M3 17h11m4 0h3 M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',body:'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 21l1-7-5-3 1-2 7 2 7-2 1 2-5 3 1 7',check:'M4 12l5 5L20 6',edit:'M14 5l5 5M3 21l5-1L21 7l-4-4L4 16z',print:'M6 9V3h12v6m-12 9H2V9h20v9h-4M6 14h12v7H6z'};
const icon=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${keymap[k]||keymap.help}"/></svg>`;
const brand=`<div class="brand"><svg viewBox="0 0 42 42" class="logo" aria-hidden="true"><rect x="0" y="0" width="42" height="42" rx="12" fill="#087871"/><g transform="translate(21 21)" stroke="#edfffb" stroke-width="1.5" fill="none">${[0,60,120].map(a=>`<ellipse rx="15.7" ry="6.5" transform="rotate(${a})"/>`).join('')}</g><circle cx="21" cy="21" r="3" fill="#fff"/><circle cx="34" cy="17" r="2.7" fill="#a5efd8"/></svg><div><b>OIR Lab</b><small>내부피폭 선량평가</small></div></div>`;
const act=(id,body,css='',title='')=>`<button type="button" data-act="${esc(id)}" class="${css}" ${title?`aria-label="${esc(title)}" title="${esc(title)}"`:''}>${body}</button>`;
const ib=(id,k,title,css='flat')=>act(id,icon(k),'ib '+css,title),btn=(id,k,label,css='')=>act(id,icon(k)+label,css);
const tip=s=>s?`<button type="button" class="tip" data-tip="${esc(s)}" aria-label="${esc(s)}">?</button>`:'';
const field=(label,el,help='')=>`<div class="field" style="min-width:0"><div class="label" style="margin-bottom:5px">${label} ${tip(help)}</div>${el}</div>`;
const options=(arr,v)=>arr.map(a=>{let [x,l]=Array.isArray(a)?a:[a,a];return `<option value="${esc(x)}" ${String(x)===String(v)?'selected':''}>${esc(l)}</option>`}).join('');
const sel=(id,arr,v,label,css='')=>`<select aria-label="${esc(label)}" data-s="${id}" class="${css}">${options(arr,v)}</select>`;
const pick=(id,l,arr,v,h)=>field(l,sel(id,arr,v,l),h);
const seg=(id,arr,v)=>`<div class="seg">${arr.map(a=>act('set:'+id+':'+a[0],a[1],String(a[0])===String(v)?'sel':'')).join('')}</div>`;
const number=(id,value,label,lo=0,hi=1e15,step='any')=>`<input type="number" step="${step}" data-n="${id}" value="${value}" aria-label="${esc(label)}" min="${lo}" max="${hi}">`;
const num=(id,l,v,lo=0,hi=1e15,h='',step='any')=>field(l,number(id,v,l,lo,hi,step),h);
const range=(id,v,lo,hi,st=1,title='조절')=>`<input type="range" data-r="${id}" aria-label="${esc(title)}" min="${lo}" max="${hi}" value="${v}" step="${st}">`;
const title=(k,l,more='')=>`<div class="between"><div class="title">${icon(k)}<h2>${l}</h2></div>${more}</div>`;
const numFormat=new Intl.NumberFormat('en-US',{maximumFractionDigits:9});
const f=(n,p=4)=>!Number.isFinite(n)?'—':n===0?'0':(Math.abs(n)<.001||Math.abs(n)>=1e6)?n.toExponential(p-1).replace('e+','e'):numFormat.format(Number(n.toPrecision(p)));
const exp=(n,p=3)=>!Number.isFinite(n)?'—':n===0?'0':n.toExponential(p-1).replace('e+','e');
const pct=(v,p=3)=>f(v*100,p)+'%';
const unit=(n,u='')=>`<span class="num">${n} <span class="unit">${u}</span></span>`;
const stat=(l,n,u='',em=false)=>`<div class="stat ${em?'em':''}"><div class="label">${l}</div>${unit(n,u)}</div>`;
const tag=(s,c='')=>`<span class="tag ${c}">${s}</span>`;
const msg=(t,w=false)=>`<div class="${w?'warn':'call'}">${t}</div>`;
const details=(l,x,open=false)=>`<details class="card" ${open?'open':''}><summary>${l}</summary>${x}</details>`;
const table=(heads,rows)=>`<div class="scroller"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(v=>`<td>${v??'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const link=(doc,n,l='')=>btn('page:'+doc+':'+(doc==='p'?n+2:n),'file',l||({p:'ICRP 130 p.',b:'기초 #',r:'RHRI #'}[doc]+n),'tiny');
const go=(id,l)=>act('go:'+id,l+icon('right'),'tiny');
const head=(h,d,actions='',st='')=>`<div class="heading"><div><div class="title"><h1>${h}</h1>${st}</div>${d?`<p>${d}</p>`:''}</div><div class="actions">${actions}</div></div>`;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('oir1.'+k))??d}catch{return d}};
function remember(k,x){try{localStorage.setItem('oir1.'+k,JSON.stringify(x));return true}catch{return false}}
let timer,toastId,graphTimer;
function toast(s){$('#snack').textContent=s;$('#snack').classList.add('show');clearTimeout(toastId);toastId=setTimeout(()=>$('#snack').classList.remove('show'),3000)}
function modal(h,s,wide=false){
 stop();const el=$('#modal');$('#pop').hidden=true;el.className=wide?'wide':'';el.innerHTML=`<div class="between mh"><h2>${h}</h2>${ib('close','close','닫기')}</div><div class="mb">${s}</div>`;if(!el.open)el.showModal();el.scrollTop=0
}
function saveFile(name,data,type='text/plain'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function csv(name,rows){saveFile(name+'.csv','\uFEFF'+rows.map(a=>a.map(v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
const tabs={
 dose:['calc','선량 시뮬레이터'],multi:['pulse','다중 측정 분석'],compare:['compare','시나리오 비교'],plan:['calendar','감시 주기 설계'],
 air:['wind','호흡기 침착'],body:['flow','체내 이동'],decay:['clock','반감기와 선량'],wbc:['scope','전신계측기'],
 notes:['book','기술지침 노트'],read:['file','원문 자료실'],quiz:['quiz','용어와 퀴즈'],data:['db','핵종 관리']
};
const groups=['선량 분석','원리 실험','학습 및 자료'];
const defaults={nuc:'Co-60',route:'A',mat:'',size:5,key:32,t:7,mode:'inverse',inverse:1000,forward:10000,dose:1,method:'log',doseUnit:'mSv',span:30,ylog:'0',chart:'m',speed:1,comp:'type',sensitivity:20,past:0,gap:30,period:30,threshold:100,goal:1,count:5,interval:3,repeatI:100,fit:'wls',offset:0,searchDays:0};
let S={...defaults},ui={tab:'dose',font:read('font',16),dark:read('dark',false),level:read('level','basic')};
let caseList=read('cases',[]),catalog=new Map(),cache=new Map(),fileReport=[],dataset,row,serial=0;
const doseVal=e=>f(e*({Sv:1,mSv:1e3,'µSv':1e6}[S.doseUnit]));
const fmtDose=e=>doseVal(e)+' '+S.doseUnit;
const optUnit=()=>sel('doseUnit',['µSv','mSv','Sv'],S.doseUnit,'표시 선량 단위','shrink');
function nav(){
 const n=Object.keys(tabs).indexOf(ui.tab),group=groups[n>>2];
 $('#rail').innerHTML=brand+groups.map((h,i)=>`<section class="navgroup"><h4>${h}</h4>${Object.entries(tabs).slice(i*4,i*4+4).map(([k,[ic,l]])=>btn('go:'+k,ic,l+(k==='data'||k==='read'?`<span class="count">${k==='data'?catalog.size:310}</span>`:''),k===ui.tab?'sel':'')).join('')}</section>`).join('')+`<div class="railfoot"><div><p><i class="dot"></i>로컬 실행 중</p><small>OIR Lab 1.0 · 교육·연구용</small></div></div>`;
 $('#bar').innerHTML=`<div class="row">${ib('menu','menu','전체 메뉴','flat mobile')}${brand}<div class="trail">${group}${icon('right')}<b>${tabs[ui.tab][1]}</b></div></div><div class="tools">${seg('level',[['basic','기초'],['pro','전문가']],ui.level)}<span class="split"></span>${ib('search','search','통합 검색 /','flat barsearch')}${act('font','가<span style="font-size:1.12em">가</span>','flat ib','글자 크기와 화면 설정')}${ib('theme',ui.dark?'sun':'moon','화면 밝기 전환')}${ib('help','help','도움말','flat barhelp')}</div>`;
 $('#bottom').innerHTML=[['dose','선량'],['multi','분석'],['air','실험'],['notes','노트'],['menu','전체']].map(([k,l])=>btn(k==='menu'?'menu':'go:'+k,k==='menu'?'menu':tabs[k][0],l,(k===ui.tab||(k==='air'&&n>3&&n<8)||(k==='notes'&&n>=8)||(k==='multi'&&n>1&&n<4))?'sel':'')).join('');
}
function applyTheme(){document.documentElement.classList.toggle('large',ui.font>18);document.documentElement.classList.toggle('dark',ui.dark);document.documentElement.style.fontSize=ui.font+'px'}
function decode(s){let str=atob(s),b=new Uint8Array(str.length);for(let i=0;i<b.length;i++)b[i]=str.charCodeAt(i);return b.buffer}
for(let n of Object.keys(PACK))catalog.set(n,{source:'첨부',bytes:Math.floor(PACK[n].length*.75),get:()=>decode(PACK[n])});
function keepCache(n,d){cache.delete(n);cache.set(n,d);if(cache.size>6)cache.delete(cache.keys().next().value)}
const nameSort=new Intl.Collator('en',{numeric:true});
const sortNames=()=>[...catalog.keys()].sort(nameSort.compare);
async function selectNuc(name,state={},target='dose'){
 const ticket=++serial;
 try{
  if(!catalog.has(name))throw Error('해당 핵종을 먼저 불러오세요.');
  let d=cache.get(name)||OIR.parse(await catalog.get(name).get(),name);
  if(ticket!==serial)return;
  keepCache(name,d);dataset=d;S={...S,mat:'',...state,nuc:name};choose(true);goTab(target)
 }catch(e){modal('핵종을 열 수 없습니다',`<p>${esc(e.message)}</p><div class="space">${go('data','핵종 관리')}</div>`)}
}
function choose(adjust=false){
 let rr=dataset.rows,rows=rr.filter(x=>x.route===S.route);
 if(!rows.length){rows=rr.filter(x=>x.route===rr[0].route);S.route=rows[0].route}
 let group=rows.filter(x=>x.name===S.mat);
 if(!group.length){S.mat=(rows.find(x=>x.type==='M')||rows[0]).name;group=rows.filter(x=>x.name===S.mat)}
 row=group.find(x=>x.size===S.size)||group[0];if(row.size)S.size=row.size;
 if(!row.main[S.key])S.key=OIR.order.find(k=>row.main[k])||32;
 let a=row.main[S.key];
 if(a&&adjust){S.t=clamp(S.t,a.xs[0],a.xs.at(-1));if(S.key>=64)S.t=Math.round(S.t);if(S.t>S.span)S.span=S.t}
}
function labelMat(r){return r.type?'Type '+r.type+(r.type==='M'?' · 중간':r.type==='S'?' · 느림':r.type==='F'?' · 빠름':''):r.name==='Injection'?'혈액':'물질 '+(1+dataset.rows.filter(x=>x.route===r.route).indexOf(r))}
const descRow=(r=row)=>[S.nuc,OIR.routes[r.route],r.type?'Type '+r.type:r.name,r.size?r.size+' µm':''].filter(Boolean).join(' · ');
function condition(main=false){
 const choices=[...new Set(dataset.rows.map(r=>r.route))].sort().map(x=>[x,OIR.routes[x]]),group=dataset.rows.filter(x=>x.route===S.route);
 const mats=[...new Set(group.map(x=>x.name))].map(n=>{let m=group.find(r=>r.name===n);return [n,m.type&&group.every(r=>r.type!==m.type||r.name===n)?labelMat(m):labelMat(m)+' — '+(m.type?n.slice(m.type.length+2):n)]});
 return `<section class="card">
 ${main?title('sliders','평가 조건',seg('mode',[['inverse','측정값 → 섭취량'],['forward','섭취량 → 측정값'],['dose','목표 선량']],S.mode)):''}
 <div class="${main?'condition':'g5'}">
 ${field('핵종',act('nuclides',esc(S.nuc)+icon('down'),'pick','핵종 선택'),'기본 16종을 검색하거나 IRData 폴더를 추가합니다.')}
 ${pick('route','섭취 경로',choices,S.route,'혈중 직접입력은 전신 모델의 출발 조건입니다. 상처에 남은 양을 그대로 넣지 마세요.')}
 ${pick('mat',S.route==='A'?'흡수 유형':'화학형',mats,S.mat,'흡수 속도와 화학형에 따라 잔류량과 선량계수가 동시에 달라집니다.')}
 ${S.route==='A'?pick('size',S.size<.3?'AMTD (µm)':'AMAD (µm)',OIR.sizes.map(x=>[x,x+' µm']),S.size,'0.1 µm 이하는 열역학적 직경, 0.3 µm 이상은 공기역학적 직경입니다.'):field('입자 크기','<div class="stat" style="padding:8px">해당 없음</div>')}
 ${pick('key','측정 대상',OIR.order.filter(k=>row.main[k]).map(k=>[k,OIR.names[k]]),S.key,'측정하는 부위나 24시간 시료에 맞는 m(t)를 선택하세요. ＊ 표시는 채널 대응을 추정했습니다.')}
 ${main?num('t','경과일 (일)',S.t,S.key>=64?1:0,18250,'섭취 시점에서 측정 또는 시료 채취 종료까지입니다. 24시간 시료는 정수 일자만 씁니다.',S.key>=64?1:'any')+num(S.mode,({inverse:'측정값 (Bq)',forward:'섭취량 (Bq)',dose:'목표값 (mSv)'})[S.mode],S[S.mode],0,1e15,'시료는 24시간 전체의 Bq를 사용합니다. 미검출 결과를 0으로 간주해 입력하지 마세요.'):''}
 </div>
 <div class="sub"><span class="dot" style="margin-right:0"></span><span>${esc(row.name)}　·　f<sub>A</sub> ${f(row.fa,3)}</span> <span class="rjust">e(50) = <b>${exp(row.e,4)} Sv/Bq</b>　·　${esc(catalog.get(S.nuc).source)} IRD</span></div>
 ${ui.level==='pro'?`<div class="row gap">${sel('method',[['log','로그값 보간'],['linear','선형 보간'],['grid','원자료 시점만']],S.method,'보간','shrink')}${optUnit()}<small>${esc(dataset.version)} · ${esc(dataset.stamp)} · 자료 행 ${row.idx+1}</small></div>`:''}
 ${S.nuc==='H-3'||S.route==='V'||S.key===2||catalog.get(S.nuc).source!=='첨부'?'<div class="warn gap">추가 자료의 채널과 단위를 공식 뷰어에서 확인하세요. HTO의 Bq/L 등 특수 단위는 자동 계산에서 제외합니다.</div>':''}
 </section>`
}
function val(){return S.nuc==='H-3'||(S.key>=64&&!Number.isInteger(S.t))?null:OIR.solve(row,S.key,S.t,S[S.mode],S.mode,S.method)}
const nameKey=k=>OIR.names[k]||String(k);
function stop(){clearInterval(timer);timer=null;const b=$('[data-act="play"]');if(b){b.innerHTML=icon('play');b.title='재생';$$('.moving').forEach(x=>x.classList.remove('moving'));b.setAttribute('aria-label','재생')}}
function hasError(){
 return Boolean($('#work input:invalid,#work input.invalid'))
}
function contextInfo(){return `<div class="small">${esc(descRow())} · ${nameKey(S.key)} · ${S.method==='log'?'로그값 보간':S.method==='grid'?'원자료 시점':'선형 보간'}</div>`}

