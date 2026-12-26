'use strict';
/* Independent offline oracle: normal-vector construction + bisection on pack area.
   Use Node.js 20+. No WebGL context is necessary for the numerical checks. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const bench=require('../input/bench.js'),model=require('./path.js');
const {PI,sqrt,abs,hypot,atan2}=Math;
const read=k=>fs.readFileSync(path.join(__dirname,'..',k));
const lines=k=>read(k).toString('utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split(','));
const near=(a,b,t=1e-7)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&abs(a-b)<=t,[a,b,t].join(' / '));
const raw=lines('input/rollers.csv').map(([id,x,y,r,t,title,k])=>[id,+x,+y,+r,+t,title,k]);
assert.deepEqual(raw,bench.rollers);
assert.deepEqual([bench.pitch,bench.thickness,bench.gauge,bench.fps,bench.end],[7.6,.145,16,24,480]);
assert.deepEqual(bench.arm,[-14,0,14]);assert.deepEqual(bench.eye,[-18,-9,0,9,18]);
assert.deepEqual([bench.gate,bench.span,bench.gateTol],[[74,154],[272,273],1]);
assert.equal(raw.map(r=>r[0]).join(''),'ACDEFGHB');
assert.equal(raw.filter(r=>r[4]<0).length,1);
const vendor=read('app/vendor/three.min.js');
assert.equal(vendor.length,669884);
assert(read('app/vendor/LICENSE.md').includes('Permission is hereby granted'));
assert(read('app/vendor/LICENSE.md').includes('three.js authors'));
console.log('CHECK 1 input / dimensions / offline vendor');
function arc(d){
 const a=d.i,b=d.o;
 return atan2(a.x*b.y-a.y*b.x,a.x*b.x+a.y*b.y);
}
function pathAt(g,e,ra,rb){
 const p=raw.map(([id,x,y,r,s])=>({id,x:x+(id==='G'?g:0),y:y+(id==='E'?e:0),r:id==='A'?ra:id==='B'?rb:r,s}));
 const parts=[];
 for(let j=1;j<p.length;j++){
   let a=p[j-1],b=p[j],x=b.x-a.x,y=b.y-a.y,z=x*x+y*y,h=a.s*a.r-b.s*b.r;
   const link=sqrt(z-h*h),nx=(x*h+y*link)/z,ny=(y*h-x*link)/z;
   a.o={x:a.s*nx,y:a.s*ny};b.i={x:b.s*nx,y:b.s*ny};
   if(a.i)parts.push({id:a.id,len:abs(arc(a))*a.r,angle:arc(a)});
   const start=[a.x+a.o.x*a.r,a.y+a.o.y*a.r];
   const end=[b.x+b.i.x*b.r,b.y+b.i.y*b.r];
   parts.push({id:a.id+b.id,len:hypot(start[0]-end[0],start[1]-end[1]),start,end});
 }
 const fg=parts[8],xg=fg.end[0]+(fg.start[0]-fg.end[0])*(154-fg.end[1])/(fg.start[1]-fg.end[1]);
 return {parts,total:parts.reduce((a,k)=>a+k.len,0),walk:parts[4].len+parts[5].len+parts[6].len,error:xg-74};
}
function reference(g,e,t,b){
 const film=t*7.6,a=sqrt(80*80-film*.145/PI);
 let l=42,h=47;
 for(let n=0;n<35;n++){
   const z=(h+l)/2,used=PI*(z*z-43*43)/.145+pathAt(g,e,a,z).total-b;
   if(used<film)l=z;else h=z;
 }
 const r=(l+h)/2,expected=pathAt(g,e,a,r);
 return {...expected,ra:a,rb:r,film,take:PI*(r*r-43*43)/.145};
}
function contacts(geo){
 let length=0;
 for(const [i,p] of geo.parts.entries()){
   near(length,p.from);length+=p.len;
   if(p.kind==='line'){
     const v=geo.wheels[i/2],w=geo.wheels[i/2+1],dx=p.q.x-p.p.x,dy=p.q.y-p.p.y;
     near(hypot(dx,dy),p.len);
     for(const [c,end]of [[v,p.p],[w,p.q]]){
       near(hypot(c.x-end.x,c.y-end.y),c.r);
       near((end.x-c.x)*dx+(end.y-c.y)*dy,0);
     }
   }else{
     assert.equal(Math.sign(p.angle),p.id==='G'?-1:1);
     for(const [a,b] of [[0,geo.parts[i-1].q],[1,geo.parts[i+1].p]]){
       const v=model.at(p,a);near(v.x,b.x);near(v.y,b.y);
     }
   }
 }
 near(length,geo.total);
}
let scenarios=0,samples=0,allowed=0,worst=0,difference=0;
for(const e of [-14,0,14])for(const g of [-18,-9,0,9,18]){
 const base=pathAt(g,e,80,43).total;scenarios++;
 let prev=null;
 for(let t=0;t<=480;t++){
   const u=model.setup(e,g,t),v=reference(g,e,t,base);
   assert.equal(u.parts.length,13);contacts(u);samples++;
   for(const k of ['ra','rb','film','total','error','take','walk']){
     const tol=k==='take'?2e-7:1e-7;
     near(u[k],v[k],tol);difference=Math.max(difference,abs(u[k]-v[k]));
   }
   v.parts.forEach((p,i)=>{assert.equal(p.id,u.parts[i].id);near(p.len,u.parts[i].len);if(p.angle)near(p.angle,u.parts[i].angle)});
   near(u.balance,0);worst=Math.max(worst,abs(u.balance));
   const isOk=abs(v.error)<=1&&v.walk>=272&&v.walk<=273;
   assert.equal(u.pass,isOk);assert.equal(isOk,!e&&!g);allowed+=Number(isOk);
   assert(u.wheels.every(w=>Number.isFinite(w.spin)));
   if(prev){
     assert(prev.ra>u.ra&&prev.rb<u.rb&&prev.film<u.film&&prev.take<u.take);
     for(let i=0;i<8;i++)assert((u.wheels[i].spin-prev.wheels[i].spin)*raw[i][4]>0);
   }
   const pts=model.trace(u);near(pts[0].m,0);near(pts.at(-1).m,u.total);
   assert(pts.every((p,i)=>Number.isFinite(p.x+p.y)&&(!i||p.m>pts[i-1].m)));
   prev=u;
 }
}
assert.equal(samples,7215);assert.equal(allowed,481);
console.log('CHECK 2 tangent normal / circle contact / arc direction',scenarios,'combinations',samples,'states');
console.log('CHECK 3 independent pack-area bisection max difference',difference,'mm / residual',worst,'mm');
console.log('CHECK 4 valid states',allowed,' / radius and signed spin monotonic');
const samplesIn=lines('input/cases.csv');assert.equal(samplesIn.length,5);
for(const [id,a,b,t,...expected] of samplesIn){
 const v=model.setup(+b,+a,+t);
 [v.error,v.walk,v.total,v.film,v.take,v.ra,v.rb,+v.pass].forEach((x,i)=>near(x,+expected[i],.0005));
}
for(const vals of [[0,5,0],[14,0,-1],[-14,-9,481],[0,0,.5],['0',0,0],[0,Infinity,12],[12,18,0]])assert.throws(()=>model.setup(...vals),/bad setting/);
console.log('CHECK 5 five acceptance samples / seven invalid inputs');
if(!process.argv.includes('--numbers')){
 const proof='rubric/evidence/';
 for(const [name,arm,eye,t] of [['home',0,0,0],['jam',-14,18,0],['end',0,0,480]]){
   const saved=lines(proof+name+'.csv'),g=model.setup(arm,eye,t);assert.equal(saved.length,13);
   saved.forEach((r,i)=>{
     const seg=g.parts[i];assert.equal(r.length,25);assert.equal(r[0],seg.id);assert.equal(r[1],seg.kind);
     if(seg.kind==='arc')near(+r[2],seg.angle*180/PI);else assert.equal(r[2],'');
     [seg.len,t,eye,arm,g.error,g.walk,g.total,g.film,g.take,g.ra,g.rb,+g.pass,0].forEach((x,j)=>near(+r[j+3],x));
     assert.equal(r[16],'mint');assert.equal(r[17],'soft');assert.equal(+r[18],100);
   });
 }
 console.log('CHECK 6 three browser exports / 39 segment records');
 const seen=lines(proof+'browser.csv'),widths=[320,390,720,880,1120,1440];
 for(const w of widths){
   const subset=seen.filter(r=>+r[0]===w);
   for(const action of ['open','jam','gate-fixed','threaded','end','paused','midpoint','wine','layers','blue','custom-cam','reset'])assert(subset.some(r=>r[1]===action));
 }
 assert.equal(seen.filter(r=>r[1].startsWith('block-')).length,15);
 assert.equal(seen.filter(r=>r[1]==='picked-all').length,2);
 assert(seen.some(r=>r[1]==='full-run'&&+r[4]===480));
 for(const r of seen){
   const g=model.setup(+r[3],+r[2],+r[4]);assert.equal(+r[6],+g.pass);
   [g.error,g.walk,g.total,g.film,g.take].forEach((x,i)=>near(x,+r[7+i],.0005));
   assert(+r[13]>=86&&+r[14]>85000&&+r[15]===1);
 }
 console.log('CHECK 7 browser widths',widths.join('/'),'observations',seen.length);
 const images=['start-1440','start-320','jam-1440','wine-390','layers-1440','assembly'];
 for(const name of images){
   const png=read(proof+name+'.png');assert.equal(png.subarray(1,4).toString(),'PNG');
   if(name.includes('-'))assert.equal(png.readUInt32BE(16),+name.split('-')[1]);
   assert(png.readUInt32BE(20)>280&&png.length>12000);
 }
 console.log('CHECK 8 five UI snapshots + one WebGL capture');
}
if(process.argv[2]&&process.argv[2]!=='--numbers'){
 const g=model.setup(+process.argv[3],+process.argv[2],+process.argv[4]);
 console.log({eye:g.eye,arm:g.arm,tick:g.tick,pass:g.pass,error:g.error,walk:g.walk,travel:g.film,take:g.take});
}
console.log('RESULT PASS | 15 configurations | 7215 states | 481 aligned | 13 lengths | 5 input cases');
