/* OIR Lab. Pure numerical routines, no DOM. The PHE 05 layout is inferred from the supplied set. */
'use strict';
function buildEngine(){
const elements='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
const sizes=[.001,.003,.01,.03,.1,.3,1,3,5,10,20],grid=[0,1/24,2/24];
for(const [a,b,d] of [[.125,2,.125],[2.25,5,.25],[5.5,10,.5],[11,100,1],[110,1100,10],[1200,3600,100],[4000,18000,1000]])for(let k=a;k<=b;k+=d)grid.push(k);
grid.push(365,1095,3650,18250);grid.sort((a,b)=>a-b);
const names={32:'전신',64:'소변 · 24시간',128:'대변 · 24시간',16:'소화관',8:'폐',4:'간 ＊',2:'갑상선 ＊',1:'골격 ＊'};
const routes={A:'흡입',G:'경구 섭취',B:'혈중 직접입력',V:'기체·증기 ＊'};
const order=[32,8,16,64,128,4,1,2];
function fail(s){throw Error(s)}
function parse(raw,expected){
 const v=new DataView(raw),dec=new TextDecoder('windows-1252'); let i=4;
 function bytes(n){const s=dec.decode(new Uint8Array(raw,i,n));i+=n;return s}
 function uint(){return v.getUint8(i++)}
 function f(){const x=v.getFloat32(i,true);i+=4;if(!(x>=0&&Number.isFinite(x)&&x<1e12)) fail('수치 범위 오류');return x}
 if(v.byteLength<64||bytes(10).trim()!=='PHE 05')fail('지원하지 않는 IRD 헤더');
 const version=bytes(10).trim(),stamp=bytes(19);
 if(!version.startsWith('RPI'))fail('RPI 형식 확인 필요');
 const nuclide=/^[A-Z][a-z]?-[0-9]{1,3}[mn]?/.exec(dec.decode(new Uint8Array(raw,i,10)))?.[0];
 if(!nuclide||nuclide!==expected)fail('파일명과 내부 핵종명이 다릅니다');
 i+=nuclide.length;
 function isotope(){
   const symbol=elements[uint()],len=uint(),mass=bytes(4).slice(0,len);
   if(!symbol||!/^\d{1,3}[mn]?$/.test(mass))fail('핵종 식별 오류');
   return symbol+'-'+mass
 }
 if(isotope()!==nuclide)fail('원자번호·질량수 오류');
 function material(){
   const name=bytes(uint()).replace(/\s+/g,' ').trim(),code=uint(),fa=f();
   if(!name||/[\x00-\x1f]/.test(name)||code!==0||fa>1)fail('물질 형식 또는 단위 확인 필요');
   return {name,fa}
 }
 const rows=[];
 function record(route,size,group){
   const {name,fa}=material();
   if(group&&group.name!==name)fail('입자군과 물질 불일치');
   const organ=Array.from({length:60},f),e=f(),n=uint(),tracks={};
   if(e<=0||n>60)fail('선량계수 또는 계열 확인 필요');
   for(let j=0;j<n;j++){
    const key=isotope(),mask=uint(),series={};
    for(let id=1;id<=128;id*=2)if(mask&id){
      let count=v.getUint16(i,true);i+=2;
      if(count>grid.length)fail('시간축 버전 확인 필요');
      const xs=[],ys=[];
      for(let h=0;h<count;h++){
        let y=f(),t=grid[h];
        if(id>=64&&(!Number.isInteger(t)||t<1))continue;
        xs.push(t);ys.push(y);
      }
      if(xs.length)series[id]={xs,ys}
    }
    tracks[key]=series;
   }
   const main=tracks[nuclide]||{};
   const type=name.match(/^\(([^)]+)\)/)?.[1]||'';
   if(route==='A'&&main[32]?.ys[0]>1.001)fail('침착분율 확인 필요');
   rows.push({route,size,name,fa,e,organ,tracks,main,type,idx:rows.length})
 }
 try{
  for(const route of ['B','G','A','V']){
   const n=uint();
   for(let j=0;j<n;j++){
    if(route==='A'){const g=material();for(let size of sizes)record('A',size,g)}
    else record(route,null)
   }
  }
 }catch(e){if(e instanceof RangeError)fail('잘렸거나 다른 판본의 데이터입니다');throw e}
 if(i!==v.byteLength||!rows.length)fail('파일 길이 또는 구조 확인 필요');
 return {nuclide,stamp,version,rows,bytes:i}
}
function point(series,t,method='log'){
 if(!series||!Number.isFinite(t))return null;
 const {xs,ys}=series;
 if(t<xs[0]||t>xs.at(-1))return null;
 let a=0,b=xs.length-1;while(a<b){let m=(a+b)>>1;if(xs[m]<t)a=m+1;else b=m}
 if(Math.abs(xs[a]-t)<1e-10)return {value:ys[a],exact:true,low:xs[a],high:xs[a]};
 if(method==='grid'||!a)return null;
 let x=xs[a-1],z=xs[a],p=ys[a-1],q=ys[a],u=(t-x)/(z-x),log=method==='log'&&p>0&&q>0;
 return {value:log?Math.exp((1-u)*Math.log(p)+u*Math.log(q)):(1-u)*p+u*q,exact:false,low:x,high:z,log}
}
const at=(s,t,m)=>point(s,t,m)?.value??null;
function solve(r,key,t,value,mode='inverse',method='log'){
 const info=point(r.main[key],t,method),m=info?.value;
 if(!(value>=0&&Number.isFinite(value)&&value<=1e18))return null;
 const I=mode==='forward'?value:mode==='dose'?value*1e-3/r.e:m>0?value/m:null;
 if(I===null||!Number.isFinite(I))return null;
 return {info,m,I,M:m==null?null:m*I,E:I*r.e,z:m>0?r.e/m:null};
}
function fit(row,obs,method='wls',interp='log',lag=0){
 const values=obs.map(({t,key,M,s})=>({t:t+lag,key,M,s,m:at(row.main[key],t+lag,interp)}));
 if(!values.length||values.some(o=>!(o.m>0&&o.M>0&&o.s>0)))return null;
 let a=0,b=0,log=method==='log';
 for(const {m,M,s} of values){
  if(log){const w=1/Math.log1p((s/M)**2);a+=w*Math.log(M/m);b+=w}
  else{a+=m*M/s**2;b+=(m/s)**2}
 }
 const I=log?Math.exp(a/b):a/b,se=1/Math.sqrt(b);
 let chi=0;
 for(let o of values){o.pred=o.m*I;o.res=log?Math.log(o.M/o.pred)/Math.sqrt(Math.log1p((o.s/o.M)**2)):(o.M-o.pred)/o.s;chi+=o.res**2}
 return {I,E:I*row.e,se,values,chi,lag,lo:log?I*Math.exp(-1.96*se):Math.max(0,I-1.96*se),hi:log?I*Math.exp(1.96*se):I+1.96*se}
}
function repeated(row,key,t,n,spacing,I,method){
 let sum=0,count=0;
 for(let j=0;j<n;j++){const x=t-j*spacing;if(x<0)break;const y=at(row.main[key],x,method);if(y==null)return null;sum+=y;count++}
 return {M:sum*I,I:I*count,E:I*count*row.e,count}
}
// Matrix exponential via scaling and squaring. Columns are donor states.
function evolve(start,edges,t){
 const n=start.length,A=Array.from({length:n},()=>Array(n).fill(0));
 for(const [from,to,k] of edges){A[from][from]-=k*t;A[to][from]+=k*t}
 const steps=Math.max(0,Math.ceil(Math.log2(Math.max(1,...A.map((r,j)=>Math.abs(r[j])*4)))));
 const B=A.map(r=>r.map(q=>q/(2**steps)));
 function mult(M,N){return M.map(r=>r.map((_,i)=>r.reduce((v,x,k)=>v+x*N[k][i],0)))}
 let P=B.map((r,i)=>r.map((_,j)=>+(i===j))),C=P;
 for(let k=1;k<=16;k++){C=mult(C,B).map(r=>r.map(x=>x/k));P=P.map((r,i)=>r.map((x,j)=>x+C[i][j]))}
 for(let k=0;k<steps;k++)P=mult(P,P);
 return P.map(r=>r.reduce((v,x,i)=>v+x*start[i],0))
}
function pathway(kind,fa,half,clear,t){
 const k=Math.LN2/half,h=Math.LN2/clear;
 if(kind==='gut'){
  let edges=[[0,1,20.57],[1,2,6],[1,5,6*fa/(1-fa)],[2,3,2],[3,4,2],[4,6,2],[5,6,h]];
  for(let j=0;j<6;j++)edges.push([j,7,k]);
  return evolve([1,0,0,0,0,0,0,0],edges,t);
 }
 let [fr,sr,ss]=({F:[1,30,0],M:[.2,3,.005],S:[.01,3,.0001]})[kind];
 return evolve([fr,1-fr,0,0,0],[[0,2,sr],[1,2,ss],[2,3,h],[0,4,k],[1,4,k],[2,4,k]],t)
}
function decay(Tp,Tb,t,A,energy,yieldN,abs,mass,wr,wt){
 let l=Math.LN2*(1/Tp+1/Tb),a=A*Math.exp(-l*t),U=A*(-Math.expm1(-l*t))/l*86400;
 let D=U*energy*yieldN*abs*1.602176634e-13/mass;
 return {Te:Math.LN2/l,a,U,D,H:D*wr,part:D*wr*wt}
}
function wbc({gross,bg,t,tb,dist,ref,radius,eff,branch,mu,depth,dead}){
 const geometry=d=>radius**2/(Math.hypot(d,radius)*(Math.hypot(d,radius)+d))/2;
 const eps=eff/100*geometry(dist)/geometry(ref)*Math.exp(-mu*depth),p=eps*branch/100;
 const net=gross-bg*t/tb,S=Math.sqrt(gross+bg*(t/tb)**2),b=bg*t/tb;
 const k=1.6448536269514722,Lc=k*Math.sqrt(b*(1+t/tb)),Ld=k*k+2*Lc;
 const throughput=1/(1+gross/t*dead*1e-6);
 return {net,eps,p,Lc,Ld,S,throughput,b,A:net/(p*t),MDA:Ld/(t*p),u:S/(t*p),omega:geometry(dist)}
}
return {parse,point,at,grid,sizes,names,routes,order,solve,fit,repeated,evolve,pathway,decay,wbc,elements}
}
const OIR=buildEngine();
if(typeof module!=='undefined')module.exports=OIR;
