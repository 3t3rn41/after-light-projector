/* HALO 16 | Millimetre tooling. All patterns are calculated here, without image assets. */
function buildWorkshop({T,scene,body,glass,carrier,mesh,rounded,cyl,box,ring,bolt,tag,color,
    black,dark,red,paint,trim,ivory,nickel,steel,gold,brass,film,plinth,optic,lamp}){

 const {PI,sin,cos,sqrt,abs,exp,pow,max,min}=Math, tau=2*PI;
 let seed=80137;
 const noise=()=>((seed=(seed*16807)%2147483647)/2147483647);
 // Linear-light strips in a dark studio. The key is a continuous overhead silk.
 const envW=512,envH=256,light=new Float32Array(envW*envH*4);
 const boxes=[[.14,.69,.069,.22,3.8,3.7,3.2],[.58,.72,.115,.054,2.1,2.5,3.1],
  [.87,.6,.014,.22,2.9,2.2,1.5],[.45,.5,.018,.22,1.4,1.55,1.9],[.34,.82,.13,.04,.77,.8,.85]];
 for(let y=0;y<envH;y++)for(let x=0;x<envW;x++){
   const a=x/envW,b=y/envH,n=(x+y*envW)*4,p=.023+.14*exp(-((b-.35)**2)/.012)+.055*b;
   light.set([p*1.13,p,p*.89,1],n);
   for(const [u,v,w,h,r,g,bl] of boxes){
      const q=1/(1+pow((u-a)/w,12)+pow((v-b)/h,12));
      light[n]+=q*r; light[n+1]+=q*g;light[n+2]+=q*bl;
   }
 }
 const hd=new T.DataTexture(light,envW,envH,T.RGBAFormat,T.FloatType);
 hd.mapping=T.EquirectangularReflectionMapping;hd.needsUpdate=true;scene.environment=hd;
 function map(size,pixel,repeat=1){
   let buf=new Uint8Array(size*size*4);
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const v=max(0,min(255,pixel(x,y,x/size,y/size)));buf.set([v,v,v,255],4*(x+size*y));
   }
   const a=new T.DataTexture(buf,size,size);a.magFilter=T.LinearFilter;a.minFilter=T.LinearMipmapLinearFilter;
   a.anisotropy=4;a.generateMipmaps=true;a.wrapS=a.wrapT=T.RepeatWrapping;a.repeat.set(repeat,repeat);a.needsUpdate=true;return a;
 }
 const tooth=map(128,()=>150+100*noise(),.023);
 const brush=map(256,(x,y)=>178+19*sin(y*17)+32*noise()+10*sin(3*y+x*.024),.037);
 const walnut=map(512,(x,y,u,v)=>{
   const a=v*139+1.8*sin(2*PI*u+.034*y)+.5*sin(6*PI*u+.28*y)+.17*noise();
   return 176+18*cos(a*2.1)+30*sin(.48*a)+10*sin(4*a)+19*noise()
 },.0026);
 const leather=map(128,(x,y)=>180+42*noise()+24*cos(2*y)*cos(3*x),.045);
 Object.assign(paint,{metalness:.25,roughness:.30,roughnessMap:tooth,bumpMap:tooth,bumpScale:.085});
 Object.assign(plinth,{map:walnut,bumpMap:walnut,bumpScale:.23,color:new T.Color('#8b5133'),metalness:.04,roughness:.39});
 Object.assign(black,{bumpMap:leather,bumpScale:.16,metalness:.21,roughness:.38});
 Object.assign(nickel,{color:new T.Color('#dce0dc'),metalness:.87,roughness:.345,roughnessMap:brush});
 Object.assign(gold,{color:new T.Color('#f1b960'),metalness:.83,roughness:.31});
 // A radial tool path on either face of the rotating plate. UVs on the planar
 // surface are millimetres in local coordinates, so the grain turns with the rim.
 const turned=map(768,(x,y,u,v)=>{
   const rad=222*Math.hypot(u-.5,v-.5);
   return 204+15*sin(rad*5.8)+12*sin(rad*2.35)+7*sin(rad*.32)+24*(noise()-.5)
 },1/222);
 turned.offset.set(.5,.5);
 const field=new Uint8Array(256*256*4);
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const angle=Math.atan2(j-127.5,i-127.5);
    field.set([127.5-127.5*sin(angle),127.5+127.5*cos(angle),248,255],4*(j*256+i));
 }
 const axes=new T.DataTexture(field,256,256);
 axes.wrapT=axes.wrapS=T.RepeatWrapping;axes.magFilter=axes.minFilter=T.LinearFilter;
 axes.repeat.set(1/222,1/222);axes.offset.set(.5,.5);axes.needsUpdate=true;
 const aluminium=new T.MeshPhysicalMaterial({color:0xcdd4d5,metalness:.84,roughness:.38,roughnessMap:turned,
    anisotropy:.7,anisotropyMap:axes,envMapIntensity:1.28,bumpMap:turned,bumpScale:.047});
 const rubber=color('#171d22',.045,.68), ink=color('#142628',.35,.52),felt=color('#203333',.05,.78);
 const spinLines=map(512,(x,y,u,v)=>174+35*sin(1256*Math.hypot(x/256-1,y/256-1))+26*noise());
 const stock=color('#703318',.38,.35,{map:spinLines,roughnessMap:spinLines});
 const knob=color('#142026',.76,.3),rim=color('#e6d2ac',.8,.32);
 // Ink is printed only on the front of the retaining ring and the flat hub.
 function inscription(g,diameter,centre,axis,words){
   const face=document.createElement('canvas');face.width=face.height=768;
   const c=face.getContext('2d');c.translate(384,384);c.scale(768/diameter,768/diameter);
   c.textAlign='center';c.textBaseline='middle';
   for(const [label,start,r,spacing,sz,ink,direction=1] of words){
     c.fillStyle=ink;c.font='600 '+sz+'px Arial';
     Array.from(label).forEach((ch,i)=>{
       const a=start+direction*(i-(label.length-1)/2)*spacing/r;
       c.save();c.rotate(a);c.translate(0,-r);if(direction<0)c.rotate(PI);c.fillText(ch,0,0,spacing*.94);c.restore()
     })
   }
   const tex=new T.CanvasTexture(face);tex.anisotropy=6;tex.colorSpace=T.SRGBColorSpace;
   const piece=mesh(g,new T.PlaneGeometry(diameter,diameter),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.02,depthWrite:false,toneMapped:false}),...centre);
   if(axis==='x')piece.rotation.y=PI/2;
   piece.castShadow=piece.receiveShadow=false;
 }
 // Front lens: blackened retaining rings, indexed focus, iris leaves, convex coating.
 function optics(){
   const y=154,z=37;
   const tube=(a,b,r,m,s=r)=>cyl(glass,m,(a+b)/2,y,z,r,b-a,'x',72,s);
   tube(97.2,118,16,steel);tube(100,108,19,brass);tube(113,125,21,black);
   tube(120,144,29,paint,22);tube(142,150,32,brass);tube(145,148,32.5,gold);
   tube(149,196,28,knob);tube(194,199,30.3,gold);tube(198,209,29,steel);
   tube(209,221,37,black,29);tube(220,233,37,knob);tube(228,231,37.35,gold);
   tube(233,235,36,nickel);tube(235,236,34,knob);
   for(let i=0;i<68;i++){
      const a=i*tau/68;
      const flute=box(glass,i%2?knob:steel,168,y+29*cos(a),z+29*sin(a),29.8,2.2,1.4);
      flute.rotation.x=a;
      if(i%2===0){
        const mark=box(glass,i===0?red:ivory,i%8===0?203.4:201.8,y+29.1*cos(a),z+29.1*sin(a),i%8===0?7.7:4.2,.22,.55);
        mark.rotation.x=a;
      }
   }
   for(const x of [152,184,191.2,218,225.5])ring(glass,x===184?gold:steel,x,y,z,x>216?(x===218?35.8:37.2):29,1,'x');
   const surround=new T.Shape(),opening=new T.Path();
   surround.absarc(0,0,33.72,0,tau,false);opening.absarc(0,0,26.9,0,tau,true);surround.holes.push(opening);
   const stop=mesh(glass,new T.ExtrudeGeometry(surround,{depth:1.21,bevelEnabled:true,bevelThickness:.24,bevelSize:.24,bevelSegments:3,curveSegments:48}),ink,236,y,z);
   ring(glass,nickel,237.46,y,z,33.82,.44,'x');
   ring(glass,steel,237.46,y,z,27.7,.43,'x');
   // A true through bore leaves the iris and lamp visible behind the lettering.
   stop.rotation.y=PI/2;
   inscription(glass,70,[237.52,y,z],'x',[
     ['H A L O    O P T I C S',0,30.8,2.67,4.65,'#fff2cf'],
     ['1 : 1.8    /    50 mm',PI,30.8,2.58,4.45,'#eddcc2',-1],
     ['16',-PI/2,30.8,2.56,4,'#edbb56'],['31',PI/2,30.8,2.56,4,'#edbb56']
   ]);
   tube(236,236.5,27,optic);tube(236.5,236.9,21,dark);ring(glass,steel,236.9,y,z,20.4,.45,"x");
   for(let i=0;i<10;i++){
     const a=i*tau/10;
     box(glass,steel,237,y+14*cos(a),z+14*sin(a),.32,1.1,15).rotation.x=a+.62;
   }
   tube(237,237.6,9,lamp);
   ring(glass,steel,237.5,y,z,9,.52,"x");
   const coat=new T.MeshPhysicalMaterial({color:0x16304d,transparent:true,opacity:.59,metalness:.7,
      roughness:.075,clearcoat:1,clearcoatRoughness:.03,iridescence:.86,ior:1.52,envMapIntensity:1.28,depthWrite:false});
   const cap=mesh(glass,new T.SphereGeometry(26,64,24,0,tau,0,PI/2),coat,237.9,y,z);
   cap.rotation.z=-PI/2;cap.scale.y=.2;cap.castShadow=false;
   ring(glass,brass,238,y,z,26,.75,'x');
   // Saddle is fixed to the column. The barrel slides out above it.
   rounded(body,black,132,108,1,21,42,16,5);
   box(body,steel,130,121.5,24,22,7,56);
   box(body,black,136,126,37,9,2.2,20);bolt(body,132,107,11,4.2);
   rounded(body,steel,106,110,-8,65,19,18,6,1);bolt(body,105,110,3);
 }
 function chassis(){
   // Ribbed service hatch at the rear, with inset louvres and exposed pivots.
   for(const [w,h,z,m] of [[272,188,-144,steel],[264,180,-149,ink],[257,174,-152,paint]])
     rounded(body,m,-51,140,z,w,h,5,18,1.1);
   for(const x of [-142,-75,-8])for(let j=0;j<12;j++){
     const y=87+j*10;
     rounded(body,dark,x,y,-155,46,5,3,2,.3);
     rounded(body,steel,x,y+2.4,-157,46,1.4,4,.7,.25);
   }
   for(const x of [-160,60])for(const y of [72,211]){
     cyl(body,gold,x,y,-156,4,3);box(body,black,x,y,-157.55,5,1,.4).rotation.z=.42
   }
   for(const y of [91,177]){
     cyl(body,brass,82,y,-146,5,33,'y');for(const d of [-10,10])cyl(body,gold,82,y+d,-146,5.6,3,'y')
   }
   // Side air grille, stepped housing and copper rear conduction fins.
   for(let i=0;i<12;i++){
     const y=80+i*10;
     const vent=rounded(body,dark,112.88,y,-74,62,4,2,1.8,.55);vent.rotation.y=PI/2;
     const lip=rounded(body,trim,114.8,y+2.1,-74,63,1.1,3,.5,.3);lip.rotation.y=PI/2;
   }
   for(const z of [-125,-22])for(const y of [74,210]){
     ring(body,black,113.61,y,z,4.1,.68,'x');
     cyl(body,nickel,114,y,z,3.3,4,'x',24);
     cyl(body,ink,116.06,y,z,1.89,.21,'x',6);
   }
   for(const [x,m,w,h] of [[113.55,brass,74,16],[114.18,knob,72.6,14.8]]){
      const slip=rounded(body,m,x,60,-74,w,h,.84,1.25,.25);slip.rotation.y=PI/2;
   }
   const badge=tag(body,'HALO     /     N° 031',115.34,60,-74,57,8,'','#f2dfb2',91);
   badge.rotation.y=PI/2;
   for(const z of [-106,-42])cyl(body,nickel,115,60,z,1.48,1.2,'x',12);
   for(let i=0;i<10;i++)box(body,brass,-255,80+15.3*i,-77,3.1,1,99);
   for(const x of [-182,128])for(const z of [-105,43]){
      cyl(body,rubber,x,-17,z,16,10,'y',40,19);cyl(body,brass,x,-13,z,17.8,3,'y');
   }
   rounded(body,felt,-27,23,-57,363,4,144,2,.8);
   for(const x of [-163,61])rounded(body,steel,x,27,-62,52,11,114,5,1);
   for(const y of [-6,8])rounded(body,brass,-27,y,-34,405,1.3,192,.6,.3);
   // Tension and gate carriers, travelling in different slots.
   rounded(body,black,92,213,12,46,8,10,3,.55);
   rounded(body,black,-78,52,10.3,10,36,9,3,.45);
   for(let i=-2;i<=2;i++){
      box(body,ivory,92+9*i,213,17.74,i===0?1.7:1,i===0?6:3,.78);
      if(abs(i)<2)box(body,ivory,-78,52+14*i,15,4.6,1,1);
   }
   for(const [x,y] of [[-214,230],[-198,86],[52,103],[161,232]]){
      cyl(body,black,x,y,14,13,7);ring(body,gold,x,y,17.5,11.6,.8)
   }
   // Two staggered rows of stitching on the grip.
   rounded(body,black,-30,289,-102,98,19,27,8,1.6);
   for(let i=0;i<17;i++)for(const y of [283,295])box(body,brass,-70+i*5,y,-87.1,3,.5,.68);
   const y=113;
   for(const x of [-55,-24,7]){
      ring(body,brass,x,y,25.7,11.2,.8);
      for(let j=-4;j<=4;j++){
        const a=j*.49;
        box(body,ivory,x+14*sin(a),y+14*cos(a),15.66,.7,j%2?1.4:2.6,.52).rotation.z=-a;
      }
   }
   tag(body,'RUN        GATE       LUX',-24,90,15.56,89,8,'#202d34','#f5e0ae',80);
   for(const x of [-108,0])for(const y of [149,177])bolt(body,x,y,20.6,1.72);
   // The ±18 mm demonstration must clear both columns, even with the mask installed.
   // Both cheeks and the crossbars travel with the film, never across its width.
   for(const x of [54,94]){
      rounded(carrier,steel,x,154,34,5,42,35,2,.7);
      for(const yy of [140,168])bolt(carrier,x,yy,53.1,2.6)
   }
   for(const yy of [137,171]){
      rounded(carrier,brass,74,yy,53,44,4,3,1,.42);
      for(let i=-3;i<=3;i++)box(carrier,i?ivory:red,74+i*4.7,yy,54.9,.58,i?2.4:3.9,.5)
   }
   // Feet of the reel towers clamp to the cast case.
   for(const x of [-109,74]){
      rounded(body,steel,x,253,-54,58,18,57,7);
      for(const u of [-21,21])bolt(body,x+u,253,-23,3)
   }
 }
 function cheek(g,z,id){
   const s=new T.Shape();
   s.absarc(0,0,104,0,tau,false);
   function hole(x,y,r){const o=new T.Path();o.absarc(x,y,r,0,tau,true);s.holes.push(o)}
   hole(0,0,26);
   // Milled windows: round the two outer corners and the neck of each aperture.
   for(let i=0;i<6;i++){
      const a=i*tau/6, o=new T.Path(), v=(x,y)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)];
      o.moveTo(...v(46,-10));o.quadraticCurveTo(...v(42,0),...v(46,10));
      o.lineTo(...v(76,33));o.quadraticCurveTo(...v(85,40),...v(89,27));
      o.quadraticCurveTo(...v(98,0),...v(89,-27));o.quadraticCurveTo(...v(85,-40),...v(76,-33));
      o.closePath();s.holes.push(o);
      const b=a+PI/6;
      hole(77*cos(b),77*sin(b),4.1);hole(57*cos(b),57*sin(b),2.9);
      const line=box(g,steel,67*cos(b),67*sin(b),z+Math.sign(z)*1.54,9,1,.4);line.rotation.z=b;
      if(z>0)bolt(g,37*cos(a),37*sin(a),z+1.6,2.64);
   }
   mesh(g,new T.ExtrudeGeometry(s,{depth:1.56,bevelEnabled:true,bevelThickness:.63,bevelSize:.8,bevelSegments:2,curveSegments:8}),aluminium,0,0,z-.78);
   const k=Math.sign(z);
   ring(g,nickel,0,0,z,104.6,2.1);ring(g,steel,0,0,z+k*1.4,100.2,.64);
   ring(g,rim,0,0,z+k*1.2,42.4,.68);
   ring(g,steel,0,0,z+k*1.23,30.6,.7);
   cyl(g,knob,0,0,z,31,3.4);
   if(z>0){
     const dial='#182c30';
     inscription(g,88,[0,0,z+1.48],'z',[
        [id==='A'?'SUPPLY':'TAKE UP',0,36.5,3.54,5.9,dial],
        ['HALO 16',PI,36.5,3.48,5.5,dial,-1],
        [id,-PI/3,36.5,6,8.1,dial],[id,PI/3,36.5,6,8.1,dial]
     ]);
     ring(g,rim,0,0,z+1.37,94.7,.24);
     for(let j=0;j<60;j++){
       const a=j*tau/60;box(g,j===0?red:steel,97*cos(a),97*sin(a),z+1.53,j%5?1.5:3.6,j%5?.62:1.28,.27).rotation.z=a;
     }
   }
 }
 function bearing(group,r,variable,reel){
   // Sliding bush with a continuous spindle through the film plane.
   cyl(group,variable?brass:steel,0,0,-15,reel?11:5.4,reel?21:15);
   if(variable)cyl(group,steel,0,0,-18,5.2,15);
   if(!reel)cyl(group,steel,0,0,0,5.1,20);
   if(reel){
      cyl(group,black,0,0,0,35.4,20);
   }
 }
 return {optics,chassis,cheek,bearing,stock};
}
