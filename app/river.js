/* 纸上星河. Original folded paper, moon, timberline and water.
   Phase is the sole time variable. Cached layers are independent of seek order. */
const paperFlight=(()=>{
 'use strict'
 const {PI,sin,cos,abs,min,max,pow}=Math,TAU=2*PI
 let set
 function rand(seed){
   let v=seed>>>0
   return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296}
 }
 function layer(w,h,paint){
   const sheet=document.createElement('canvas')
   sheet.width=w*3;sheet.height=h*3
   const c=sheet.getContext('2d');c.scale(3,3);paint(c)
   return sheet
 }
 function polygon(c,v,...points){
   c.beginPath();for(const p of points)c.lineTo(...p);c.closePath()
   c.fillStyle=v;c.fill()
 }
 function line(c,v,l,...points){
   c.beginPath();for(const p of points)c.lineTo(...p)
   c.strokeStyle=v;c.lineWidth=l;c.stroke()
 }
 function spot(c,x,y,r,v){
   c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=v;c.fill()
 }
 function stops(g,colors){
   for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i])
   return g
 }
 const fade=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),colors)
 function aura(c,x,y,r,...colors){
   spot(c,x,y,r,stops(c.createRadialGradient(x,y,0,x,y,r),colors))
 }
 function tree(c,r,x,y,h,ink){
   const lean=(r()-.5)*h*.09
   polygon(c,ink,[x-.024*h,y],[x+.025*h,y],[x+lean,y-h])
   for(const side of [-1,1]){
     const step=5+Math.floor(5*r())
     for(let j=0;j<step;j++){
       const u=(j+.45)/step,where=x+lean*(1-u),cy=y-h+h*u*.86
       const dx=(.04+u*.18)*side*h*(.62+r()*.6)
       polygon(c,ink,[where,cy-h*.08],[where+dx*.76,cy+h*.06],[where+dx,cy+h*.08],
         [where+dx*.45,cy+h*.07],[where+dx*.65,cy+h*.118],[where-side*.02*h,cy+h*.14])
     }
   }
 }
 function relief(k,distance){
   const r=rand(377+k*1049)
   const radiance=['#a77774','#6c6374','#394c66','#132f45'][k]
   const shadow=['#ac807e','#725b6a','#38455b','#162e40'][k]
   const bottom=['#eab095','#bb8580','#82707d','#31485a'][k]
   const w=distance+324
   return layer(w,144,c=>{
     const noise=Array.from({length:9},(_,ix)=>{
       const dx=58*pow(.51,ix),samples=Array.from({length:Math.ceil(w/dx)+4},()=>r()-.5)
       return x=>{let i=Math.floor(x/dx),u=x/dx-i;return (samples[i]*(1-u)+samples[i+1]*u)*pow(.57,ix)}
     })
     const Y=x=>88+12.5*k+11*sin(.044*x+1.34+k*5.3)+5*sin(x*.094+k*2.3)
        +noise.reduce((sum,f)=>sum+f(x)*22,0)
     const outline=[]
     for(let n=0;n<=w*3;n++)outline.push([n/3,Y(n/3)])
     const ridge=fade(c,0,75+k*11,0,149,radiance,shadow,bottom)
     polygon(c,ridge,[0,146],...outline,[w,146])
     c.save();c.clip()
     for(let j=0;j<w*1.4;j++){
       const x=w*r(),y=Y(x),len=(r()+.19)*17
       const lean=-.55-.47*sin(x*.17+1.2*k)-.16*r(),a=x+lean*len*.36
       polygon(c,r()>.46?'#ffbf9013':'#131f3815',[x,y-.16],[a-.7,y+len*.38],[a+.15,y+len*.34],[x+lean*len*.82,y+len],[a+1.6,y+len*.23])
     }
     c.restore()
     if(k>=2)for(let j=0;j<w*2;j++){
       const x=w*r(),y=Y(x)
       if(y>90)tree(c,r,x,y+1,(1.6+pow(r(),2)*2.9)*(k===3?1.4:.75),radiance)
     }
   })
 }
 function bank(side){
   const r=rand(880+side)
   return layer(129,83,c=>{
     const y=x=>32+48*pow(x/127,1.27)+2.4*sin(x*.15+side*4)+.52*cos(.85*x)
     const ink='#081928',points=[]
     for(let i=0;i<129;i++)points.push([i,y(i)])
     polygon(c,ink,[0,84],...points,[129,84])
     for(let j=0;j<250;j++){
       const x=r()*128,h=(1.7+(1-x/130)*38)*(.22+pow(r(),2)*.85)
       tree(c,r,x,y(x)+1,h,j>156?'#081725':'#0e2234')
     }
     for(let j=0;j<130;j++){
       const x=r()*126,h=r()*3
       line(c,'#895e5521',.26,[x,y(x)+1],[x+3,y(x)+h+1])
     }
   })
 }
 function setup(){
   const sky=layer(338,145,c=>{
     const r=rand(1709)
     c.fillStyle=fade(c,0,-5,0,139,'#08152c','#163557','#405578','#b37879','#ffc287');c.fillRect(0,0,338,146)
     for(let j=0;j<255;j++){
       const x=r()*338,y=80-x*.26+(r()+r()+r()-1.5)*35
       aura(c,x,y,r()*14+6,j%3?'#81beed08':'#d49bca0b','#947dc100')
     }
     for(let j=0;j<6400;j++){
       const x=r()*338,y=79-x*.26+(r()+r()+r()-1.5)*27
       spot(c,x,y,.03+r()*.16,j%4?'#faebce44':'#8bc9e382')
     }
     for(let j=0;j<1620;j++){
       const x=r()*338,y=r()*99,w=pow(r(),7)
       spot(c,x,y,.095+.34*w,j%3?'#ffd8ab9c':'#f5faff75')
       if(w>.94)aura(c,x,y,1+1.8*r(),'#eedaa548','#f9e3bb00')
     }
   })
   const lunar=layer(68,68,c=>{
     const r=rand(777)
     spot(c,34,34,30.45,fade(c,28,0,39,65,'#fffce4','#fff1c0','#f8c178'))
     c.save();c.clip()
     for(let j=0;j<55;j++){
       const a=r()*TAU,d=31*Math.sqrt(r()),x=34+cos(a)*d,y=34+sin(a)*d
       aura(c,x,y,r()*9+1.5,j%2?'#c9805823':'#fff9d74d','#ea995100')
     }
     for(let j=0;j<1800;j++){
       const x=r()*68,y=r()*68,w=.06+pow(r(),8)*1.1
       spot(c,x,y,w,'#b3684509');spot(c,x+.12,y+.17,w*.78,'#fffbe828')
     }
     c.restore();c.strokeStyle='#fff6c7';c.lineWidth=.36;c.beginPath();c.arc(34,34,30.36,0,TAU);c.stroke()
   })
   const distance=[19,42,73,108]
   const r=rand(3183)
   return {sky,lunar,distance,mountains:distance.map((v,i)=>relief(i,v)),banks:[bank(0),bank(1)],
     stars:Array.from({length:74},()=>[r()*334,r()*80,r()*TAU,r()*.42+.22]),
     waves:Array.from({length:950},()=>[r()*327,r()*42,r()*TAU,r()]),
     hairs:Array.from({length:105},()=>[r(),r(),r(),r()])}
 }
 function plane(c,q){
   const x=49+220*q,y=81-24*sin(3*q*PI)-15*q
   const pitch=-.085-.37*cos(3*q*PI),bank=.66*sin(4*q*PI)+.15
   const project=([a,b,d])=>{
     const z=b*cos(bank)-d*sin(bank),v=b*sin(bank)+d*cos(bank),u=a-.32*z,w=v+.47*z
     return [x+u*cos(pitch)-w*sin(pitch),y+w*cos(pitch)+u*sin(pitch)]
   }
   const tip=project([34,0,0]),tail=project([-31,0,1]),keel=project([-27,0,14])
   const far=project([-32,-32,-6]),near=project([-33,32,-6]),fold=project([-18,0,-.5])
   function face(a,b,d,colors){
     const coord=(u,v)=>[a[0]+u*(b[0]-a[0])+v*(d[0]-a[0]),a[1]+u*(b[1]-a[1])+v*(d[1]-a[1])]
     const g=fade(c,...coord(.96,0),...coord(.1,.8),...colors)
     polygon(c,g,a,b,d)
     for(const [u,v,l,s] of set.hairs){
       const e=u*.95,h=v*(.96-e)
       line(c,s>.5?'#93452627':'#fffdec57',.115,coord(e,h),coord(e+.016*l,h+.011*s))
     }
   }
   c.lineJoin='round'
   face(tip,tail,far,['#962418','#e65b27','#ffbc69'])
   polygon(c,'#ffd289dd',tip,far,project([-16,-13,-2]))
   line(c,'#fff7cc',.48,far,tip)
   face(tip,tail,keel,['#771a19','#af3223','#812318'])
   face(tip,fold,keel,['#ae3219','#e95628','#ff8835'])
   line(c,'#f58a47',.45,keel,tip)
   const nearTab=project([-16,13,-2])
   face(tip,fold,near,['#f9bb7c','#fffad9','#fffbe7'])
   face(tip,nearTab,near,['#fff5cc','#ffb45e','#f57a3d'])
   line(c,'#9c271d',.8,[near[0],near[1]+.5],tip)
   line(c,'#fff1bc',.58,near,tip)
   line(c,'#fffbea',.34,nearTab,tip)
 }
 function draw(canvas,q){
   if(!set)set=setup()
   const c=canvas.getContext('2d')
   c.setTransform(canvas.width/320,0,0,canvas.height/180,0,0)
   c.drawImage(set.sky,-q*16,0,338,145)
   for(const [a,y,k,d] of set.stars){
     const x=a-q*14,r=d*(.79+.24*sin(q*14+k))
     spot(c,x,y,r,'#fff7d5')
     if(d>.54){aura(c,x,y,r*7,'#ffe9b573','#fffffe00');line(c,'#fffff272',.2,[x,y-r*3],[x,y+r*3])}
   }
   const mx=235-q*164,my=72-29*sin(q*PI)
   aura(c,mx,my,112,'#ffde8bcc','#ffd48644','#ffcb6900')
   aura(c,mx,my,56,'#fff5bac9','#ffde9a82','#ffe5ab00')
   c.drawImage(set.lunar,mx-34,my-34,68,68)
   for(let i=0;i<13;i++){
     const x=407-(i*131+q*47)%504,y=78-(i*11.1)%43
     const g=fade(c,x-63,y,x+55,y,'#ffcc8a00','#ffe3ae67','#ffc09100')
     polygon(c,g,[x-64,y],[x-8,y-.92],[x-4,y-1.9],[x+15,y-.85],[x+52,y+.6],[x-12,y+.15])
   }
   for(let k=0;k<4;k++){
     const d=set.distance[k]
     c.drawImage(set.mountains[k],-q*d-1,0,d+324,144)
     if(k<3)aura(c,mx,120+k*7,92-k*15,'#ffd78860','#ffe0a500')
   }
   c.fillStyle=fade(c,0,139,0,181,'#925b63','#634962','#344662','#132d49')
   c.fillRect(0,139,320,42)
   c.save()
   c.scale(1,-1)
   for(let i=0;i<21;i++){
     const row=i*.48
     c.globalAlpha=.55*pow(1-i/21,1.5)
     const d=set.distance[3],shift=sin(q*20+i*6.7)*(.32+.2*i)
     c.drawImage(set.mountains[3],(q*d+1+shift+4)*3,(139-1.86*row)*3-3,936,3,4,-139-row-.55,312,.6)
   }
   c.restore()
   const glow=fade(c,mx-48,0,mx+48,0,'#f79a5700','#ffbe7c25','#ffd27b69','#ffbe7c25','#f79a5700')
   c.fillStyle=glow;c.fillRect(0,139,320,42)
   for(const [a,h,k,d] of set.waves){
     const y=139+h,x=a-4+sin(k+q*9)*2.2
     const lit=abs(x-mx)<5+h*.44+sin(k*32+q*21)*7
     c.fillStyle=lit?(d<.5?'#ffe2a4c9':'#ffc58482'):d>.6?'#191c3970':'#faad811c'
     c.fillRect(x,y,1+(1+sin(q*12+k))*(1.4+h*.047),.2+h*.009)
   }
   for(let i=0;i<74;i++){
     const h=i*.55,x=mx+sin(i*67+9*q)*(3+h*.38)
     c.fillStyle=i%4?'#ffe39cbb':'#fff3c5d4';c.fillRect(x-2,139+h,1.8+1.5*cos(i+q*14)+h*.024,.28+h*.008)
   }
   for(let k=0;k<2;k++){
     c.save();if(k){c.translate(320,0);c.scale(-1,1)}
     c.drawImage(set.banks[k],-42-(k?1:-1)*(q-.5)*34,106,129,83)
     c.restore()
   }
   plane(c,q)
 }
 return draw
})()
