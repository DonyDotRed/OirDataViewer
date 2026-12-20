'use strict';
const presets={
 air:{breath:2,particle:17,con:100,dur:8,pf:1},body:{kind:'M',fa:.1,half:1925,clear:30,bt:1},decay:{Tp:8,Tb:16,dt:8,A:1000,energy:.5,yieldN:1,abs:.3,mass:1,wr:1,wt:.12},
 wbc:{gross:1200,bg:300,t:300,tb:300,dist:25,ref:25,radius:6,eff:.7,branch:85,mu:.08,depth:0,dead:8,gain:2,bits:12,en:662,res:7,adc:4}
};
const labs=JSON.parse(JSON.stringify(presets));
const ln=(k,label,lo=0,hi=1e10,h='',step='any')=>num('lab.'+k,label,labs[ui.tab][k],lo,hi,h,step);
const lp=(k,l,arr,h='')=>pick('lab.'+k,l,arr,labs[ui.tab][k],h);
const labHead=(h,d)=>head(h,d,btn('labReset','reset','기본값'),tag('원리 실험','gray'));
const labBody=x=>`<div class="stack"><div class="card">${x}</div><div id="live" class="stack"></div></div>`;
function planScreen(){
 return head('감시 주기 설계','목표 선량에 대응하는 검출 신호와 검사 시점의 영향을 비교합니다.',link('p',104))+
 `<div class="stack">${condition()}<section class="card">${title('calendar','감시 계획',tag('가정값 · 법적 기준 아님','gold'))}<div class="g3">
 ${num('period','감시 간격 Δ (일)',S.period,1,18250,'경과일을 모를 때 중간 시점 가정을 검토합니다.',1)}
 ${num('threshold','MDA (Bq)',S.threshold,1e-12,1e14,'해당 부위·핵종·측정 조건에서 얻은 최소검출가능방사능입니다.')}
 ${num('goal','목표 E(50) (mSv)',S.goal,1e-12,1e6,'사용자가 계획을 비교하기 위한 임의 목표입니다.')}</div>
 <hr class="rule"><h3>반복 섭취 가정</h3><div class="g3 gap">${num('count','횟수',S.count,1,5000,'첫 섭취를 0일로 두고 일정 간격으로 더합니다.',1)}${num('interval','섭취 간격 (일)',S.interval,1,10000,'',1)}${num('repeatI','1회당 섭취량 (Bq)',S.repeatI)}</div></section>
 <div class="stack" id="live"></div></div>`
}
function planLive(){
 const s=row.main[S.key],p=S.period,goal=S.goal/1000,I=goal/row.e;
 if(!s)return msg('시간별 자료가 없어 평가할 수 없습니다.',true);
 const m=OIR.at(s,p,S.method),mid=S.key>=64?Math.ceil(p/2):p/2,mm=OIR.at(s,mid,S.method);
 const lines=[{name:'목표 선량의 예상값 (Bq)',pts:curve(row,S.key,p,'M',I,S.method,[mid,p])},{name:'MDA (Bq)',pts:[[0,S.threshold],[p,S.threshold]],c:colors[2],dash:true}];
 const g=plot(lines,{mark:mid,min:0,max:p,log:true,xunit:'일',label:'목표 선량에 해당하는 측정값 · 로그 축'});
 const rep=OIR.repeated(row,S.key,p,S.count,S.interval,S.repeatI,S.method);
 const valid=lines[0].pts.filter(x=>x[1]!=null),above=valid.filter(x=>x[1]>=S.threshold);
 return `<div class="duo"><div class="card">${title('chart','검출 능력과 감시 간격',zoomButton(g))}${legend(lines)}${g}<small>세로축은 로그 척도입니다. 수직선은 ${mid}일입니다. 24시간 시료의 중간값은 올림합니다.</small></div>
 <div class="card">${title('calc','감시 종료일 평가',tag(p+'일','gray'))}
 <div class="stack">${stat('목표에 해당하는 섭취량',f(I),'Bq')+stat('종료일 예상 측정값',m==null?'—':f(m*I),'Bq',true)+stat('MDA에 대응하는 E(50)',m>0?doseVal(S.threshold*row.e/m):'—',S.doseUnit)}</div></div></div>
 ${m==null?msg('종료일에 자료가 없습니다. 비어 있는 구간은 검출 여부를 판단할 수 없습니다.',true):msg(`종료일 예상값은 MDA의 <b>${f(m*I/S.threshold)}배</b>입니다. 계산 지점 중 ${above.length}/${valid.length}개가 MDA 이상입니다. ${mm>0&&m>0?'실제 경과가 '+p+'일인데 '+mid+'일로 가정하면 섭취량은 실제의 '+f(m/mm)+'배로 추정됩니다.':''} 단일 시점의 비교가 전 구간의 검출을 보장하지는 않습니다.`,m*I<S.threshold)}
 <section class="card">${title('pulse','반복 섭취의 누적 효과',link('p',120))}
 ${rep?`<div class="g3 keep">${stat('발생 횟수',rep.count,'회')+stat('예상 측정값',f(rep.M),'Bq')+stat('총 E(50)',doseVal(rep.E),S.doseUnit,true)}</div>`:msg('일부 회차가 시간 범위 밖에 있거나 채취 전 24시간이 완성되지 않아 합산하지 않습니다.',true)}
 <p class="desc space">M(t) = Σ Iⱼ m(t − tⱼ). 0일부터 종료일 당일까지 발생한 횟수만 포함합니다. 같은 핵종·형태에서 각 섭취의 잔류분을 더합니다. 만성 섭취를 이산화한 연습입니다.</p></section>`
}
function screenAir(){
 return labHead('호흡기 침착','공기 중에서 흡입한 양과 실제 기도에 남는 양을 구분합니다.')+labBody(`<div class="g5">
 ${lp('breath','호흡 상태',[[2,'참조 작업자'],[0,'앉아 휴식'],[1,'가벼운 운동']])}
 ${lp('particle','입자 크기 (µm)',DEP[0].map((r,j)=>[j,(j<11?'AMTD ':'AMAD ')+r[0]]))}
 ${ln('con','농도 (Bq/m³)')+ln('dur','노출 시간 (h)',0,10000)+ln('pf','보호계수',1,100000,'실제 유효 보호계수를 별도로 확인하세요. 교육용 가정값입니다.')}
 </div><div class="row gap"><span class="small">작은 입자</span><div class="spread">${range('lab.particle',labs.air.particle,0,21,1,'입경 표 지점')}</div><span class="small">큰 입자</span></div>`)
}
function airLive(){
 const {breath,particle,con,dur,pf}=labs.air,dat=DEP[breath][particle],br=[.54,1.5,1.2][breath],I=br*con*dur/pf;
 const labels=['ET₁ 코 앞','ET₂ 코 뒤','BB 기관지','bb 세기관지','AI 폐포·간질'];
 const vals=dat.slice(1,6),entries=labels.map((s,i)=>[s,f(I*vals[i],3)+' Bq',colors[i]]);
 const old=[.34,.40,.018,.011,.053],r=DEP[2].find(a=>a[0]===5);
 return `<div class="g3 keep">${stat('흡입 방사능',f(I),'Bq')+stat('전체 침착률',pct(dat[6],4),'',true)+stat('폐포·간질 침착',f(I*dat[5]),'Bq')}</div>
 <div class="duo"><div class="card">${title('wind','부위별 침착 비율',link('p',156,'표 A.2'))}${bars(labels.map((s,i)=>[s,100*vals[i]]),'%',100)}<p class="small space">각 막대는 흡입량 전체를 100%로 합니다. 총 침착률은 표의 합계 열이며 반올림 차이가 있습니다.</p></div>
 <div class="card">${title('body','침착 분포',tag(dat[0]+' µm'))}${anatomy(entries,{air:true,animate:true})}</div></div>
 <div class="math">I = 공기 농도 × 호흡률 × 시간 ÷ 보호계수 = ${f(con)} × ${br} × ${f(dur)} ÷ ${f(pf)} = ${f(I)} Bq<br>침착량 = I × ${pct(dat[6],4)} = ${f(I*dat[6])} Bq</div>
 ${msg('흡입용 e(50)은 이미 침착과 제거를 고려합니다. 선량 계산에는 흡입량을 한 번만 넣습니다. 이 실험의 호흡 조건은 IRD 참조인의 예측 곡선을 바꾸지 않습니다.')}
 <section class="card">${title('compare','5 µm에서 달라진 비강 분배',link('b',18))}${table(['부위','기초 강의','ICRP 130 참조 작업자'],labels.concat('총 침착').map((k,j)=>[k,pct([...old,.82][j]),pct(r[j+1],4)]))}
 <p class="desc space">개정 모델에서 코와 인두 부위의 침착량을 ET₁과 ET₂에 약 65 대 35로 나눕니다. 총량이 같아도 삼켜지는 양과 시간에 따른 배설 예측이 달라질 수 있습니다.</p>
 <div class="row space">${link('r',46)}${link('p',158)}${go('body','체내 이동 관찰')}${OIR.sizes.includes(dat[0])?act('sendAir','흡입량을 선량 화면에 적용','pri tiny'):tag('이 입경은 IRD에 없음','gold')}</div></section>`
}
function screenBody(){
 const l=labs.body;
 return labHead('체내 이동','이동·배설·물리적 붕괴가 동시에 일어날 때의 변화를 살펴봅니다.')+labBody(`<div class="g5">
 ${lp('kind','모델', [['M','호흡기 M형'],['F','호흡기 F형'],['S','호흡기 S형'],['gut','소화관']])}
 ${l.kind==='gut'?ln('fa','소장 흡수분율 fA',0,.9999):field('빠른 용해분율',tag(({F:'100%',M:'20%',S:'1%'})[l.kind]))}
 ${ln('half','물리적 반감기 (일)',.001,1e9)+ln('clear','전신 제거 반감기 (일)',.001,1e9)+ln('bt','경과일',0,3650)}</div>`)
}
function bodyLive(){
 const {kind,fa,half,clear,bt}=labs.body,gut=kind==='gut';
 const names=gut?['위','소장','우결장','좌결장','직장·S상결장','전신','체외 배출','체내 붕괴']:['빠른 용해군','느린 용해군','전신','체외 배출','체내 붕괴'];
 const run=t=>OIR.pathway(kind,fa,half,clear,t),now=run(bt),cap=[10,30,100,365,1000,3650].find(x=>x>=bt),ts=[...new Set([...seq(0,cap,64),bt])].sort((a,b)=>a-b),pts=ts.map(t=>[t,run(t)]);
 let lines=names.map((name,j)=>({name,c:colors[j],pts:pts.map(([t,q])=>[t,q[j]*100])}));
 let chart=plot(lines,{label:'구획별 초기 원자 수 대비 비율 (%)',mark:bt,xunit:'일',noFill:true,choose:t=>{labs.body.bt=t;render()}});
 const show=names.slice(0,2).concat('전신','체외 배출');
 const node=(x,y,j)=>`<rect x="${x}" y="${y}" width="118" height="54" rx="11" fill="var(--soft)" stroke="${colors[names.indexOf(show[j])]}"/><text x="${x+59}" y="${y+20}" text-anchor="middle" font-size="12.5" fill="var(--mid)">${show[j]}</text><text x="${x+59}" y="${y+42}" font-size="16" font-weight="700" fill="var(--ink)" text-anchor="middle">${pct(now[names.indexOf(show[j])],3)}</text>`;
 return `<div class="duo"><section class="card">${title('chart','초기 원자 수 대비 비율 (%)',zoomButton(chart))}${legend(lines)}${chart}${timeline('lab.bt',bt,0,cap,.01)}</section>
 <section class="card">${title('flow','이동 경로',tag(f(bt)+'일'))}
 <svg class="schem" viewBox="0 0 318 210"><defs><marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3 0 6Z" fill="#28978e"/></marker></defs><g fill="none" stroke="#28978e" stroke-width="2.6" marker-end="url(#arr)">
 ${(gut?['M131 33H186','M248 61V95H72V136','M248 61V136']:['M72 61V136','M248 61V95H72V136']).concat(['M131 165H186']).map(d=>`<path d="${d}" class="${timer?'moving':''}"/>`).join('')}</g>
 ${node(12,6,0)+node(188,6,1)+node(12,138,2)+node(188,138,3)}
 <text x="158" text-anchor="middle" y="85" fill="var(--mid)" font-size="12">${gut?'소장 흡수 · 결장 경유':'용해 후 혈중 이동'}</text></svg>
 <p class="small">체내 붕괴 ${pct(now.at(-1))} · 합계 ${pct(now.reduce((a,b)=>a+b),6)}<br>체외 배출과 체내 붕괴는 발생 시점에 누적하며 이후 붕괴를 다시 세지 않습니다.</p></section></div>
 <section class="card">${title('book',gut?'위에서 시작하는 소화관 모델':'용해와 제거를 분리해 보기',gut?link('p',76,'표 3.4'):link('p',172,'표 A.6'))}
 <div class="desc">${gut?`소장→우결장 이동률은 6/일입니다. 흡수율이 fA가 되도록 혈액 이동률을 6fA/(1−fA) = ${f(6*fa/(1-fa))}/일로 설정합니다. 위 배출은 20.57/일, 세 결장 구획은 각각 2/일입니다. 구강·식도는 생략했습니다.`:`초기 침착량 100%를 빠른 군과 느린 군으로 나눕니다. ${({F:'F형은 100%가 30/일',M:'M형은 20%가 3/일, 나머지는 0.005/일',S:'S형은 1%가 3/일, 나머지는 0.0001/일'})[kind]}로 용해됩니다. 입자 수송과 결합 상태를 생략하고 용해분을 바로 전신으로 보냅니다. 원소별 예외가 있습니다.`}</div>
 <p class="math space">변화율 = 유입 − 유출 − 물리적 붕괴<br>x(t) = exp(Kt) x(0)　·　λ = ln 2 / T</p><p class="small space">전신 한 구획을 덧붙인 교육 모형입니다. IRD 선량 역산과는 독립적으로 계산합니다.</p>
 <div class="space">${bars(names.map((s,j)=>[s,100*now[j]]),'%',100)}</div></section>`
}
function screenDecay(){
 return labHead('반감기와 선량','Bq를 시간에 따라 더하고, 표적에 흡수된 에너지를 질량으로 나눕니다.')+labBody(`<div class="g5">
 ${ln('Tp','물리적 반감기 (일)',.00001,1e12)+ln('Tb','생물학적 반감기 (일)',.00001,1e12)+ln('dt','경과일',0,18250)+ln('A','초기 방사능 (Bq)')+ln('energy','에너지 (MeV)',0,10000)+ln('yieldN','붕괴당 방출 수',0,100)+ln('abs','흡수분율 φ',0,1)+ln('mass','표적 질량 (kg)',1e-8,500)+lp('wr','방사선 가중치',[[1,'광자·전자 ×1'],[2,'양성자 ×2'],[20,'알파 ×20']])+lp('wt','조직 가중치',[[.12,'폐 등 0.12'],[.08,'생식샘 0.08'],[.04,'갑상선 등 0.04'],[.01,'피부 등 0.01']])}</div>`)
}
function decayLive(){
 const {Tp,Tb,dt,A,energy,yieldN,abs,mass,wr,wt}=labs.decay;
 const d=OIR.decay(Tp,Tb,dt,A,energy,yieldN,abs,mass,wr,wt),cap=Math.min(18250,Math.max(.01,dt,5*d.Te));
 const ts=[...new Set(seq(0,cap,96).concat([dt]))].sort((a,b)=>a-b);
 const lines=[['함께 작용',d.Te],['물리적 붕괴만',Tp],['생물학적 제거만',Tb]].map(([name,T],i)=>({name,pts:ts.map(t=>[t,A*2**(-t/T)]),dash:i>0}));
 const g=plot(lines,{mark:dt,label:'구획에 남은 방사능 (Bq)',xunit:'일'});
 return `<div class="g3 keep">${stat('유효반감기',f(d.Te),'일',true)+stat('잔류 방사능',f(d.a),'Bq')+stat('누적 붕괴 수',f(d.U),'회')}</div><section class="card">${title('chart','잔류 방사능 (Bq)',zoomButton(g))}${legend(lines)}${g}${timeline('lab.dt',dt,0,cap,cap<1?.0001:.01)}</section>
 <div class="g3 keep">${stat('흡수선량 D',f(d.D*1e6),'µGy')+stat('등가선량 H',f(d.H*1e6),'µSv')+stat('한 조직의 기여분',f(d.part*1e6),'µSv',true)}</div>
 <div class="card article"><h2>왜 두 반감기보다 짧아질까요?</h2><p>같은 시간 동안 붕괴와 배출이 동시에 일어납니다. 반감기 대신 단위 시간당 사라지는 비율을 더합니다. 두 반감기가 각각 10일이면 유효반감기는 5일입니다.</p>
 <div class="math">1/Tₑ = 1/${f(Tp)} + 1/${f(Tb)}　→　Tₑ = ${f(d.Te)}일<br>U = ∫ A(t)dt = ${f(d.U)} Bq·s<br>D = U × 방출 수 × 에너지 × φ × 1.602176634 × 10⁻¹³ ÷ 질량<br>H = D × ${wr}　·　기여분 = H × ${wt}</div>
 <p>지정한 시간 동안 한 선원·한 표적·단일 에너지에 대한 근사입니다. 전체 예탁유효선량은 방사선별·조직별 선량과 참조 남녀의 평균 등 추가 계산이 필요합니다.</p>
 <div class="row space">${link('b',11)}${link('b',26)}${link('p',40)}${link('p',90)}</div></div>`
}

