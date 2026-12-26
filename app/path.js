/* Directed external and internal common tangents in the film plane. */
(function(global){
 'use strict';
 const data=typeof module==='object'?require('../input/bench.js'):global.BenchData;
 const {cos,sin,PI,atan2,hypot,sqrt,asin}=Math,TAU=2*PI;
 function track(arm,eye,ra,rb){
   const wheels=data.rollers.map(([id,x,y,r,s,title,kind])=>({id,title,kind,x:x+(kind==='gate'?eye:0),
     y:y+(kind==='arm'?arm:0),r:id==='A'?ra:id==='B'?rb:r,s}));
   let total=0,parts=[];
   for(let i=0;i<wheels.length-1;i++){
     const a=wheels[i],b=wheels[i+1],dx=b.x-a.x,dy=b.y-a.y;
     const d=hypot(dx,dy),dr=a.r*a.s-b.r*b.s;
     if(d<=a.r+b.r)throw Error('overlap');
     const th=atan2(dy,dx)+asin(dr/d);
     const contact=m=>({x:m.x+m.s*m.r*sin(th),y:m.y-m.s*m.r*cos(th)});
     const p=contact(a),q=contact(b);
     a.out=p;b.in=q;
     if(a.in){
       const start=atan2(a.in.y-a.y,a.in.x-a.x);
       const end=atan2(p.y-a.y,p.x-a.x);
       const angle=(((end-start)*a.s%TAU)+TAU)%TAU*a.s;
       a.wrap=angle;
       const len=Math.abs(angle)*a.r;
       parts.push({kind:'arc',id:a.id,start,len,angle,a,from:total});total+=len;
     }
     const len=sqrt(d*d-dr*dr);
     parts.push({kind:'line',id:a.id+b.id,p,q,len,from:total});total+=len;
   }
   const gate=parts.find(k=>k.id==='FG'), walk=parts.filter(k=>['DE','E','EF'].includes(k.id)).reduce((a,b)=>a+b.len,0);
   const x=gate.p.x+(gate.q.x-gate.p.x)*(data.gate[1]-gate.p.y)/(gate.q.y-gate.p.y);
   return {wheels,parts,total,walk,x};
 }
 const real=(n,arr)=>Number.isFinite(n)&&arr.includes(n);
 function setup(arm,eye,tick){
   if(!real(arm,data.arm)||!real(eye,data.eye)||!Number.isInteger(tick)||tick<0||tick>data.end)throw Error('bad setting');
   const Ra=data.rollers[0][3],Rb=data.rollers.at(-1)[3],base=track(arm,eye,Ra,Rb);
   const film=tick*data.pitch,a=sqrt(Ra**2-film*data.thickness/PI);
   let b=Rb,geo=base,take=0;
   if(tick){
     for(let i=0;i<5;i++){
       take=film+base.total-geo.total;
       b=sqrt(Rb**2+take*data.thickness/PI);
       geo=track(arm,eye,a,b);
     }
   }
   const error=geo.x-data.gate[0],centred=Math.abs(error)<=data.gateTol, taut=geo.walk>=data.span[0]&&geo.walk<=data.span[1];
   const rolling=(Ra-a)*TAU/data.thickness,wound=(b-Rb)*TAU/data.thickness;
   geo.wheels.forEach((w,i)=>{
     const v=base.wheels[i];
     if(i===0)w.spin=rolling;
     else if(i===7) w.spin=wound;
     else{
       // Fixed guide tangent rotation and length already traversed.
       const pt=(T)=>T.parts.find(p=>p.id===w.id),now=pt(geo),before=pt(base);
       const delta=atan2(sin(now.start-before.start),cos(now.start-before.start));
       w.spin=(film+before.from-now.from)*w.s/w.r+delta;
     }
   });
   return {...geo,film,take,ra:a,rb:b,arm,eye,tick,error,centred,taut,pass:taut&&centred,
      balance:film-(geo.total-base.total)-PI*(b*b-Rb*Rb)/data.thickness};
 }
 function at(k,t){
   if(k.kind==='line')return {x:k.p.x+(k.q.x-k.p.x)*t,y:k.p.y+(k.q.y-k.p.y)*t};
   let a=k.start+t*k.angle;return {x:k.a.x+k.a.r*cos(a),y:k.a.y+k.a.r*sin(a)};
 }
 function trace(geo){
   const nodes=[];
   for(let k of geo.parts){
     const n=k.kind==='arc'?Math.max(2,Math.ceil(Math.abs(k.angle)*16)):1;
     for(let i=0;i<n;i++)nodes.push({...at(k,i/n),m:k.from+k.len*i/n});
   }
   nodes.push({...geo.parts.at(-1).q,m:geo.total});return nodes;
 }
 const api={setup,trace,at,data};
 if(typeof module==='object')module.exports=api;
 else global.FilmPath=api;
})(globalThis);
