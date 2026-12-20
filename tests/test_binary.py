"""Independent byte-level check on the bundled samples. Python 3 and Node.js."""
from pathlib import Path
import json, struct, subprocess, base64
ROOT=Path(__file__).resolve().parents[1]
code="""
const fs=require('node:fs'),o=require('./js/engine.js');
const pack=JSON.parse(fs.readFileSync('js/data.js','utf8').split('const PACK=')[1].split(';')[0]);
for(const [n,txt] of Object.entries(pack)){
 const b=Buffer.from(txt,'base64');if(!b.equals(fs.readFileSync('IRData/'+n+'.ird')))throw Error(n);
 const d=o.parse(new Uint8Array(b).buffer,n);
 for(const r of d.rows)console.log(JSON.stringify([n,r.route,r.name,r.fa,[...r.organ,r.e],r.tracks]));
}
"""
proc=subprocess.Popen(['node','-e',code],cwd=ROOT,stdout=subprocess.PIPE,text=True,encoding='utf8')
count=values=coeff=hidden=0
def read_u8():
    return struct.unpack('B',file.read(1))[0]
def material():
    desc=' '.join(file.read(read_u8()).decode('cp1252').split())
    u,a=struct.unpack('<Bf',file.read(5))
    assert u==0
    return desc,a
# Independent construction of the candidate grid. Agreement does not validate its physical meaning.
ts=[0,1/24,2/24]+[x/8 for x in range(1,17)]+[x/4 for x in range(9,21)]+[x/2 for x in range(11,21)]+list(range(11,101))
ts=sorted(ts+list(range(110,1101,10))+[365,1095,3650,18250]+list(range(1200,3601,100))+list(range(4000,18001,1000)))
assert len(ts)==275
pack=json.loads((ROOT/'js/data.js').read_text().split('const PACK=')[1].split(';')[0])
for name,raw in pack.items():
 with (ROOT/'IRData'/(name+'.ird')).open('rb') as file:
    assert base64.b64decode(raw)==file.read()
    file.seek(43+len(name)+6)
    for route in 'BGA':
      for group_idx in range(read_u8()):
        if route=='A':material()
        for size_idx in range(11 if route=='A' else 1):
            title,fa=material()
            cols=struct.unpack('<61f',file.read(244))
            n,r,label,alpha,coef,tracks=json.loads(proc.stdout.readline())
            assert (n,r,title,alpha)==(name,route,label,fa)
            assert list(cols)==coef
            count+=1
            coeff+=len(cols)
            samples=read_u8()
            assert samples==len(tracks)
            for expected,series in tracks.items():
                z,number,mask=struct.unpack('<B5pB',file.read(7))
                assert expected.split('-')[1]==number.decode()
                for j in range(8):
                    if mask & (1<<j):
                        length=struct.unpack('<H',file.read(2))[0]
                        data=struct.unpack('<%df'%length,file.read(length*4))
                        pairs=[(t,a) for t,a in zip(ts,data) if j<6 or (t>=1 and t==int(t))]
                        assert pairs==list(zip(series.get(str(1<<j),{}).get('xs',[]),series.get(str(1<<j),{}).get('ys',[])))
                        values+=len(pairs)
                        hidden+=length-len(pairs)
    assert file.read()==bytes([0])
assert not proc.stdout.read() and proc.wait()==0
print(json.dumps(dict(files=len(pack),rows=count,coefficients=coeff,time_points=values,skipped_excretion_non_days=hidden,exact=True),indent=2))
