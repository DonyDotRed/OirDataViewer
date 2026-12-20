'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),o=require('../js/engine.js');
const dir=path.resolve(__dirname,'../IRData'),data={},results={files:0,rows:0,tracks:0,channels:0,rawValues:0,gridChecks:0,roundTrips:0,co60ReferenceChecks:0};
function near(x,y,eps=1e-9){assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=eps*Math.max(1e-15,Math.abs(y)),x+' vs '+y)}
assert.equal(o.grid.length,275);
for(const f of fs.readdirSync(dir).filter(n=>n.endsWith('.ird'))){
 const b=new Uint8Array(fs.readFileSync(path.join(dir,f))).buffer,n=f.slice(0,-4);
 const d=o.parse(b,n);data[n]=d;results.files++;
 assert.throws(()=>o.parse(b.slice(0,-4),n));
 assert.throws(()=>o.parse(b,'Wrong'));
 for(const r of d.rows){
  results.rows++;assert.ok(r.e>0&&r.fa>=0&&r.fa<=1);assert.equal(r.organ.length,60);
  for(const [iso,s] of Object.entries(r.tracks)){
   results.tracks++;
   for(const [k,a] of Object.entries(s)){
    results.channels++;
    for(let i=0;i<a.xs.length;i++){
      const t=a.xs[i],v=a.ys[i];results.rawValues++;
      assert.ok(v>=0&&Number.isFinite(v));assert.equal(o.at(a,t,'grid'),v);results.gridChecks++;
      if(+k>=64)assert.ok(t>=1&&Number.isInteger(t));
      if(v>0&&iso===n){
       const p=o.solve(r,k,t,10000,'forward'),q=o.solve(r,k,t,p.M),z=o.solve(r,k,t,p.E*1000,'dose');
       near(q.I,p.I);near(q.E,p.E);near(q.M*q.z,p.E);near(z.M,p.M);results.roundTrips++;
      }
    }
    assert.equal(o.at(a,a.xs.at(-1)+1),null);
    assert.equal(o.at(a,a.xs[0]-.1),null)
   }
  }
 }
}
const find=t=>data['Co-60'].rows.find(r=>r.type===t&&r.size===5);
const M=find('M'),F=find('F'),S=find('S');
function published(actual,y){assert.equal(Number(actual.toPrecision(2)),y);results.co60ReferenceChecks++}
published(M.e,6.2e-9);
const deposition=[.9852,.9455,.8764,.6142,.3260,.2965,.5120,.7797,.8197,.7735,.6695];
const DEP=JSON.parse(fs.readFileSync(path.join(__dirname,'../js/data.js'),'utf-8').split(';')[0].split('=')[1]);
assert.equal(DEP.length,3);
for(const rows of DEP){
  assert.equal(rows.length,22);
  for(const a of rows)assert.ok(Math.abs(a.slice(1,6).reduce((x,y)=>x+y,0)-a[6])<.0002);
}
for(const [i,v] of o.sizes.entries()){
 const rr=data['Co-60'].rows.find(r=>r.type==='M'&&r.size===v);
 assert.ok(Math.abs(rr.main[32].ys[0]-deposition[i])<=.00005);
 assert.equal(DEP[2].find(d=>d[0]===v)[6],deposition[i])
}
results.depositionChecks=deposition.length;results.regionSums=66;
for(const [t,k,v] of [[1,32,.61],[1,64,.00033],[1,128,.085],[1,16,.49],[2,32,.33],[2,64,.00014],[2,128,.27],[2,16,.26],[3,32,.15],[3,64,8e-5],[3,128,.18],[3,16,.092]])published(o.at(S.main[k],t),v)
for(const [t,k,v] of [[1,32,7.2e-9],[1,64,1.3e-7],[1,128,5.3e-8],[1,16,9.6e-9],[2,32,1.3e-8],[2,64,3.1e-7],[2,128,1.7e-8],[3,32,2.8e-8],[7,32,8.4e-8],[7,64,1.7e-6],[7,128,1.8e-6]])published(o.solve(F,k,t,1).z,v)
for(const [t,k,v] of [[1,32,9.8e4],[1,64,1.1e3],[1,128,1.4e4],[1,16,7.8e4],[2,32,5.3e4],[3,32,2.5e4]])published(o.solve(M,k,t,1,'dose').M,v)
const small={xs:[1,3],ys:[1,.25]};
near(o.at(small,2),.5);near(o.at(small,2,'linear'),.625);assert.equal(o.at(small,2,'grid'),null);
for(const k of ['F','M','S','gut'])for(const t of [0,.1,1,30,365,3650]){
 const a=o.pathway(k,.1,1925,30,t);near(a.reduce((a,b)=>a+b),1,2e-9);assert.ok(a.every(x=>x>=0));
}
for(let method of ['wls','log'])near(o.fit(M,[1,2,3,7,30].map(t=>({t,M:1e5*o.at(M.main[32],t),s:1,key:32})),method).I,1e5);
near(o.repeated(M,32,3,2,2,100).M,(M.main[32].ys[10]+M.main[32].ys[22])*100);
const a=o.decay(8,8,4,1000,1,1,1,1,1,1);near(a.Te,4);near(a.a,500);near(a.U,500*4/Math.LN2*86400);
const w=o.wbc({gross:200,bg:100,t:100,tb:100,dist:25,ref:25,radius:6,eff:1,branch:50,mu:0,depth:0,dead:1});near(w.A,200);near(w.S,Math.sqrt(200+100));near(w.Ld,2.70554345+2*w.Lc,1e-7);
results.example=o.solve(M,32,7,1000);
console.log(JSON.stringify(results,null,2));
