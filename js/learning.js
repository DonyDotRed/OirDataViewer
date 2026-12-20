'use strict';
const books={p:'ICRP 130',b:'기초 이론',r:'RHRI'};
const TOC={
 p:[[1,'표지·발행 정보'],[3,'표제지'],[5,'목차'],[7,'초대 편집글'],[11,'초록'],[13,'서문'],[17,'용어집'],[37,'1 서론·방호량'],[53,'2 작업자 감시와 평가'],[59,'3 생리역동학·선량계산'],[61,'3.2 호흡기 모델'],[77,'3.3 소화관 모델'],[83,'3.4 피부와 상처'],[86,'3.5 전신 모델'],[89,'3.6–7 개입·선량계산'],[97,'4 개인·작업장 측정'],[103,'5 감시 프로그램'],[111,'6 후향 평가·검증'],[118,'6.4 자료 처리'],[123,'6.5 불확도'],[135,'7 원소·핵종 자료'],[139,'참고문헌'],[151,'부록 A 호흡기 개정'],[158,'표 A.2 영역별 침착'],[167,'A.3 흡수·용해'],[185,'부록 B 전신 모델의 발전'],[191,'권말 정보']],
 b:[[1,'표지'],[2,'정의와 경로'],[4,'평가 절차'],[6,'섭취잔류분율'],[8,'I-131 계수'],[9,'선원–표적'],[12,'격실과 요오드'],[16,'호흡기와 흡수'],[21,'기체·증기'],[22,'소화기·전신'],[25,'적분과 예탁선량'],[28,'측정법'],[30,'전신계수기'],[34,'생체시료 분석'],[37,'공기시료'],[39,'측정법 비교'],[40,'감시와 불확도'],[42,'맺음말']],
 r:[[1,'표지·목차'],[3,'내부피폭 개요'],[6,'체내·체외 측정'],[9,'생리역동학'],[12,'입자와 증기'],[15,'호흡기'],[22,'입자 제거·흡수'],[27,'소화기'],[32,'상처'],[34,'전신'],[36,'잔류와 배설'],[38,'섭취량 추정'],[40,'예탁선량·계수'],[45,'OIR'],[46,'개정 호흡기'],[53,'HATM·선량계산'],[55,'z(t)·공식 뷰어'],[59,'C-14'],[61,'코발트'],[63,'I-131'],[65,'Cs-137'],[67,'우라늄'],[71,'일반인 EIR'],[76,'맺음말']]
};
const refs=[
 ['ICRP 130 · 방법론', 'https://icrp.org/publication.asp?id=ICRP+Publication+130'],
 ['식 3.3·3.5 정오표','https://icrp.org/docs/P130_Corrigendum.pdf'],
 ...[134,137,141,151,158].map(n=>['ICRP '+n+(n===158?' · 일반인':' · 작업자'),'https://icrp.org/publication.asp?id=ICRP+Publication+'+n]),
 ['IAEA · OIR Viewer 예제 10–12쪽','https://nucleus.iaea.org/sites/orpnet/training/InternalDosimetry_old/Shared%20Documents/Unit10_ICRPDataviewer_Software_InternalDosimetry.pdf#page=12'],
 ['ICRP · Co-60 F형 예제 4쪽','https://www.icrp.org/admin/IDTC2024%20_Software-Installation_v1.0.pdf#page=4'],
 ['IAEA GSG-7 · 직업피폭 방호','https://www.iaea.org/publications/11113/occupational-radiation-protection']
];
const refLinks=()=>`<div class="row">${refs.map(([a,b])=>`<a class="btn tiny" rel="noopener noreferrer" target="_blank" href="${b}">${a} ↗</a>`).join('')}</div>`;
const fix=`<div class="warn">공식 정오표에 따르면 식 3.3의 대괄호 뒤는 더하기(+)입니다. 식 3.5의 분자는 핵종 i의 시간적분 방사능이며 분모는 초기 모핵종의 격실별 방사능 합입니다. <a href="${refs[1][1]}" target="_blank" rel="noreferrer">정오표 열기</a></div>`;
let noteNo=read('noteNo',0),done=read('done',[]),memo=read('memo',{}),bookmarks=read('marks',[]),question=0,answers={},noteQ='',pageQ='',reader=read('reader',{book:'p',p:5,r:1,b:1}),viewMode='pic',mag=100,focusRead=false,onlyMarks=false;
const normalize=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s­\-·]/g,'');
const searchBox=(id,l,v='')=>`<input type="search" aria-label="${esc(l)}" placeholder="${esc(l)}" id="${id}" value="${esc(v)}" autocomplete="off">`;
function noteList(q=''){return NOTES.map((a,i)=>normalize(a.join(' ')).includes(normalize(q))?act('note:'+i,`<small>${done.includes(i)?'✓ ':''}${a[0]}</small><b>${a[2]}</b>`,'entry '+(i===noteNo?'sel':'')):'').join('')||'<p class="small">검색 결과가 없습니다.</p>'}
function screenNotes(){
 let [part,page,h,why,ex,formula,adv,tab,b,r]=NOTES[noteNo];
 return head('기술지침 노트','보고서 1~7장과 부록 A·B, 두 강의를 연결한 50개 학습 주제입니다.',btn('saveNotes','download','내 메모 저장'))+
 `<div class="bookgrid"><section class="card index"><div class="between"><b>학습 목차</b>${tag(done.length+' / '+NOTES.length)}</div><div class="bar" style="margin-bottom:12px"><i style="width:${done.length*2}%"></i></div>${searchBox('noteQ','주제·본문 검색',noteQ)}<div class="scroller gap" id="noteList">${noteList(noteQ)}</div></section>
 <div class="stack"><article class="card article"><div class="between">${tag(part+'　·　'+(noteNo+1)+' / 50')}<div class="row">${ib('prevNote','left','이전 노트','')+ib('nextNote','right','다음 노트','')}</div></div>
 <h2>${h}</h2><p class="lead">${why}</p><div class="math">${formula}</div><h3>숫자와 사례로 보기</h3><p>${ex}</p>
 <details class="space" ${ui.level==='pro'?'open':''}><summary>전문가 확인 사항</summary><p>${adv}</p></details>
 ${part==='3.7'?fix:''}<hr class="rule"><div class="between"><div class="row">${link('p',+page)}${link('b',+b)}${link('r',+r)}</div>${btn('go:'+tab,tabs[tab][0],tabs[tab][1],'pri')}</div>
 <hr class="rule"><h3>내 메모</h3><textarea id="memo" class="gap" aria-label="내 메모" placeholder="이 브라우저에 자동으로 저장합니다. 개인식별정보는 입력하지 마세요.">${esc(memo[noteNo])}</textarea>
 <div class="between space"><small id="saved">현재 기기에 저장</small>${btn('done','check',done.includes(noteNo)?'완료 취소':'학습 완료',done.includes(noteNo)?'':'pri')}</div></article>
 ${details('공식 자료와 확인 링크',refLinks())}</div></div>`
}
const pageLabel=(k,n)=>k==='p'?n>2&&n<=190?'p.'+(n-2)+' · PDF '+n:'PDF '+n:'#'+n;
function pageName(k,n){return [...TOC[k]].reverse().find(q=>q[0]<=n)[1]}
const textIndex=Object.entries(PAGES).flatMap(([k,arr])=>arr.map((s,i)=>({k,n:i+1,s:s.replace(/\s+/g,' '),txt:normalize(s+' '+pageName(k,i+1))})));
function searchPages(q='',book='',marks=false){
 const key=normalize(q);
 return textIndex.filter(a=>(!book||book===a.k)&&(!marks||bookmarks.includes(a.k+a.n))&&a.txt.includes(key)).map(({k,n,s})=>{
 const where=s.toLowerCase().indexOf(q.toLowerCase()),at=Math.max(0,where-22);
 return act('page:'+k+':'+n,`<b>${books[k]}　${pageLabel(k,n)}</b><small>${esc(pageName(k,n))} · ${esc(s.slice(at,at+72)||'원문 이미지')}</small>`,'entry '+(k===reader.book&&reader[k]===n?'sel':''))
 }).join('')||msg('표제어나 본문에서 일치하는 페이지가 없습니다.')
}
function bookList(){
 let k=reader.book;
 if(pageQ||onlyMarks)return searchPages(pageQ,onlyMarks?'':k,onlyMarks);
 return TOC[k].map(([n,name])=>act('page:'+k+':'+n,`<small>${pageLabel(k,n)}</small><b>${name}</b>`,'entry '+(pageName(k,reader[k])===name?'sel':''))).join('')
}
function screenRead(){
 let k=reader.book,n=reader[k],max=PAGES[k].length,src=k+n,txt=PAGES[k][n-1],path={p:'ICRP130',b:'Basics',r:'RHRI'}[k],standalone=typeof INLINE!=='undefined';
 const original=standalone?'':`<a class="btn tiny" href="originals/${path}.pdf#page=${n}" target="_blank">PDF ↗</a>${k!=='p'?`<a class="btn tiny" href="originals/${path}.ppt${k==='r'?'x':''}" download>원본 PPT${k==='r'?'X':''}</a>`:''}`;
 return head('원문 자료실',focusRead?'':'보고서 192쪽 · 기초 이론 42장 · RHRI 76장',seg('book',Object.entries(books),k))+
 `<div class="${focusRead?'stack':'bookgrid'}">${focusRead?'':`<section class="card index"><div class="between"><b>자료 목차</b>${btn('marks','save','책갈피 '+bookmarks.length,'tiny '+(onlyMarks?'pri':''))}</div>${searchBox('pageQ','문서 안에서 찾기',pageQ)}<div id="bookList" class="scroller gap">${bookList()}</div></section>`}
 <div class="stack"><section class="card"><div class="between"><div><b>${pageName(k,n)}</b><div class="small">${books[k]} · ${pageLabel(k,n)} / ${max}</div></div><div class="row">${seg('viewMode',[['pic','원문'],['text','텍스트']],viewMode)}${ib('bookmark','save','책갈피 전환',bookmarks.includes(src)?'pri':'')}${ib('focus','zoom',focusRead?'목차 보기':'넓게 보기','')}</div></div>
 <div class="between readerbar" style="margin-bottom:12px"><div class="row">${ib('prevPage','left','앞 페이지','')}<input id="pnum" aria-label="파일 쪽 번호" type="number" min="1" max="${max}" value="${n}" style="width:72px">${ib('nextPage','right','뒤 페이지','')}</div>
 <div class="row">${ib('smaller','minus','축소','tiny')}${act('fitpage',mag+'%','tiny','원래 크기')}${ib('larger','plus','확대','tiny')}${original}</div></div>
 ${k==='p'&&[89,90,91].includes(n)?fix:''}
 ${viewMode==='pic'?`<div class="sourcepage"><img alt="${books[k]} ${n}쪽" style="width:${mag}%" src="${standalone?'data:image/webp;base64,'+INLINE[src]:'reader/'+src+'.webp'}"></div>`:`<div class="reading scroller" style="max-height:72vh;font-size:${mag}%">${esc(txt||'추출되는 글자가 없는 쪽입니다. 원문 버튼으로 확인하세요.')}</div>`}
 <div class="between space"><div class="row">${btn('prevPage','left','이전','tiny')}${act('nextPage','다음'+icon('right'),'tiny')}</div>${go('notes','기술지침 노트')}</div>
 <p class="mini gap">숫자 입력란은 파일 순서입니다. 원문은 페이지별로 렌더링했습니다. 검색용 추출문에서 기호·수식·표와 그림 속 글자가 누락될 수 있으므로 원문을 확인하세요.</p></section>
 ${details('전체 자료와 출처',`<p class="desc">ICRP 130 (2015) · Occupational Intakes of Radionuclides, Part 1. 저작권은 ICRP 및 원저자에게 있습니다. 교육자료는 첨부한 20261216 기초 이론과 RHRI 강의입니다. 정적 렌더링에서 달라질 수 있는 수식·애니메이션은 ZIP의 originals 폴더에 보존된 원본을 참조하세요.</p><div class="space">${refLinks()}</div>`)}
 </div></div>`
}
function page(k,n){
 const current=ui.tab==='read';
 reader.book=k;reader[k]=clamp(Math.round(n||1),1,PAGES[k].length);remember('reader',reader);
 if(!current){pageQ='';onlyMarks=false}
 goTab('read',!current);if(current||innerWidth<771){const top=$('.readerbar');if(top&&(top.getBoundingClientRect().top<50||top.getBoundingClientRect().top>innerHeight*.7))top.scrollIntoView({block:'start'})}
}
function quizScreen(){
 const [q,choices,correct,why]=QUIZ[question],ans=answers[question],score=Object.entries(answers).filter(([i,n])=>QUIZ[i][2]===n).length;
 return head('용어와 퀴즈','핵심 용어를 검색하고 계산과 해석을 연습합니다.',btn('quizReset','reset','다시 풀기'))+
 `<div class="duo"><section class="card">${title('quiz','확인 문제 '+(question+1)+' / '+QUIZ.length,tag('정답 '+score+' · 응답 '+Object.keys(answers).length))}
 <p style="font-size:1.08rem"><b>${q}</b></p><div class="stack space">${choices.map((c,i)=>act('answer:'+i,(i+1)+'. '+c,i===ans?'pri':'')).join('')}
 ${ans!=null?msg((ans===correct?'정답입니다. ':'정답은 '+(correct+1)+'번입니다. ')+why,ans!==correct):''}
 <div class="between">${btn('prevQuiz','left','이전 문제')}${act('nextQuiz','다음 문제'+icon('right'),'pri')}</div></div></section>
 <section class="card">${title('book','핵심 용어',tag(TERMS.length+'개','gray'))}${searchBox('terms','용어와 설명 검색')}<div id="termList" class="scroller space" style="max-height:55vh">${termList('')}</div></section></div>`
}
function termList(q){return TERMS.filter(a=>normalize(a.join(' ')).includes(normalize(q))).map(a=>`<details style="padding:12px 0;border-bottom:1px solid var(--line)" ${q?'open':''}><summary>${a[0]}</summary><p class="desc">${a[1]}</p></details>`).join('')||msg('검색 결과가 없습니다.')}
function unified(q){
 if(!q)return `<p class="small">추천 검색어</p><div class="row gap">${['Co-60','반감기','AMAD','소변','bioassay','Table A.2'].map(v=>act('find:'+v,v,'tiny')).join('')}</div>`;
 return `<div class="row">${Object.entries(tabs).filter(([k,a])=>normalize(a[1]).includes(normalize(q))).map(([k,a])=>go(k,a[1])).join('')}${sortNames().filter(n=>normalize(n).includes(normalize(q))).slice(0,15).map(n=>act('nuc:'+n,n,'tiny')).join('')}</div><h3 class="space">노트</h3><div class="scroller" style="max-height:20vh">${noteList(q)}</div><h3 class="space">전체 원문</h3><div class="scroller" style="max-height:31vh">${searchPages(q)}</div>`
}

