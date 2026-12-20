'use strict';
const seq=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*(i/n));
function screenDose(){
 return head('선량 시뮬레이터','',ib('reset','reset','예시 초기화','')+btn('pin','save','비교에 저장')+btn('export','download','내보내기','pri'),tag('단일 급성 섭취'))+
 `<div class="stack">${condition(true)}<div class="stack" id="live"></div></div>`
}
function calcStep(label,n,u,s,h,op){return `<div class="step"><div class="label">${label} ${tip(h)}</div>${unit(n,u)}<small>${s}</small>${op?`<span class="op">${op}</span>`:''}</div>`}
function curve(r,k,max,mode,I,method=S.method,extra=[]){
 const series=r.main[k];if(!series)return [];
 const a=series.xs[0],b=Math.min(max,series.xs.at(-1));
 let times=series.xs.filter(t=>t<=b);
 if(method!=='grid'&&k<64)times=[...new Set([...times,...extra,b].filter(x=>x>=a&&x<=b))].sort((x,y)=>x-y);
 return times.map(t=>{const y=OIR.at(series,t,method);return [t,mode==='z'?(y>0?r.e/y:null):mode==='M'?y*I:y]})
}
const getMax=()=>row.main[S.key]?.xs.at(-1)??0;
function timeline(id,t,min,max,step,unit='일'){
 return `<div class="timeline">${ib('play',timer?'pause':'play',timer?'일시정지':'재생','pri')}${range(id,t,min,max,step,'경과 시간')}<span class="clock">${f(t)}${unit}</span>${sel('speed',[[.5,'0.5×'],[1,'1×'],[2,'2×'],[4,'4×']],S.speed,'재생 속도')}</div>`
}
function resultDose(){
 const a=val(),s=row.main[S.key],mx=getMax(),t=S.t,cap=Math.min(mx,Math.max(t,+S.span)),meas=nameKey(S.key);
 if(!a||!s)return msg(S.nuc==='H-3'?'H-3은 특수 단위 자료를 확인해야 합니다. 이 버전에서는 직접 계산을 지원하지 않습니다.':!s?'이 조건에 해당하는 생물검정 곡선이 없습니다.':`이 시점은 역산할 수 없습니다. ${meas}의 자료 범위는 ${f(s.xs[0],6)}~${f(mx,6)}일입니다. m(t)가 양수인 표 지점을 선택하세요. ${act('firstValid','유효 시점 적용','tiny')}`,true);
 const {I,M,E,m,z,info}=a,pro=ui.level==='pro',mode=S.mode;
 const cue=!info?'시점 자료 없음':info.exact?'원자료 시점':info.log?'로그값 보간':'선형 보간';
 const cI=calcStep(mode==='forward'?'입력 섭취량 I':'추정 섭취량 I',f(I,5),'Bq',mode==='dose'?'E(50) ÷ e(50)':mode==='forward'?'단일 섭취 가정':'M ÷ m(t)','체내로 들어온 당시의 방사능입니다.',mode==='inverse'?'→':mode==='forward'?'×':'×');
 const cM=calcStep(mode==='inverse'?'측정값 M':'예상 측정값 M',f(M),'Bq',meas+' · '+f(t)+'일',S.key>=64?'채취 종료 시점 기준 24시간 전체 시료입니다.':'섭취 이후 해당 부위에 남은 방사능입니다.',mode==='inverse'?'÷':'→');
 const cm=calcStep(S.key>=64?'배설분율 m(t)':'잔류분율 m(t)',f(m,4),'',m==null?'자료 없음':pct(m,4)+' · '+cue,'1 Bq를 섭취했을 때 이 시점의 예측 측정값입니다. 섭취량과 곱하면 예상 측정값이 됩니다.',mode==='inverse'?'=':'=');
 const cE=calcStep('예탁유효선량 E(50)',doseVal(E),S.doseUnit,'I × e(50)　·　'+(S.doseUnit==='µSv'?f(E*1e3)+' mSv':f(E*1e6)+' µSv'),'성인 작업자 기준 섭취 이후 50년에 걸쳐 받는 유효선량의 합입니다. 오늘까지 누적된 선량과 구분하세요.');
 const alts=[S.key,32,8,16,64,128].filter((k,i,a)=>s&&a.indexOf(k)===i&&row.main[k]).slice(0,3);
 let lines=alts.map((k,i)=>({name:nameKey(k),c:colors[i],pts:curve(row,k,cap,S.chart,I,S.method,[t])})).filter(x=>x.pts.length);
 const ylabel={m:'잔류·배설분율 (Bq/Bq)',M:'예상 방사능 (Bq)',z:'측정값당 선량 (Sv/Bq)'}[S.chart];
 const chart=plot(lines,{label:ylabel+' · 경과일',mark:t,min:0,max:cap||.01,log:S.ylog==='1',xunit:'일',choose:moveTime,h:innerWidth<600?198:217});
 const active=t>0||mx>0;
 const organs=[8,1,4,16,32].map((k,i)=>{const m0=OIR.at(row.main[k],t,S.method);return [nameKey(k),m0==null?'—':f(m0*I,3)+' Bq',[colors[0],colors[5],colors[2],colors[1],'#227776'][i],row.main[k]?k:null]});
 const grid=[...new Set([1,7,30,90,365,18250,cap,mx].filter(d=>d<=mx&&d>=s.xs[0]))].sort((a,b)=>a-b);
 const explain=info?`${f(1e3)} Bq를 한 번 섭취했다면 ${f(t)}일 뒤 ${meas}에서 약 <b>${f(m*1e3)} Bq</b>가 예상됩니다. ${mode==='inverse'?`지금 입력한 ${f(M)} Bq를 이 비율로 나누면 처음 섭취량은 약 <b>${f(I,5)} Bq</b>입니다.`:'시간을 옮겨도 섭취량이 같으면 E(50)은 일정합니다.'}`:'선택한 시점의 예측 측정값은 자료 범위를 벗어납니다. 섭취량에 따른 예탁유효선량만 표시합니다.';
 let detail=`<div class="math">I = ${f(M)} ÷ ${f(m,5)} = ${f(I,5)} Bq<br>E(50) = ${f(I,5)} × ${exp(row.e,5)} = ${exp(E,5)} Sv<br>z(t) = e(50) ÷ m(t) = ${exp(z,5)} Sv/Bq</div>`;
 if(!m)detail=`<div class="math">E(50) = ${f(I,5)} × ${exp(row.e)} = ${exp(E)} Sv</div>`;
 return `<div class="steps">${mode==='inverse'?cM+cm+cI+cE:cI+cm+cM+cE}</div>
 ${m!=null&&m<1e-5?msg('예측 분율이 매우 작습니다. 시점·오염·배경의 작은 오차도 큰 역산 차이를 만듭니다. 검출 능력과 단위를 다시 확인하세요.',true):''}
 <div class="duo"><section class="card">
 ${title('chart','시간에 따른 변화',`<div class="row">${seg('chart',[['m','m(t)'],['M','Bq'],['z','z(t)']],S.chart)}${zoomButton(chart)}</div>`)}
 <div class="between"><span class="small">${ylabel}</span><div class="row">${act('set:ylog:'+(S.ylog==='1'?'0':'1'),S.ylog==='1'?'로그 축':'선형 축','tiny flat')}${sel('span',grid.map(v=>[v,f(v,6)+'일']),cap,'표시 기간','tiny shrink')}</div></div>
 ${legend(lines)}${chart}${active?timeline('t',t,s.xs[0],cap,S.key>=64?1:cap<=1?.001:cap<=10?.01:cap<=100?.1:1):''}
 </section><section class="card">${title('body','체내 분포',tag('섭취 후 '+f(t)+'일','gray'))}
 ${anatomy(organs,{animate:Boolean(timer)})}
 <div class="small">부위를 눌러 측정 대상을 바꿉니다. 전신에는 장기 값이 포함됩니다. ＊ 채널명은 추정값입니다.</div></section></div>
 <div class="g2"><section class="card">${title('calc','계산 과정',link('p',117,'식 6.1–6.4'))}<p class="desc">${explain}</p><div class="space">${detail}</div>${info&&!info.exact?`<p class="small gap">${info.low}일과 ${info.high}일의 ${cue}입니다.</p>`:''}</section>
 <section class="card">${title('compare','같은 조건에서 화학형 비교',go('compare','자세히'))}
 ${matchRows().length?bars(matchRows().map(x=>[labelMat(x.r),x.sol.E*1e6]),'µSv'):msg('동일한 측정 조건에서 비교할 값이 없습니다.',true)}
 <p class="small space">${mode==='inverse'?'측정값과 날짜를 고정했습니다. 흡수 유형에 따라 m(t)와 e(50)이 함께 바뀝니다.':mode==='forward'?'동일한 섭취량을 가정합니다.':'목표 선량을 고정하므로 모든 선량은 같습니다.'}</p></section></div>
 ${details('원자료 표와 보간 설정',`<div class="row">${sel('method',[['log','로그값 보간'],['linear','선형 보간'],['grid','원자료 시점만']],S.method,'보간 방식','shrink')}${optUnit()}${btn('curveCSV','download','전체 CSV','tiny')}</div><p class="small space">표에는 IRD에 값이 있는 시점만 표시합니다. 24시간 배설은 채취 종료일 기준이며 빈칸은 미제공입니다.</p><div class="space" id="rawTable"></div>`,false).replace('<details','<details id="tableDetail"')}
 ${pro?details('불확도와 과거 섭취 기여분',`<div class="g3">${num('sensitivity','측정 상대 표준불확도 (%)',S.sensitivity,0,200)}${num('past','이전 섭취량 (Bq)',S.past)}${num('gap','이전 섭취와의 간격 (일)',S.gap,0,18250)}</div><div id="pastCalc" class="space">${pastCalc()}</div>`,true):''}
 <div class="row">${go('notes','계산 원리 읽기')}${link('r',55)}${go('plan','검출 가능성 확인')}${go('multi','여러 측정값 맞추기')}</div>`
}
function pastCalc(){
 const a=val(),mm=OIR.at(row.main[S.key],S.t+S.gap,S.method);
 if(!a?.m||a.M==null||S.mode!=='inverse')return msg('측정값 → 섭취량 방식에서 지원합니다.');
 if(mm==null&&S.past)return msg('과거 섭취의 잔류분율이 범위를 벗어납니다.',true);
 const prev=S.past*(mm||0),left=a.M-prev;
 return msg(`과거 기여분 ${f(prev)} Bq를 빼면 순측정값은 ${f(left)} Bq입니다. ${left<0?'음수이므로 신규 섭취량 추정을 보류합니다.':'신규 섭취량 '+f(left/a.m)+' Bq, 신규 E(50) '+fmtDose(left*a.z)+'입니다.'}<br>측정 오차만 전파한 표준불확도 u(E) = ${fmtDose(a.M*S.sensitivity/100*a.z)}. 과거 기여분과 m(t), e(50)은 고정했습니다. 위쪽 결과는 보정 전입니다.`,left<0)
}
function matchRows(size=false){
 return dataset.rows.filter(r=>r.route===row.route&&(size?r.name===row.name:r.size===row.size)).map(r=>({r,sol:OIR.solve(r,S.key,S.t,S[S.mode],S.mode,S.method)})).filter(a=>a.sol)
}
function rawRows(){
 let ch=OIR.order.filter(k=>row.main[k]),times=[...new Set(ch.flatMap(k=>row.main[k].xs))].sort((a,b)=>a-b);
 return [['시간 (일)',...ch.map(k=>nameKey(k)+' m(t)'),'선택 z(t) Sv/Bq'],...times.map(t=>{let m=OIR.at(row.main[S.key],t,'grid');return [t,...ch.map(k=>OIR.at(row.main[k],t,'grid')),m>0?row.e/m:null]})]
}
function moveTime(t){
 let arr=row.main[S.key];if(!arr)return;
 let lo=arr.xs[0],hi=arr.xs.at(-1);if(S.key>=64)t=Math.round(t);else if(!arr.xs.includes(t))t=+t.toFixed(10);
 if(S.method==='grid'||t<.001)t=arr.xs.reduce((p,x)=>Math.abs(p-t)<Math.abs(x-t)?p:x);
 S.t=clamp(t,lo,hi);let el=$('[data-n="t"]');if(el)el.value=S.t;
 updateLive()
}
function pinCase(){
 const a=val();if(!a||hasError()||!a.info)return toast('올바른 측정 조건을 입력하세요.');
 const c={settings:{...S},label:descRow(),sample:nameKey(S.key),I:a.I,E:a.E,M:a.M,t:S.t,date:new Date().toLocaleDateString('ko'),version:dataset.stamp};
 caseList.unshift(c);caseList=caseList.slice(0,60);toast(remember('cases',caseList)?'시나리오 비교에 저장했습니다.':'현재 창에만 저장했습니다.')
}
function exportDose(){
 const a=val();if(!a||hasError())return toast('계산 가능한 조건을 입력하세요.');
 modal('평가 결과 내보내기',`<div class="stack">${contextInfo()}<div class="math">E(50) = ${fmtDose(a.E)} · 섭취량 ${f(a.I)} Bq</div>${btn('singleCSV','download','계산 조건과 결과 CSV','pri')}${btn('curveCSV','download','전체 시계열 CSV')}${btn('json','save','계산 조건 저장 · JSON')}${btn('resume','upload','계산 조건 다시 열기')}${btn('print','print','인쇄 또는 PDF로 저장')}<small>내보낸 파일에는 입력한 측정값이 포함됩니다. 개인식별정보를 입력하지 마세요.</small></div>`)
}
function doExport(id){
 const a=val(),name='OIR_'+S.nuc+'_'+S.t+'d';
 if(id==='json')return saveFile(name+'.json',JSON.stringify({app:'OIR1',version:dataset.stamp,settings:S},null,2),'application/json');
 const meta=[['교육·연구용','원자료 대조 필요'],['핵종',S.nuc],['판본',dataset.version,dataset.stamp],['경로',OIR.routes[row.route]],['화학형',row.name],['크기 µm',row.size],['fA',row.fa],['평가법',S.mode],['채널',nameKey(S.key)],['보간 설정',S.method],['선량계수 Sv/Bq',row.e],['원자료 행',row.idx+1]];
 if(id==='curveCSV')return csv(name+'_series',[...meta,[],...rawRows()]);
 csv(name,[...meta,['시점 유형',a.info?.exact?'원자료':a.info?'보간':'범위 밖'],['경과일','M Bq','m(t)','I Bq','z(t) Sv/Bq','E(50) Sv'],[S.t,a.M,a.m,a.I,a.z,a.E]])
}
function compareScreen(){
 return head('시나리오 비교','같은 측정값을 다른 화학형과 입자 크기로 해석합니다.',btn('pin','save','현재 조건 저장','pri'))+`<div class="stack">${condition(true)}<div id="live" class="stack"></div><section class="card">${title('save','저장한 시나리오',tag(caseList.length+'건','gray'))}
 ${caseList.length?table(['조건','시점','측정 대상','섭취량 (Bq)','E(50)','작업'],caseList.map((c,i)=>[esc(c.label),f(c.t)+'일',esc(c.sample),f(c.I),fmtDose(c.E),act('load:'+i,'불러오기','tiny')+ib('del:'+i,'close','삭제')]))+`<div class="row space">${btn('casesCSV','download','저장 목록 CSV')}${act('sum','선택한 기록 합산')}</div><div id="sum"></div>`:msg('선량 시뮬레이터에서 ‘비교에 저장’을 누르면 서로 다른 핵종과 시점을 한 표에서 볼 수 있습니다. 최근 60건을 이 브라우저에 보관합니다.')}
 </section></div>`
}
function compareLive(){
 const size=S.comp==='size'&&S.route==='A',data=matchRows(size);
 const lines=data.map(({r},i)=>({name:size?r.size+' µm':labelMat(r),pts:curve(r,S.key,Math.max(S.t,S.span),'m',1,S.method,[S.t]),c:colors[i%colors.length]}));
 const graph=plot(lines,{label:'조건별 m(t)',log:S.ylog==='1',mark:S.t,min:0,xunit:'일'});
 return `<section class="card">${title('compare','조건별 m(t)',seg('comp',S.route==='A'?[['type','화학형'],['size','입자 크기']]:[['type','화학형']],size?'size':'type'))}
 ${legend(lines)}${graph}<div class="row">${seg('ylog',[['0','선형'],['1','로그']],S.ylog)}${zoomButton(graph)}</div><div class="space">${table(['조건','fA','m(t)','e(50) Sv/Bq','섭취량 Bq','예상 Bq','E(50)'],data.map(({r,sol},i)=>[act('row:'+r.idx,lines[i].name,'tiny'),f(r.fa,3),f(sol.m),exp(r.e),f(sol.I),f(sol.M),fmtDose(sol.E)]))}</div><p class="small gap">표에는 계산 가능한 항목만 나옵니다. 어느 조건에 해당하는지 모를 때는 작업 기록과 물질 정보를 먼저 확인하세요.</p></section>`
}
let obsText='';
function demoObs(){
 let s=row.main[S.key];if(!s)return '';
 const xs=[1,3,7,14,30].filter(t=>OIR.at(s,t)>0);
 const times=xs.length>1?xs:s.xs.filter((t,i)=>s.ys[i]>0&&t>0).slice(0,5);
 return times.map((t,i)=>{let v=OIR.at(s,t)*10000*[1.03,.97,1.02,.92,1.04][i];return [t,+v.toPrecision(6),+(v*.1).toPrecision(5),S.key].join(', ')}).join('\n')
}
function screenMulti(){
 if(!obsText)obsText=demoObs();
 return head('다중 측정 분석','한 번의 섭취로 여러 측정값을 설명할 수 있는지 검토합니다.',btn('fitCSV','download','잔차 CSV'))+
 `<div class="stack">${condition()}<div class="duo" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,370px),1fr))"><section class="card">
 ${title('edit','관측 자료',btn('demo','reset','예시 생성','tiny'))}<p class="desc">한 줄에 <b>경과일, 측정값(Bq), 표준불확도(Bq), 채널</b>을 씁니다. 탭 또는 쉼표로 구분하며 채널 생략 시 위 대상을 적용합니다.</p>
 <textarea id="obs" aria-label="여러 측정 자료" class="space" rows="6" spellcheck="false">${esc(obsText)}</textarea>
 <div class="small">${OIR.order.filter(k=>row.main[k]).map(k=>k+' '+nameKey(k)).join(' · ')}</div>
 <div class="space">${seg('fit',[['wls','가중 최소제곱'],['log','로그정규 오차']],S.fit)}</div>
 <div class="g2 keep space">${num('offset','일괄 시간 보정 (일)',S.offset,-365,365)}${num('searchDays','추가 탐색 ±일',S.searchDays,0,180,'지정한 일수 범위에서 잔차 제곱합이 가장 작은 정수 일수 보정값을 찾습니다.',1)}</div>
 <div class="space">${btn('refit','pulse','다시 분석','pri full')}</div><p class="small gap">초기값은 합성 예제입니다. 조건을 바꾸어도 관측값은 유지됩니다. 검출한계 미만이나 0인 자료는 별도의 검열자료 모형으로 검토하세요.</p>
 </section><div id="live" class="stack"></div></div>
 ${details('추정식과 결과 해석',`<p>가중 최소제곱은 각 점의 표준불확도 σ가 알려져 있고 독립적인 정규오차를 가정합니다. 신뢰구간은 선택 시점과 모델을 고정한 조건부 근사입니다.</p><div class="math gap">Î = Σ(mᵢ Mᵢ / σᵢ²) ÷ Σ(mᵢ² / σᵢ²)<br>u(Î) = 1 ÷ √Σ(mᵢ² / σᵢ²)</div><p class="space">로그정규는 sᵢ² = ln[1 + (σᵢ/Mᵢ)²]를 구해 ln(Mᵢ/mᵢ)의 1/sᵢ² 가중평균을 지수 변환합니다. 잔차는 같은 오차 척도에서 계산합니다. 시점 탐색은 정수 일 간격이며 후보 사이의 불확도는 구간에 포함되지 않습니다. 단일 지수에서는 시점과 섭취량을 구별하기 어렵습니다.</p><div class="space">${link('p',119)}</div>`)}
 </div>`
}
let bestFit=null;
function multiLive(){
 bestFit=null;
 const lines=obsText.trim().split(/\r?\n/).filter(s=>s.trim());
 if(!lines.length||lines.length>1000)return msg('관측값 1~1,000행을 입력하세요.',true);
 const obs=[];
 for(let [j,l] of lines.entries()){
  const fields=l.trim().split(/[,\t]/).map(x=>x.trim()),[t,M,s,key=S.key]=fields.map(Number);
  if(fields.length<3||fields.length>4||!fields.every(v=>v!==''&&Number.isFinite(Number(v)))||!(M>0&&s>0&&M<1e15&&s<1e15&&s>1e-15&&row.main[key])||key>=64&&!Number.isInteger(t+S.offset))return msg((j+1)+'행의 형식, 측정값, 불확도 또는 채널을 확인하세요.',true);
  obs.push({t,M,s,key})
 }
 if(obs.length<3&&S.searchDays)return msg('시점 탐색에는 3개 이상의 자료가 필요합니다.',true);
 for(let k=-S.searchDays;k<=S.searchDays;k++){let a=OIR.fit(row,obs,S.fit,S.method,S.offset+k);if(a&&(!bestFit||a.chi<bestFit.chi))bestFit=a}
 let a=bestFit;
 if(!a)return msg('모든 관측에 유효한 곡선값을 찾지 못했습니다. 시점 범위와 시료를 확인하세요.',true);
 const pts=[...a.values].sort((p,q)=>p.t-q.t),multi=new Set(pts.map(x=>x.key)).size>1;
 const linesG=multi?[{name:'표준화 잔차',pts:pts.map(o=>[o.t,o.res]),scatter:true}]:[{name:'예측 Bq',pts:pts.map(o=>[o.t,o.pred])},{name:'관측 Bq',pts:pts.map(o=>[o.t,o.M]),scatter:true,c:colors[2]}];
 return `<section class="card">${title('pulse','적합 결과',tag('시간 보정 '+f(a.lag)+'일'))}
 <div class="g2 keep">${stat('추정 섭취량',f(a.I),'Bq')+stat('E(50)',doseVal(a.E),S.doseUnit,true)}</div>
 <p class="small space">섭취량 95% 구간　${f(a.lo)} ~ ${f(a.hi)} Bq<br>χ² = ${f(a.chi)} · 자유도 ${Math.max(0,obs.length-1-(S.searchDays?1:0))}</p>
 ${legend(linesG)}${plot(linesG,{xunit:'일',h:180})}${table(['일','대상','관측','예측','표준잔차'],a.values.map(o=>[f(o.t),nameKey(o.key),f(o.M),f(o.pred),f(o.res,3)]))}
 ${a.values.some(o=>Math.abs(o.res)>2)?msg('절댓값 2 초과 잔차가 있습니다. 시점·오염·오차모형을 검토하세요.',true):''}
 </section>`
}

