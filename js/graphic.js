'use strict';
const colors=['#088b80','#5978d8','#df873a','#aa64c7','#de5967','#218cbf','#8d9956','#cf6b98'];
let graphs={},gid=0;
function plot(lines,opt={}){
 const id='plot'+(++gid);graphs[id]={lines,...opt};return `<div class="plot" id="${id}" aria-label="${esc(opt.label||'시간 변화 그래프')}"></div>`
}
const legend=lines=>`<div class="legend">${lines.map((a,i)=>`<span><i style="--c:${a.c||colors[i]}"></i>${esc(a.name)}</span>`).join('')}</div>`;
function graphsDraw(){
 for(let [id,obj] of Object.entries(graphs)){let el=document.getElementById(id);if(el)draw(el,obj);else delete graphs[id]}
}
function draw(el,g){
 const {lines,log,mark}=g, W=Math.max(230,Math.round(el.clientWidth)),H=g.big?Math.min(510,innerHeight*.56):g.h||224;
 const fs=clamp(ui.font*.73,11,15),L=W<380?46:57,R=15,T=18,B=30,w=W-L-R,h=H-T-B;
 const all=lines.flatMap(d=>d.pts).filter(a=>Number.isFinite(a[1])&&(!log||a[1]>0));
 if(!all.length){el.innerHTML=msg('선택 범위에 표시 가능한 자료가 없습니다.',true);return}
 const toY=x=>log?Math.log10(x):x,fromY=x=>log?10**x:x;
 const xmin=g.min??Math.min(...all.map(a=>a[0])),xmax=Math.max(xmin+1e-8,g.max??Math.max(...all.map(a=>a[0])));
 const x=v=>L+w*(v-xmin)/(xmax-xmin), y=v=>T+h*(1-(toY(v)-ymin)/(ymax-ymin));
 let ymax=Math.max(...all.map(a=>toY(a[1]))),ymin=log?Math.floor(Math.min(...all.map(a=>toY(a[1])))):Math.min(0,...all.map(a=>a[1]));
 const nice=z=>{let a=10**Math.floor(Math.log10(z||1));return a*[1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(k=>k*a>=z*.9999999)};
 const dy=log?Math.max(1,Math.ceil((ymax-ymin)/5)):nice((ymax-ymin||1)/4);
 let ny=clamp(Math.ceil((ymax-ymin)/dy-1e-7),1,6);ymax=ymin+ny*dy;
 let cc=`<defs><linearGradient id="grad${el.id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${lines[0].c||colors[0]}" stop-opacity=".19"/><stop offset="1" stop-color="${lines[0].c||colors[0]}" stop-opacity=".016"/></linearGradient></defs>`;
 const text=(a,b,s,anchor='middle',color='var(--mut)')=>`<text x="${a}" y="${b}" text-anchor="${anchor}" font-size="${fs}" fill="${color}">${esc(s)}</text>`;
 for(let j=0;j<=ny;j++){
  let v=fromY(ymin+j*dy),yy=y(v);
  cc+=`<path d="M${L} ${yy}h${w}" stroke="var(--line)" ${j?'stroke-dasharray="4 4"':''}/>`+text(L-8,yy+4,log&&Math.abs(Math.log10(v))>2?'1e'+Math.round(Math.log10(v)):f(v,3),'end')
 }
 const ticks=W<430?4:6;
 let dx=nice((xmax-xmin)/ticks);
 for(let j=0;j<=ticks+1;j++){
  let v=xmin+j*dx;if(v>xmax+1e-7)break;
  let label=f(v,3);if(j===0&&g.xunit)label+=g.xunit;
  cc+=text(x(v),H-8,label,v>xmax-(xmax-xmin)*.04?'end':'middle')
 }
 if(g.band){let [a,b]=g.band;cc+=`<rect x="${x(a)}" y="${T}" width="${x(b)-x(a)}" height="${h}" fill="#edab41" opacity=".13"/>`}
 lines.forEach((a,i)=>{
  let c=a.c||colors[i],pts=a.pts.filter(p=>p[0]>=xmin-1e-10&&p[0]<=xmax+1e-10&&Number.isFinite(p[1])&&(!log||p[1]>0));
  if(!pts.length)return;
  const line=pts.map(([u,v])=>x(u).toFixed(2)+' '+y(v).toFixed(2)).join(' L');
  if(!i&&!g.noFill)cc+=`<path d="M${line} L${x(pts.at(-1)[0])} ${T+h} H${x(pts[0][0])}Z" fill="url(#grad${el.id})"/>`;
  if(!a.scatter)cc+=`<path d="M${line}" fill="none" stroke="${c}" stroke-width="${i?2.3:2.85}" stroke-linecap="round" stroke-linejoin="round" ${a.dash?'stroke-dasharray="5 4"':''}/>`;
  if(pts.length===1||a.scatter)for(let p of pts)cc+=`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4.6" fill="${c}" stroke="var(--paper)" stroke-width="1.5"/>`
 });
 if(mark!=null&&mark>=xmin&&mark<=xmax){
  let xx=x(mark),label=f(mark,4)+(g.xunit||'일'),bx=clamp(xx,L+27,W-35),tw=label.length*fs*.63+17;
  cc+=`<path d="M${xx} ${T+4}V${T+h}" stroke="var(--teal)" stroke-dasharray="4 4" stroke-width="1.45"/><rect x="${bx-tw/2}" y="0" width="${tw}" height="${fs+9}" fill="var(--pale)" rx="5"/>`+text(bx,fs+3,label,'middle','var(--strong)');
  for(let [i,d] of lines.entries()){
   const val=d.pts.find(p=>Math.abs(p[0]-mark)<1e-8)?.[1];if(val==null||!Number.isFinite(val)||(log&&val<=0))continue;
   cc+=`<circle cx="${xx}" cy="${y(val)}" r="5" fill="${d.c||colors[i]}" stroke="var(--paper)" stroke-width="2"/>`
  }
 }
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(g.label||lines.map(q=>q.name).join(', '))}">${cc}</svg><div hidden class="plottip"></div>`;
 const bubble=el.lastElementChild;
 function get(e){let r=el.getBoundingClientRect();let px=clamp((e.clientX-r.left)/r.width*W,L,L+w);return xmin+(px-L)/w*(xmax-xmin)}
 function near(a,t){return a.pts.reduce((p,q)=>!p||Math.abs(p[0]-t)>Math.abs(q[0]-t)?q:p,null)}
 el.onpointermove=e=>{
  let t=get(e),q=near(lines[0],t);if(!q)return;
  bubble.innerHTML=`<b>${f(q[0])}${g.xunit||'일'}</b>`+lines.map((a,i)=>{const z=near(a,q[0]);return !z||Math.abs(z[0]-q[0])>1e-7?'':`<div><i class="key" style="--c:${a.c||colors[i]}"></i>${esc(a.name)}　${f(z[1])}</div>`}).join('');
  bubble.hidden=false;bubble.style.left=x(t)>W/2?'6px':'auto';bubble.style.right=x(t)>W/2?'auto':'6px'
 };
 el.onpointerleave=()=>bubble.hidden=true;
 el.onclick=e=>{if(g.choose){let q=near(lines[0],get(e));if(q)g.choose(q[0])}};
}
function expandPlot(id){
 const obj=graphs[id];if(!obj)return;
 modal(obj.label||'그래프 크게 보기',legend(obj.lines)+plot(obj.lines,{...obj,big:true,choose:null})+'<p class="small gap">지점에 손가락을 대거나 마우스를 옮겨 값을 확인하세요.</p>',true);graphsDraw()
}
function zoomButton(graph){return ib('zoom:'+graph.match(/id="(.*?)"/)[1],'zoom','그래프 확대','tiny')}
function anatomy(entries,opts={}){
 const hash='a'+(++gid);
 const tone=ui.dark?'#60869a':'#9db9c9',tint=ui.dark?'#244554':'#e6f1f5';
 const dot=(x,y,c,r)=>`<circle cx="${x}" cy="${y}" r="${r+5}" fill="${c}" opacity=".19"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="var(--paper)" stroke-width="1.7"/>`;
 const labels=entries.map(([l,v,c,k],j)=>{
   const [px,py,xx,yy]=([[146,101,8,69],[186,76,321,29],[160,148,323,117],[150,184,7,184],[227,170,323,213]])[j];
   const left=xx<100,ex=left?xx+8:xx-8,org=opts.air?[[173,32],[165,49],[154,96],[184,120],[145,130]][j]:[px,py];
   const [a,b]=org;
   return `<g ${k?`class="organ" role="button" aria-label="${l} 선택" tabindex="0" data-act="set:key:${k}"`:''}>
    <path d="M${a} ${b} L${left?100:230} ${yy+3} H${ex}" fill="none" stroke="${c}" opacity=".8" stroke-width="1.1"/>
    ${dot(a,b,c,k===S.key?5.6:3.8)}
    <text x="${xx}" y="${yy-4}" text-anchor="${left?'start':'end'}" font-size="12.5" font-weight="600" fill="var(--mid)">${l}</text>
    <text x="${xx}" y="${yy+20}" text-anchor="${left?'start':'end'}" font-size="14" font-weight="700" fill="var(--ink)">${esc(v)}</text></g>`
 }).join('');
 return `<svg class="anat" viewBox="0 0 330 264" role="img" aria-label="인체 부위별 모형과 계산값">
 <defs><linearGradient id="${hash}" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="${tint}"/><stop offset="1" stop-color="${tone}" stop-opacity=".11"/></linearGradient>
 <path id="side${hash}" d="M165 5 Q144 5 144 26L143 30Q139 28 141 37L145 42 151 51 151 60Q150 64 130 69L114 73Q105 77 103 96L96 145 90 161 83 209Q82 217 77 225L73 249Q74 254 77 251L82 239 81 256Q84 259 86 255L89 240 88 257Q91 261 93 256L96 238 97 250Q102 253 103 246L102 222 105 210 116 165 122 130Q123 150 128 163L125 179Q114 204 121 262L156 262 165 225" />
 <radialGradient id="lung${hash}"><stop stop-color="#77d9ca"/><stop offset="1" stop-color="#249f99"/></radialGradient></defs>
 <g opacity=".6" fill="none" stroke="${tone}" stroke-width=".7" stroke-dasharray="2 5"><ellipse cx="165" cy="131" rx="97" ry="101"/><ellipse cx="165" cy="131" rx="80" ry="81"/></g>
 <g fill="url(#${hash})" stroke="${tone}" stroke-width="1.1"><use href="#side${hash}"/><use href="#side${hash}" transform="translate(330,0)scale(-1,1)"/></g>
 <g fill="none" stroke="${tone}" stroke-width="3.3" opacity=".52" stroke-linecap="round"><path d="M165 48V205M120 80Q139 71 165 82Q191 71 210 80M111 90L103 156 92 211M219 90L227 156 238 211M130 188Q146 210 165 211T200 188M142 212L139 260M188 212L191 260"/>
 ${Array.from({length:7},(_,j)=>`<path d="M126 ${88+j*8}Q147 ${84+j*8} 165 ${94+j*8}Q183 ${84+j*8} 204 ${88+j*8}"/>`).join('')}</g>
 <path d="M159 100Q155 68 144 80Q123 95 126 132Q127 144 147 134L158 128ZM171 100Q175 68 186 80Q207 95 204 132Q203 144 183 134L172 128Z" fill="url(#lung${hash})" stroke="#218f88" opacity=".9"/>
 <g stroke-linecap="round" fill="none"><path d="M165 51V94L144 111M165 94L186 111" stroke="#357d8e" stroke-width="6"/>
 <path d="M165 50V94L144 111M165 94L186 111M152 105V122M178 105V122M146 109L137 102M184 109L193 102M144 111L136 123M186 111L194 123" stroke="#dbfffc" stroke-width="2"/>
 <path d="M166 31V90L143 111M165 90L188 111" stroke="#037570" stroke-width="2.5" class="${opts.animate?'moving':''}"/></g>
 <path d="M166 119Q151 102 158 125Q165 138 176 135Q182 116 171 113Q166 114 166 119" fill="#e78478"/>
 <path d="M180 135Q173 147 177 154Q170 163 189 168Q203 161 198 145L181 144Z" fill="#94a2e7" stroke="#657acf"/>
 <path d="M130 149Q141 136 159 140L184 145Q177 158 155 158Q141 177 132 163Z" fill="#e4a065" stroke="#c77e42"/>
 <path d="M145 202V177Q143 172 154 172H185Q192 172 190 184V199Q188 207 170 206V213" fill="none" stroke="#6b88cc" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M157 182H178Q185 185 178 188H156Q149 191 156 195H178Q182 199 176 200H154" fill="none" stroke="#93a9dd" stroke-width="4" stroke-linecap="round"/>
 ${labels}</svg>`;
}
function bars(items,unitName='',max=null){
 let M=max||Math.max(...items.map(a=>a[1]),1e-50);
 return `<div class="stack">${items.map(([k,v,c],i)=>`<div><div class="between small"><span>${esc(k)}</span><b style="color:var(--ink)">${f(v)} ${unitName}</b></div><div class="bar gap"><i style="width:${clamp(100*v/M,0,100)}%;--c:${c||colors[i%colors.length]}"></i></div></div>`).join('')}</div>`
}

