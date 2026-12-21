'use strict';
const normNuc=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'');
let fileBusy=false,abortFiles=false,scanText='',nucQuery='',fileOffset=0;
function catalogList(q='',offset=0){
 const a=sortNames().filter(n=>normNuc(n).includes(normNuc(q))),limit=60;
 return `<div class="between"><small>검색 결과 ${a.length}종 · 현재 ${esc(S.nuc)}</small><div class="row">${offset?ib('nprev','left','이전 목록','tiny'):''}${offset+limit<a.length?ib('nnext','right','다음 목록','tiny'):''}</div></div><div class="picker gap">${a.slice(offset,offset+limit).map(n=>act('nuc:'+n,esc(n),(n===S.nuc?'sel':''),n+' · '+catalog.get(n).source)).join('')}</div>`
}
function nucPicker(){
 nucQuery='';fileOffset=0;
 modal('핵종 선택',searchBox('filter','핵종 검색 · Co60, Cs-137, Zr 등')+`<div id="list" class="space">${catalogList()}</div><hr class="rule">${go('data','추가 및 형식 점검')}`);$('#filter').focus()
}
function dataScreen(){
 nucQuery='';fileOffset=0;
 const rows=dataset.rows;
 return head('핵종 관리','선택한 핵종만 메모리에 풀고 최근 6종을 보관합니다.',btn('validate','check','전체 형식 점검'))+
 `<div class="stack"><div class="g3 keep">${stat('등록한 핵종',catalog.size,'종',true)+stat('추가 핵종',catalog.size-Object.keys(PACK).length,'종')+stat('현재 핵종의 조건',rows.length,'개')}</div>
 <section class="card"><div class="drop" id="drop"><h2>IRData 폴더 또는 파일 추가</h2><p class="desc gap">폴더 선택 또는 .ird와 .zip 파일을 여기로 끌어 놓으세요. 데이터는 현재 브라우저에서만 읽습니다.</p>
 <div class="row space" style="justify-content:center">${btn('folder','db','폴더 선택','pri')}${btn('many','upload','파일·ZIP 선택')}</div></div>
 <div id="scan" class="status" role="status">${esc(scanText)}</div>
 <div class="between"><small>같은 핵종은 기존 자료를 유지합니다. 형식이 다른 파일은 건너뜁니다.</small><div class="row">${act('cancelFiles','검사 중지','tiny')+act('scanCSV','검사 내역 CSV','tiny')+act('clearFiles','추가 목록 비우기','tiny')}</div></div>
 <div id="scanDetails">${fileIssues()}</div>
 <hr class="rule">${searchBox('filter','핵종 검색 · Co60 또는 Zr')}<div class="space" id="list">${catalogList()}</div></section>
 ${referencePanel()}
 <section class="card">${title('db',S.nuc+' · 입력 자료',btn('rowCSV','download','계수 목록 CSV','tiny'))}
 <p class="small">PHE 05 · ${esc(dataset.version)} · ${esc(dataset.stamp)} · ${esc(catalog.get(S.nuc).source)} · ${f(dataset.bytes/1024)} KiB</p>
 <div class="space">${table(['번호','경로','화학형','µm','fA','e(50) Sv/Bq','전신 시점 수'],rows.map(r=>[act('row:'+r.idx,String(r.idx+1),'tiny'),OIR.routes[r.route],esc(r.name),r.size??'—',f(r.fa,4),exp(r.e,5),r.main[32]?.xs.length??0]))}</div>
 <small>번호를 누르면 해당 조건을 적용합니다. ＊ 표기는 대응을 추정한 항목입니다.</small></section>
 ${details('현재 조건의 계열 핵종과 원시 계수',`<p class="desc">${esc(descRow())} · 자료에 수록된 시계열 핵종은 ${Object.keys(row.tracks).map(esc).join(', ')}입니다. 선량 역산에는 모핵종 채널만 연결됩니다. 장기별 등가선량의 원시 60열은 순서가 독립 검증되지 않아 장기명을 부여하지 않습니다.</p><div class="row space">${btn('rawCSV','download','계열별 시계열 CSV')+btn('organCSV','download','계수 원시열 CSV')}</div>`)}
 ${details('500종 이상 추가 및 사용 범위',`<div class="article"><p>압축은 일반 ZIP(저장/Deflate), 파일명은 Co-60.ird 형식을 지원합니다. 폴더와 ZIP은 목록을 만든 후 소량씩 형식을 검사합니다. 전체 계수표를 한꺼번에 유지하지 않습니다.</p><p>직접 연 HTML은 창을 새로 열면 자료를 다시 선택합니다. ZIP 패키지의 IRData 폴더에 넣은 파일을 매번 자동으로 찾으려면 동봉한 로컬 실행기를 사용하세요. 기본 첨부 16종은 항상 유지합니다.</p><p>판독기는 첨부 자료의 구조에서 추론했습니다. 다른 판본과 특수 단위, 추가 채널, 비표준 라돈 자료는 공식 뷰어에서 확인하세요. 삼중수소는 농도 단위 예외로 계산을 제한합니다. 구조 통과만으로 계수의 타당성이 확인되지는 않습니다.</p><p>직접 추가한 파일은 서버에 전송하지 않습니다. 제공받은 보고서와 전자부록의 사용권을 따르고 공개 저장소에 올리기 전에 재배포 권한을 확인하세요.</p></div><div class="row space">${act('license','전자부록 라이선스','tiny')}</div>`,true)}
 ${details('공식 참고 자료',refLinks())}</div>`
}
function fileIssues(){
 const errs=fileReport.filter(a=>a[1]==='제외');
 return errs.length?table(['제외 파일','이유'],errs.slice(0,30).map(r=>[esc(r[0]),esc(r[2])])):''
}
function scanStatus(t){
 scanText=t;if($('#scan'))$('#scan').textContent=t
}
function validName(x){return /^[A-Z][a-z]?-\d{1,3}[mn]?\.ird$/i.test(x)}
function makeSpec(file){return {name:file.name,source:'선택 파일',bytes:file.size,get:()=>file.arrayBuffer()}}
async function zipList(file){
 let length=Math.min(file.size,65557),tail=new DataView(await file.slice(-length).arrayBuffer()),e=length-22;
 while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('일반 ZIP이 아닙니다.');
 let n=tail.getUint16(e+10,true),size=tail.getUint32(e+12,true),off=tail.getUint32(e+16,true);
 if(size>16e6||n===65535||off+size>file.size)throw Error('ZIP64 또는 파일 목록 크기 초과');
 let buf=await file.slice(off,off+size).arrayBuffer(),v=new DataView(buf),pos=0,items=[];
 for(let j=0;j<n;j++){
  if(v.getUint32(pos,true)!==0x02014b50)throw Error('ZIP 목록 오류');
  let flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),packed=v.getUint32(pos+20,true),bytes=v.getUint32(pos+24,true),namelen=v.getUint16(pos+28,true),ix=v.getUint32(pos+42,true);
  let name=new TextDecoder().decode(new Uint8Array(buf,pos+46,namelen)).split(/[\/\\]/).at(-1);
  pos+=46+namelen+v.getUint16(pos+30,true)+v.getUint16(pos+32,true);
  if(!/\.ird$/i.test(name))continue;
  items.push({name,bytes,source:'ZIP',get:async()=>{
   if((flags&1)||![0,8].includes(method)||packed>33554432||bytes>33554432)throw Error('지원하지 않는 압축 방식 또는 크기');
   const head=new DataView(await file.slice(ix,ix+30).arrayBuffer());
   if(head.getUint32(0,true)!==0x04034b50)throw Error('ZIP 헤더 오류');
   const start=ix+30+head.getUint16(26,true)+head.getUint16(28,true),blob=file.slice(start,start+packed);
   if(!method)return blob.arrayBuffer();
   if(!window.DecompressionStream)throw Error('ZIP을 풀어 폴더로 선택하세요.');
   const stream=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),result=new Uint8Array(bytes);
   let offset=0;for(;;){const {done,value}=await stream.read();if(done)break;if(offset+value.length>bytes){await stream.cancel();throw Error('ZIP 길이 오류')}result.set(value,offset);offset+=value.length}
   if(offset!==bytes)throw Error('ZIP 파일이 손상됐습니다.');
   return result.buffer
  }})
 }
 return items
}
// Bulk validation returns only scalar metadata. Release each set of curves in the worker.
let scanEngine='';
function bulkInspector(count){
 let worker=null,url='';
 if(count>5&&typeof Worker!=='undefined'){
  try{
   const script='const check=('+buildEngine.toString()+')();self.onmessage=function(e){try{const d=check.parse(e.data.buf,e.data.n);self.postMessage({count:d.rows.length,bytes:d.bytes,stamp:d.stamp,version:d.version})}catch(err){self.postMessage({failure:err.message})}}';
   url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));worker=new Worker(url);
  }catch{}
 }
 function end(){worker?.terminate();worker=null;if(url)URL.revokeObjectURL(url);url=''}
 scanEngine=worker?'Worker':'main';
 return {end,async run(item,n){
   let buf=await item.get();
   if(worker){
    let answer=await new Promise(resolve=>{
      const timeout=setTimeout(()=>resolve(null),15000);
      const finish=x=>{clearTimeout(timeout);resolve(x)};
      worker.onmessage=e=>finish(e.data);
      worker.onerror=e=>{e.preventDefault();finish(null)};
      try{worker.postMessage({buf,n},[buf])}catch{finish(null)}
    });
    if(answer){if(answer.failure)throw Error(answer.failure);return answer}
    end();scanEngine='main';buf=await item.get()
   }
   const d=OIR.parse(buf,n);return {count:d.rows.length,bytes:d.bytes,stamp:d.stamp,version:d.version}
 }}
}
async function importList(files,verify=false){
 if(fileBusy||runningCheck)return toast('현재 검사가 끝나면 다시 시도하세요.');
 fileBusy=true;abortFiles=false;fileReport=[];
 let inspector,list=[],ok=0,duplicates=0,bad=0,start=performance.now();
 scanStatus('자료 목록을 확인하고 있습니다.');
 try{
  for(const file of files){
   if(file.get)list.push(file);
   else if(/\.zip$/i.test(file.name)){try{list.push(...await zipList(file))}catch(e){fileReport.push([file.name,'제외',e.message]);bad++}}
   else if(/\.ird$/i.test(file.name))list.push(makeSpec(file))
  }
  inspector=bulkInspector(list.length);let last=0;
  for(let i=0;i<list.length&&!abortFiles;i++){
    const item=list[i],n=item.name.slice(0,-4);
    try{
     if(!validName(item.name))throw Error('핵종 파일명 확인 필요');
     if(!verify&&catalog.has(n)){duplicates++;fileReport.push([item.name,'중복','기존 자료 유지']);continue}
     if(item.bytes>33554432||item.bytes<64)throw Error('파일 크기 확인 필요');
     const d=await inspector.run(item,n);
     if(!verify)catalog.set(n,{...item,stamp:d.stamp});ok++;
     fileReport.push([item.name,verify?'통과':'등록',d.count+'개 조건',d.bytes,d.version,d.stamp]);
    }catch(e){bad++;fileReport.push([item.name,'제외',e.message])}
    if(performance.now()-last>=36){last=performance.now();scanStatus(`${i+1} / ${list.length}개 확인 중 · 제외 ${bad}개`);await new Promise(r=>setTimeout(r,0))}
  }
 }finally{
  inspector?.end();fileBusy=false;
  scanStatus(`${abortFiles?'중지':'완료'} · ${verify?'구조 통과':'추가'} ${ok}개 · 중복 ${duplicates}개 · 제외 ${bad}개 · ${((performance.now()-start)/1000).toFixed(2)}초`);
  nav();if(ui.tab==='data')render();else if(bad)toast('핵종 관리에서 제외 내역을 확인하세요.')
 }
}
async function loadDirectory(){
 // file:// (직접 연 HTML)과 단일 파일판(INLINE)에서는 목록을 받을 수 없으므로 건너뜀
 if(typeof INLINE!=='undefined'||!/^https?:$/.test(location.protocol))return;
 const local=['127.0.0.1','localhost'].includes(location.hostname);
 try{
  // 로컬 실행기: run_local.py가 IRData 폴더를 실시간 목록으로 제공
  // 정적 호스팅(GitHub Pages 등): 저장소의 ird-list.json(자동 생성 파일)을 사용
  const resp=await fetch('./ird-list.json',{cache:local?'no-store':'no-cache'});if(!resp.ok)return;
  const files=(await resp.json()).filter(a=>a&&validName(a.name)&&!catalog.has(a.name.slice(0,-4))).map(a=>({name:a.name,bytes:a.bytes,source:'IRData',get:async()=>{const r=await fetch('./IRData/'+encodeURIComponent(a.name),{cache:local?'no-store':'default'});if(!r.ok)throw Error('원본이 없습니다.');return r.arrayBuffer()}}));
  if(!files.length)return;
  if(local)return await importList(files);
  // 웹 서버에서는 500여 개 파일(수십 MB)을 미리 내려받아 검사하지 않고 목록만 등록.
  // 각 파일은 핵종을 선택할 때 내려받아 해석하며, 전체 형식 점검은 핵종 관리에서 실행.
  for(const a of files)catalog.set(a.name.slice(0,-4),a);
  scanStatus(`IRData ${files.length}종 등록 · 핵종을 선택할 때 내려받아 검사합니다.`);
  nav();if(ui.tab==='data')render();
 }catch(e){scanStatus('IRData 자동 인식 실패: '+e.message)}
}
function dataCSV(id){
 if(id==='rowCSV')return csv(S.nuc+'_DPUI',[['핵종','경로','화학형','µm','fA','e50 Sv/Bq','판본','기록일시'],...dataset.rows.map(r=>[S.nuc,OIR.routes[r.route],r.name,r.size,r.fa,r.e,dataset.version,dataset.stamp])]);
 if(id==='organCSV')return csv(S.nuc+'_columns',[['조건','열 순서 미검증',...Array.from({length:60},(_,i)=>'raw'+(i+1)),'e50 Sv/Bq'],...dataset.rows.map(r=>[descRow(r),r.name,...r.organ,r.e])]);
 if(id==='rawCSV')return csv(S.nuc+'_tracks',[['섭취','관측핵종','채널 추정','코드','일','값'],...Object.entries(row.tracks).flatMap(([iso,tracks])=>Object.entries(tracks).flatMap(([k,s])=>s.xs.map((t,i)=>[descRow(),iso,nameKey(k),k,t,s.ys[i]])))]);
 if(id==='scanCSV')return fileReport.length?csv('IRD_check',[['파일','상태','설명','바이트','판본','일시'],...fileReport]):toast('먼저 전체 형식 점검을 실행하세요.');
}

const LICENSE="Electronic Annex / OIR Data Viewer Ver. 4.01.04.19 \nCopyright \u00a9 ICRP, 2017-2019 All Rights Reserved. \n\nPermission is hereby granted to any person legally obtained a copy of ICRP Publication 134, \nICRP Publication 137 or ICRP Publication 141, accompanying of the electronic annex /\nOIR Data Viewer software, and the associated documentation to use, these materials \nwithout a signed licensing agreement provided that the file LICENSE_OIR_DViewer.TXT \ncontaining the above copyright notice, this paragraph and the following four paragraphs \nappears in all copies, modifications, and distributions. \n\nNo part of ICRP Publication 134, ICRP Publication 137, and ICRP Publication 141 \nmay be reproduced, stored in a retrieval system or transmitted in any form or \nby any means electronic, electrostatic, magnetic tape, mechanical photocopying, \nrecording or otherwise or republished in any form, without permission in writing \nfrom the copyright owner. In order to obtain permission, or for other general \ninquiries regarding the Annals of the ICRP, please contact ICRP, \n280 Slater St., Ottawa, Canada K1P 5S9, email: annals@icrp.org. \n\nNo responsibility is assumed by the ICRP or authors for any injury and/or damage to persons \nor property as a matter of products liability, negligence, or otherwise, or from any \nuse or operation of any methods, products, instructions, or ideas contained in the \nmaterial herein. The recommendations and advice of ICRP reflect understanding and \nevaluation of the current scientific evidence as given in this report. If and when \nfurther relevant information becomes available, ICRP may review its recommendations. \nBecause of rapid advances in the medical sciences, in particular, diagnoses and \nadministered amounts of radiopharmaceuticals should be independently verified. \nAlthough all advertising material is expected to conform to ethical (medical) standards, \ninclusion in this publication does not constitute a guarantee or endorsement \nof the quality or value of such product or of the claims made by its manufacturer. \n\nIN NO EVENT SHALL THE ICRP OR AUTHORS BE LIABLE TO ANY PARTY FOR DIRECT, INDIRECT, \nSPECIAL, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, INCLUDING LOST PROFITS, \nARISING OUT OF THE USE OF THE SOFTWARE, ITS DATA FILES, AND THE DOCUMENTATION. \n\nTHE ICRP AND AUTHORS SPECIFICALLY DISCLAIMS ANY WARRANTIES, INCLUDING, BUT NOT \nLIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR \nPURPOSE. THE SOFTWARE, DATA FILES AND ACCOMPANYING DOCUMENTATION PROVIDED HEREUNDER \nIS PROVIDED \"AS IS\". THE ICRP AND AUTHORS HAVE NO OBLIGATION TO PROVIDE MAINTENANCE, \nSUPPORT, FUTURE UPDATES, ENHANCEMENTS, OR MODIFICATIONS TO THE SOFTWARE. \n";
