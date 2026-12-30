/* The film plane is parallel to XY. Each roller carries a separately movable rim. */
(function(){
'use strict';
const T=THREE, M=Math, pi=M.PI,tau=pi*2;
function lab(host){
 const canvas=host.querySelector('canvas'),scene=new T.Scene(), cam=new T.OrthographicCamera(-310,310,310,-310,10,5000);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const gl=renderer.getContext();
 let lastDraw=null;
 function ready(){
   if(!lastDraw)return true;
   return gl.clientWaitSync(lastDraw,0,0)!==gl.TIMEOUT_EXPIRED;
 }
 const dbg=gl.getExtension('WEBGL_debug_renderer_info');
 const low=!!(dbg&&/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)));
 const body=new T.Group(), moving=new T.Group(),glass=new T.Group(),carrier=new T.Group();
 scene.add(body,moving,glass,carrier);
 const color=(hex,metalness=.32,roughness=.47,opts={})=>new T.MeshStandardMaterial({color:hex,metalness,roughness,...opts});
 const black=color('#202d34',.54,.32),dark=color('#0f1a1f',.41,.38),red=color('#e74c25',.28,.36),
 paint=color('#196b66',.39,.26),trim=color('#79c1a8',.49,.34),ivory=color('#fff0cd',.16,.42),
 nickel=color('#c3c8bc',.84,.23),steel=color('#546068',.76,.22),gold=color('#e1a757',.76,.28),
 brass=color('#99612d',.74,.34),film=color('#3c251e',.26,.43),plinth=color('#4b3026',.16,.52),
 optic=color('#175377',.69,.11,{emissive:'#051929'}),lamp=color('#fff0ae',.2,.25,{emissive:'#ffab40',emissiveIntensity:.5});

 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 renderer.shadowMap.type=low?T.PCFShadowMap:T.PCFSoftShadowMap;
 function mesh(group,geo,mat,x=0,y=0,z=0){
   const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;group.add(o);return o;
 }
 function box(g,m,x,y,z,w,h,d){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z)}
 function rounded(g,m,x,y,z,w,h,d,r=5,b=1.3){
   const a=w/2,bh=h/2,s=new T.Shape();
   r=M.min(a,bh,r); s.moveTo(-a+r,-bh);s.lineTo(a-r,-bh);s.quadraticCurveTo(a,-bh,a,-bh+r);
   s.lineTo(a,bh-r);s.quadraticCurveTo(a,bh,a-r,bh);s.lineTo(-a+r,bh);s.quadraticCurveTo(-a,bh,-a,bh-r);
   s.lineTo(-a,-bh+r);s.quadraticCurveTo(-a,-bh,-a+r,-bh);
   return mesh(g,new T.ExtrudeGeometry(s,{depth:d,curveSegments:w>125?10:5,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:w>125?9:3}),m,x,y,z-d/2);
 }
 function cyl(g,m,x,y,z,r,d,axis='z',count=48,r2=r){
   const c=mesh(g,new T.CylinderGeometry(r,r2,d,count),m,x,y,z);
   if(axis==='z')c.rotation.x=pi/2; if(axis==='x')c.rotation.z=-pi/2; return c;
 }
 function ring(g,m,x,y,z,r,t=1.2,axis='z'){
   const o=mesh(g,new T.TorusGeometry(r,t,8,72),m,x,y,z);
   if(axis==='x')o.rotation.y=pi/2;return o;
 }
 function tag(g,label,x,y,z,w,h,bg,fg,size=80){
   const a=document.createElement('canvas');a.width=M.round(128*w/h);a.height=128;
   const c=a.getContext('2d');c.clearRect(0,0,a.width,128);c.fillStyle=fg;
   c.font='bold '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,a.width/2,70,a.width-15);
   const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.1,depthWrite:false,toneMapped:false}),x,y,z);
 }
 function bolt(g,x,y,z,r=3.1){
   cyl(g,nickel,x,y,z,r,2.5,'z',18);
   const slot=box(g,black,x,y,z+1.32,r*1.4,.7,.35);slot.rotation.z=M.sin(x+y);
 }
 // Merge only immutable draw calls in one local frame. Movable wheel transforms stay separate.
 function batch(g){
   const bags=new Map();
   for(const o of [...g.children]){
     if(!o.isMesh||o.material.isMeshBasicMaterial||o.material.transparent)continue;
     o.updateMatrix();
     let list=bags.get(o.material)||[];list.push(o);bags.set(o.material,list);
   }
   bags.forEach((list,m)=>{
     if(list.length<2)return;
     const verts=[],norms=[],uv=[],indices=[];
     // Keep the exact triangle order, vertex normals and UV seams of the machining paths.
     // A round-over often shares a corner with the next triangle. Only reuse exact matches.
     for(const o of list){
       const buf=o.geometry;
       buf.applyMatrix4(o.matrix);
       const v=buf.attributes.position.array,n=buf.attributes.normal.array,u=buf.attributes.uv.array;
       const offset=verts.length/3;
       if(buf.index){
         for(const i of buf.index.array)indices.push(offset+i);
         for(const value of v)verts.push(value);
         for(const value of n)norms.push(value);
         for(const value of u)uv.push(value);
       }else{
         for(let i=0,t=0;i<v.length;i+=3,t+=2){
           const end=verts.length/3,lo=M.max(offset,end-16);
           let j=end-1;
           for(;j>=lo;j--){
             const a=j*3,b=j*2;
             if(verts[a]===v[i]&&verts[a+1]===v[i+1]&&verts[a+2]===v[i+2]&&
                norms[a]===n[i]&&norms[a+1]===n[i+1]&&norms[a+2]===n[i+2]&&
                uv[b]===u[t]&&uv[b+1]===u[t+1])break;
           }
           if(j<lo){
             j=end;
             verts.push(v[i],v[i+1],v[i+2]);norms.push(n[i],n[i+1],n[i+2]);uv.push(u[t],u[t+1]);
           }
           indices.push(j);
         }
       }
       buf.dispose();g.remove(o);
     }
     const geo=new T.BufferGeometry();
     geo.setIndex(indices);
     geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
     geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));mesh(g,geo,m);
   });
 }
 const works=buildWorkshop({T,scene,body,glass,carrier,mesh,rounded,cyl,box,ring,bolt,tag,color,
    black,dark,red,paint,trim,ivory,nickel,steel,gold,brass,film,plinth,optic,lamp});
 works.chassis();works.optics();
 rounded(body,plinth,-27,2,-34,404,26,190,10,2);

 rounded(body,black,-27,16,-36,392,6,179,3,.8);
 rounded(body,steel,-27,20,-52,368,4,144,2,.55);
 rounded(body,paint,-53,140,-72,324,225,137,28,4.2);
 rounded(body,trim,-55,142,-2,323,215,8,27,1.5);
 rounded(body,paint,-55,142,3,315,208,5,24,1.5);
 rounded(body,black,-49,145,8,215,157,4,25,1.5);
 rounded(body,steel,-49,145,11,204,149,3,20,.9);
 rounded(body,black,-49,145,14,199,144,2,19,.5);
 // Rear heat sink.
 rounded(body,black,-232,148,-78,42,156,94,9,1.2);
 for(let k=0;k<10;k++)rounded(body,steel,-242,78+15.3*k,-77,29,5,105,1,1);
 for(const x of [-191,77])for(const y of [58,226])bolt(body,x,y,7.78,4);
 for(const x of [-135,36])for(const y of [88,201])bolt(body,x,y,16.28);
 // Indicator, identification and transport wheel.
 rounded(body,brass,-54,163,17,119,40,2,5,.9);
 rounded(body,ivory,-54,163,19,114,36,1,4,.35);
 tag(body,'HALO  /  16',-54,168,20,100,19,'#ffedc4','#1a3b39',94);
 tag(body,'LIGHT  IN  MOTION',-54,154,20,89,7,'#ffedc4','#824022',81);
 for(let n=0;n<5;n++)rounded(body,steel,-104,101+6*n,16,38,2,2,.9,.2);
 for(const [x,m] of [[-55,red],[-24,trim],[7,gold]]){
   cyl(body,black,x,113,15.8,11,3.5);cyl(body,steel,x,113,21,12,9);cyl(body,m,x,113,27,9.8,5);box(body,ivory,x,118,30,1.6,6,1);
 }
 for(let k=0;k<6;k++)rounded(body,dark,-177,118+k*14,7,16,5,1.5,2,.6);
 // Reel arms with offset sockets and leather carrying handle.
 for(const [x,y] of [[-125,366],[104,366]]){
   const arm=rounded(body,black,x+(x>0?-22:12),290,-53,34,189,34,13,2);
   arm.rotation.z=x>0?-.28:.165;
   cyl(body,paint,x,y,-42,32,79);
   for(const z of [-77,-70,-13,-7])ring(body,z===-77?gold:steel,x,y,z,32,1.05);
   cyl(body,black,x,y,-83,30,4);ring(body,brass,x,y,-85,26,1);
   cyl(body,steel,x,y,-85,14,3,'z',8);cyl(body,nickel,x,y,-87,6,3,'z',6);
   for(let i=0;i<6;i++){const a=i*pi/3;cyl(body,brass,x+20*M.cos(a),y+20*M.sin(a),-85.6,2,1.6)}ring(body,gold,x,y,-1,25,2);
   cyl(body,steel,x,y,11,13,68);
 }
 for(const x of [-76,17])rounded(body,brass,x,269,-102,15,36,19,5);
 rounded(body,plinth,-30,289,-102,121,18,25,8,2.5);
 // The left and right flywheel sockets and a sliding arm under G.
 for(const [x,y] of [[-214,230],[-198,86],[52,103],[161,232]]){
   rounded(body,black,x+(x>100?-38:x< -190?16:0),y,1,x>100?108:61,37,18,11,1.8);
   cyl(body,brass,x,y,16,10,28);
 }
 rounded(body,steel,-65,56,10,16,55,10,7,1);
 rounded(body,dark,-65,56,17,7,47,5,3,.35);
 rounded(body,steel,92,200,9,74,20,15,8,1);
 rounded(body,dark,92,200,18,55,9,5,4,.4);
 // Gate frame behind film, fiducial teeth and collimator.
 rounded(body,steel,74,154,10.8,49,32,11,5,.7);
 rounded(body,nickel,74,154,19,26,46,14,4,1);
 box(body,dark,74,154,26,16,27,2);
 for(let i=-2;i<=2;i++)for(const x of [66,82])box(body,gold,x,154+i*7.6,27.2,3,3,2.8);
 batch(glass);batch(body);batch(carrier);
 // Machine rests on a recessed studio platform.
 const floor=mesh(scene,new T.PlaneGeometry(4400,4400),new T.ShadowMaterial({opacity:.085}),0,-22.15,0);
 floor.rotation.x=-pi/2;floor.castShadow=false;
 const contact=document.createElement("canvas");contact.width=contact.height=128;
 const b=contact.getContext("2d"),h=b.createRadialGradient(64,64,23,64,64,64);
 h.addColorStop(0,"rgba(18,21,25,.76)");h.addColorStop(1,"rgba(18,21,25,0)");b.fillStyle=h;b.fillRect(0,0,128,128);
 const feet=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false});
 for(const x of [-182,128])for(const z of [-105,43]){
   const spot=mesh(scene,new T.PlaneGeometry(85,85),feet,x,-21.98,z);
   spot.rotation.x=-pi/2;spot.castShadow=spot.receiveShadow=false;
 }
 const shadow=document.createElement('canvas');shadow.width=shadow.height=128;
 const c=shadow.getContext('2d'),fade=c.createRadialGradient(64,64,8,64,64,64);
 fade.addColorStop(0,'rgba(32,30,16,.5)');fade.addColorStop(.62,'rgba(22,30,18,.32)');fade.addColorStop(1,'rgba(16,20,12,0)');
 c.fillStyle=fade;c.fillRect(0,0,128,128);
 const occlusion=mesh(scene,new T.PlaneGeometry(615,340),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}),-25,-22,-27);
 occlusion.rotation.x=-pi/2;occlusion.castShadow=occlusion.receiveShadow=false;
 const key=new T.DirectionalLight(0xffe9bc,2.55);
 key.castShadow=true;key.position.set(-385,870,510);key.target.position.set(0,150,0);
 Object.assign(key.shadow.camera,{left:-420,right:420,bottom:-420,top:420,near:100,far:1900});
 key.shadow.mapSize.set(low?1536:2048,low?1536:2048);key.shadow.normalBias=.58;key.shadow.bias=-.00017;key.shadow.radius=3;
 const fill=new T.HemisphereLight(0xf8faff,0xb4a797,1.18),rim=new T.DirectionalLight(0xfff3da,2.1);
 rim.position.set(170,260,-380);scene.add(key,key.target,fill,rim);
 const wheels=new Map(),dummies=[];
 function makeWheel(id){
   const root=new T.Group(),turn=new T.Group(),cap=new T.Group(),rear=new T.Group();
   root.add(turn,cap,rear);moving.add(root);
   const isReel=id==='A'||id==='B',variable=id==='G'||id==='E';
   const r=BenchData.rollers.find(v=>v[0]===id)[3],tone=variable?red:nickel;
   const roll=cyl(rear,isReel?works.stock:steel,0,0,0,1,16,'z',isReel?96:48);
   works.bearing(turn,r,variable,isReel);
   if(isReel){
      works.cheek(turn,-11.2,id);works.cheek(cap,11.2,id);
      cyl(cap,id==='A'?paint:trim,0,0,15,27,6);ring(cap,gold,0,0,18,23,2.2);
      cyl(cap,steel,0,0,19,13,6,'z',10);cyl(cap,nickel,0,0,22,7,3,'z',8);
      box(cap,black,0,0,23.75,9,2,.8);
      const indicator=box(cap,red,78,45,13.35,9,5,1.7);
      indicator.rotation.z=pi/6;
   }else{
      cyl(turn,black,0,0,-11,r+3,3.8);
      cyl(cap,tone,0,0,10.9,r+2.9,4.4);ring(cap,variable?brass:steel,0,0,13,r-3,1.35);
      cyl(cap,black,0,0,14,r*.48,4,'z',10);bolt(cap,0,0,17,4);
      for(let i=0;i<6;i++){
        const a=i*pi/3;box(cap,variable?ivory:dark,M.cos(a)*(r-4.2),M.sin(a)*(r-4.2),13.63,2.4,2.4,1.14);
      }
      box(cap,ivory,0,r-1,13.65,2,6,1.21);
   }
   batch(turn);batch(cap);
   const proxy=new T.Mesh(new T.SphereGeometry(isReel?96:r+3,12,6),new T.MeshBasicMaterial({visible:false}));
   proxy.name=id;root.add(proxy);dummies.push(proxy);wheels.set(id,{root,turn,cap,roll,proxy});
 }
 for(const row of BenchData.rollers)makeWheel(row[0]);
 // Perforations and orange leader use longitudinal distance, including the circular arcs.
 const tapeMap=document.createElement('canvas');tapeMap.width=256;tapeMap.height=128;
 const ink=tapeMap.getContext('2d');
 ink.fillStyle='#f39b38';ink.fillRect(0,0,256,128);ink.fillStyle='#421d19';ink.fillRect(0,21,256,86);
 for(let i=0;i<4;i++){
   const x=64*i;
   ink.fillStyle='#372634';ink.fillRect(x+3,23,58,82);
   ink.fillStyle='#efbe6d';ink.beginPath();ink.arc(x+35,45+i*3,16,0,tau);ink.fill();
   ink.fillStyle='#ad5033';ink.beginPath();ink.moveTo(x+5,73);ink.lineTo(x+26,52+i*6);ink.lineTo(x+58,90);ink.lineTo(x+58,102);ink.lineTo(x+5,102);ink.fill();
   ink.fillStyle='#182630';ink.beginPath();ink.moveTo(x+4,99);ink.lineTo(x+45,64);ink.lineTo(x+58,80);ink.lineTo(x+58,103);ink.lineTo(x+4,103);ink.fill();
   for(const y of [6,112])ink.clearRect(x+5,y,28,10);
 }
 const stripe=new T.CanvasTexture(tapeMap);stripe.wrapS=T.RepeatWrapping;stripe.colorSpace=T.SRGBColorSpace;
 const surface=color('#ffffff',.15,.43,{side:T.DoubleSide,map:stripe,alphaTest:.28,emissive:'#da661f',emissiveIntensity:.14});
 const ribbon=mesh(scene,new T.BufferGeometry(),surface);
 const edgeMat=color('#ffb43e',.22,.4,{emissive:'#ffab40',emissiveIntensity:.42});
 const rail=mesh(scene,new T.BufferGeometry(),edgeMat);
 function wind(g,spread){
   g.wheels.forEach(w=>{
     const {root,turn,cap,roll,proxy}=wheels.get(w.id);
     root.position.set(w.x,w.y,37+spread*46);
     roll.scale.x=roll.scale.z=w.r;roll.rotation.y=w.spin;
     
     turn.rotation.z=cap.rotation.z=w.spin;cap.position.z=spread*91;proxy.position.z=spread*91+12;
   });
   carrier.position.z=spread*46;glass.position.x=spread*73; glass.position.z=spread*46;
   const path=FilmPath.trace(g),verts=[],uv=[],idx=[],pts=[],z=37+46*spread;
   for(let i=0;i<path.length;i++){
     const {x,y,m}=path[i],u=(m-g.film)/(BenchData.pitch*4);
     verts.push(x,y,z-8,x,y,z+8);uv.push(u,0,u,1);pts.push(new T.Vector3(x,y,z+7.92));
     if(!i)continue;
     const q=i*2;idx.push(q-2,q-1,q,q-1,q+1,q);
   }
   let bg=new T.BufferGeometry();
   bg.setIndex(idx);bg.setAttribute('position',new T.Float32BufferAttribute(verts,3));bg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   bg.computeVertexNormals();ribbon.geometry.dispose();ribbon.geometry=bg;
   // Follow the same contact polyline as the ribbon, even along the straight spans.
   const border=[],tubeIdx=[];
   for(let j=0;j<pts.length;j++){
     const p=pts[j],along=pts[Math.min(pts.length-1,j+1)].clone().sub(pts[Math.max(0,j-1)]).normalize();
     for(let k=0;k<6;k++){
       const x=.78*M.cos(k*tau/6),y=.08*M.sin(k*tau/6);
       border.push(p.x-x*along.y,p.y+x*along.x,p.z+y);
       if(j){const a=j*6+k,b=j*6+(k+1)%6;tubeIdx.push(a-6,b-6,a,b-6,b,a)}
     }
   }
   const rimGeo=new T.BufferGeometry();rimGeo.setIndex(tubeIdx);
   rimGeo.setAttribute('position',new T.Float32BufferAttribute(border,3));rimGeo.computeVertexNormals();
   rail.geometry.dispose();rail.geometry=rimGeo;
 }
 const halo=mesh(scene,new T.TorusGeometry(1,.046,6,80),new T.MeshBasicMaterial({color:'#ffb948'}));halo.castShadow=false;
 let view={yaw:.49,pitch:.225,scale:1,x:4,y:224,z:-10},width=1,height=1,geo=null,spread=0,active='';
 function aim(){
   const ratio=width/height,full=M.max(605,675/ratio)/view.scale;
   Object.assign(cam,{left:-full*ratio/2,right:full*ratio/2,top:full/2,bottom:-full/2});
   const c=M.cos(view.pitch),s=M.sin(view.pitch);
   cam.position.set(view.x+1550*M.sin(view.yaw)*c,view.y+1550*s,view.z+1550*M.cos(view.yaw)*c);
   cam.lookAt(view.x,view.y,view.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 }
 function highlight(){
   halo.visible=!!active;if(!active)return;
   const target=wheels.get(active),w=geo.wheels.find(o=>o.id===active);
   halo.position.copy(target.root.position);halo.position.z+=spread*91+21;
   halo.scale.setScalar(active==='A'||active==='B'?111:w.r+6.6);
 }
 function render(){
   if(lastDraw)gl.deleteSync(lastDraw);
   aim();highlight();renderer.render(scene,cam);
   lastDraw=gl.fenceSync?gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0):null;
   if(lastDraw)gl.flush();
 }
 const clamp=(v,a,b)=>M.max(a,M.min(b,v));
 let running=false,returnToDetail=0,shadowPose='',lastFrame='';
 function syncRatio(){const r=screenRatio();if(renderer.getPixelRatio()!==r)renderer.setPixelRatio(r)}
 function navigate(){
   // The camera moves independently of the scene and its shadow caster.
   lastFrame='';
   clearTimeout(returnToDetail);
   returnToDetail=setTimeout(()=>{
     returnToDetail=0;
     if(!running){syncRatio();renderer.shadowMap.autoUpdate=false;render()}
   },410);
   renderer.shadowMap.autoUpdate=false;syncRatio();render();
 }
 function screenRatio(){
   const native=M.min(2,window.devicePixelRatio);
   if(returnToDetail)return low?M.min(native,540/width):native;
   if(running)return low?M.min(native,595/width):native;
   return M.min(2,M.max(native,1690/width),2150/width,2000/height);
 }
 function size(){
   const box=host.getBoundingClientRect();if(M.round(box.width)===width&&M.round(box.height)===height)return;width=M.max(1,M.round(box.width));height=M.max(1,M.round(box.height));
   lastFrame='';renderer.setPixelRatio(screenRatio());renderer.setSize(width,height,false);if(geo)render();
 }
 let lastLight=-1,lastAzimuth=0;
 function change(g,state){
   // The shadow camera lives in world space. A camera-only move or a new enamel
   // color cannot change its depth buffer. A different pose or key direction can.
   const pose=[g.arm,g.eye,g.tick,state.separate,state.light,state.azimuth].join('/');
   const signature=[pose,state.finish,state.power,state.selected,state.active,view.yaw,view.pitch,view.scale,view.x,view.y,view.z,width,height].join('/');
   if(geo&&signature===lastFrame&&!returnToDetail)return;
   const refresh=pose!==shadowPose&&(!state.active||!low||!geo||
     state.light!==lastLight||state.azimuth!==lastAzimuth||M.floor(geo.tick/36)!==M.floor(g.tick/36));
   renderer.shadowMap.autoUpdate=refresh;
   if(refresh)shadowPose=pose;
   lastLight=state.light;lastAzimuth=state.azimuth;lastFrame=signature;
   if(!state.active&&returnToDetail){clearTimeout(returnToDetail);returnToDetail=0}
   running=state.active;syncRatio();
   const finish=BenchData.stock[state.finish],light=BenchData.lamps[state.light];
   paint.color.set(finish[2]);trim.color.set(finish[3]);
   key.color.set(light[2]);key.intensity=2.43*light[3]*state.power/100;
   rim.intensity=light[3]*2.45;fill.intensity=.23+light[3]*.54;
   const angle=(state.azimuth||0)*pi/180;
   const [sx,sy,sz]=[[-385,870,510],[590,715,470],[-580,585,340]][state.light];
   key.position.set(sx*M.cos(angle)+sz*M.sin(angle),sy,sz*M.cos(angle)-sx*M.sin(angle));
   rim.color.set(['#d4e4ff','#fff7df','#ffb077'][state.light]);
   host.dataset.light=light[0];lamp.emissiveIntensity=state.active?2.2:.42;
   if(!geo||g.tick!==geo.tick||g.arm!==geo.arm||g.eye!==geo.eye||spread!==state.separate/100){
      spread=state.separate/100;wind(g,spread);
   }
   geo=g;active=state.selected;render();
 }
 function preset(k){
   const presets={hero:[.49,.225,1,4,224,-10],front:[0,0,1.04,-7,223,25],gate:[.52,.27,3.15,71,158,38],glass:[1.055,.295,3.35,177,154,37],hub:[-.28,.18,2.37,-124,366,40],
    side:[1.27,.21,.98,25,218,0],back:[2.98,.24,1,0,217,0],layers:[.86,.36,.87,0,218,48]};
   const [yaw,pitch,scale,x,y,z]=presets[k];view={yaw,pitch,scale,x,y,z};
 }
 function pick(x,y){
   const box=canvas.getBoundingClientRect(),mouse=new T.Vector2(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height);
   const ray=new T.Raycaster();ray.setFromCamera(mouse,cam);
   const hits=ray.intersectObjects(dummies,false);
   if(!hits.length)return '';
   const piece=hits[0],opaque=ray.intersectObjects([body,glass,carrier],true)[0];
   return opaque&&opaque.distance<piece.distance?'':piece.object.name;
 }
 function move(dx,dy,mode){
   if(mode){const factor=cam.top*2/height;view.x=clamp(view.x-dx*factor*M.cos(view.yaw),-275,275);
     view.y=clamp(view.y+dy*factor,-20,550);view.z=clamp(view.z+dx*factor*M.sin(view.yaw),-225,225);}
   else{view.yaw+=dx*.009;view.pitch=clamp(view.pitch+dy*.008,-.11,1.21)}
   navigate();
 }
 function zoom(f){view.scale=clamp(view.scale*f,.63,3.4);navigate()}
 function pos(id){
   const w=wheels.get(id),v=w.root.position.clone();v.z+=w.proxy.position.z;v.project(cam);
   return [width*(1+v.x)/2,height*(1-v.y)/2];
 }
 size();new ResizeObserver(size).observe(host);
 function assembly(){
   return {carrier:carrier.position.z,glass:glass.position.toArray(),film:rail.geometry.attributes.position.array[2]-.0,
     first:[...wheels].map(([id,w])=>[id,...w.root.position.toArray(),w.turn.rotation.z,w.cap.rotation.z,w.cap.position.z,w.roll.scale.x])}
 }
 return {change,render,move,zoom,pick,pos,preset,ready,assembly,view:()=>({...view}),info:()=>({...renderer.info.render,
   sceneTriangles:scene.getObjectsByProperty('isMesh',true).filter(o=>!dummies.includes(o)).reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count/3,0),
   storedPositions:scene.getObjectsByProperty('isMesh',true).reduce((n,o)=>n+o.geometry.attributes.position.count,0),
   count:scene.getObjectsByProperty('isMesh',true).length,textures:renderer.info.memory.textures,buffers:renderer.info.memory.geometries,
   software:low,webgl2:renderer.capabilities.isWebGL2}),picture:()=>{
     const old=renderer.getPixelRatio(),ratio=M.min(4096/width,3200/height,M.max(old,2304/width));
     try{renderer.setPixelRatio(ratio);render();return canvas.toDataURL('image/png')}
     finally{renderer.setPixelRatio(old);render()}
   }};
}
window.createLab=lab;
})();
