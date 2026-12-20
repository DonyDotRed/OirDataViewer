'use strict';
// Published Co-60 tables. Relative tolerances cover rounding to two significant digits.
const demoChecks=[
 'Co-60,23,32,7,e,6.2e-9,1',
 ...[[1,32,.61],[1,64,.00033],[1,128,.085],[1,16,.49],[2,32,.33],[2,64,.00014],[2,128,.27],[2,16,.26],[3,32,.15],[3,64,8e-5],[3,128,.18],[3,16,.092]].map(a=>'Co-60,34,'+a[1]+','+a[0]+',m,'+a[2]+',5'),
 ...[[1,32,7.2e-9],[1,64,1.3e-7],[1,128,5.3e-8],[1,16,9.6e-9],[2,32,1.3e-8],[2,64,3.1e-7],[2,128,1.7e-8],[3,32,2.8e-8],[7,32,8.4e-8],[7,64,1.7e-6],[7,128,1.8e-6]].map(a=>'Co-60,12,'+a[1]+','+a[0]+',z,'+a[2]+',5'),
 ...[[1,32,9.8e4],[1,64,1.1e3],[1,128,1.4e4],[1,16,7.8e4],[2,32,5.3e4],[3,32,2.5e4]].map(a=>'Co-60,23,'+a[1]+','+a[0]+',M1,'+a[2]+',5')
].join('\n');
let controlText=demoChecks,reportRows=[],runningCheck=false,checkProgress='',cancelCheck=false;
const checkTitles=['입력행','핵종','조건 번호','채널','일','항목','기준값','허용 (%)','계산값','상대차 (%)','판정','조건 또는 오류','자료 일시'];
function referencePanel(){
 return details('공식 자료와 수치 대조 · 여러 핵종 일괄 검사',`<div class="article"><p>공식 뷰어에서 따로 확인한 값을 입력합니다. 기본 30행은 IAEA 교육자료와 ICRP 예제에 실린 Co-60의 반올림 수치입니다. 판정은 입력한 허용차에만 적용합니다.</p>
 <div class="math gap">핵종, 조건 번호, 채널, 일, 항목, 기준값, 허용차(%)<br>예　Co-60,23,32,7,e,6.2e-9,1</div>
 <p class="small gap">조건 번호는 아래 입력 자료 표에서 확인합니다. 채널은 전신 32, 폐 8, 소화관 16, 24시간 소변 64, 대변 128입니다. e는 Sv/Bq, m은 Bq/Bq, z는 Sv/Bq, M1은 E(50) 1 mSv에 해당하는 Bq입니다. e는 채널·시점을 사용하지 않습니다. 원자료 시점만 지원합니다.</p>
 <textarea id="controlText" rows="5" aria-label="공식값 대조 자료" spellcheck="false" class="gap" ${runningCheck?'readonly':''}>${esc(controlText)}</textarea>
 <div class="row gap">${btn('verifyRefs','check','수치 대조','pri')+act('exampleRefs','공식 예제 30행','tiny')+act('templateRefs','현재 조건 서식','tiny')+btn('reportRefs','download','대조 CSV','tiny')+act('cancelRefs','중지','tiny')}</div>
 <p class="small gap">머리글 없이 쉼표 또는 탭으로 나눈 최대 10,000행을 붙여 넣으세요. 허용차는 각 행의 상대차 한도입니다. 현재 조건 서식의 빈 기준값은 독립 자료로 채워 주세요. 대조는 모핵종에 한합니다.</p>
 <div id="checkProgress" class="space" role="status">${esc(checkProgress)}</div><div id="checkTable">${checkTable()}</div>
 <div class="space">${refLinks()}</div></div>`).replace('<details','<details id="refPanel"')
}
function checkTable(){
 if(!reportRows.length)return '';
 const show=reportRows.slice().sort((x,y)=>(x[10]==='일치')-(y[10]==='일치')).slice(0,160);
 return table(['행','핵종','항목','기준','계산','차이 (%)','결과','조건·사유'],show.map(a=>[a[0],esc(a[1]),esc(a[5]),esc(a[6]),f(a[8],6),f(a[9],4),a[10],esc(a[11])]))+'<p class="small gap">확인할 행부터 최대 160개를 표시합니다. 전체 결과는 CSV에서 확인할 수 있습니다.</p>'
}
function clearCheck(v){
 if(runningCheck)return;
 controlText=v;reportRows=[];checkProgress='';
 if($('#controlText')){$('#controlText').value=v;$('#checkTable').innerHTML='';$('#checkProgress').textContent=''}
}
async function verifyRefs(){
 if(runningCheck||fileBusy)return toast('현재 검사가 끝난 후 시도하세요.');
 const lines=controlText.trim().split(/\r?\n/);
 if(!controlText.trim()||lines.length>10000)return toast('1~10,000행을 입력하세요.');
 let items=new Map(),out=[],passed=0,failed=0,latest=performance.now();
 for(const [i,l] of lines.entries()){
   if(!l.trim())continue;let cols=l.split(/[,\t]/).map(v=>v.trim()),n=cols[0].slice(0,40);
   if(!items.has(n))items.set(n,[]);items.get(n).push([i+1,cols])
 }
 runningCheck=true;cancelCheck=false;reportRows=[];if($('#controlText'))$('#controlText').readOnly=true;
 const progress=s=>{checkProgress=s;if($('#checkProgress'))$('#checkProgress').textContent=s};
 try{
  for(const [name,group] of items){
   if(cancelCheck)break;
   let d,error;
   try{
    if(!catalog.has(name))throw Error('미등록 핵종');
    if(name==='H-3')throw Error('특수 단위 자료');
    d=OIR.parse(await catalog.get(name).get(),name);
   }catch(e){error=e.message}
   for(const [num,cols] of group){
    if(cancelCheck)break;
    let [,idx,k,day,field,ref,tol]=cols,x=null,diff=null,status='검토',why='';
    try{
     if(error)throw Error(error);
     if(cols.length!==7||!cols.every(s=>s.length>0&&s.length<65)||![idx,k,day,ref,tol].every(a=>Number.isFinite(+a))||!Number.isInteger(+idx)||+ref<=0||+tol<0||+tol>100||+day<0||+day>18250||!OIR.order.includes(+k))throw Error('열·단위·기준값 확인');
     const r=d.rows[+idx-1];if(!r)throw Error('조건 번호 없음');
     why=[OIR.routes[r.route],r.name,r.size?r.size+' µm':''].join(' ');
     let m=OIR.at(r.main[k],+day,'grid');
     if(field==='e')x=r.e;
     else if(m==null)throw Error('채널·시점 없음');
     else if(field==='m')x=m;
     else if(field==='z'&&m>0)x=r.e/m;
     else if(field==='M1')x=.001*m/r.e;
     else throw Error('항목 또는 분모 확인');
     diff=(x-ref)/ref*100;if(!Number.isFinite(diff))throw Error('수치 범위 초과');
     status=Math.abs(diff)<=+tol?'일치':'차이';
     if(status==='일치')passed++;else failed++
    }catch(e){why=e.message}
    out.push([num,name,idx,k,day,field,ref,tol,x,diff,status,why,d?.stamp||'']);
    if(performance.now()-latest>32){
     progress(out.length+' / '+lines.length+'행 확인 중');await new Promise(r=>setTimeout(r,1));latest=performance.now()
    }
   }
  }
 }finally{
  runningCheck=false;reportRows=out.sort((a,b)=>a[0]-b[0]);
  progress((cancelCheck?'중지':'완료')+' · '+out.length+'행 · 허용차 이내 '+passed+' · 초과 '+failed+' · 검토 필요 '+(out.length-passed-failed));
  if($('#controlText')){$('#controlText').readOnly=false;$('#checkTable').innerHTML=checkTable()}
 }
}
