/* The film plane is parallel to XY. Each roller carries a separately movable rim. */
(function(){
'use strict';
const T=THREE, M=Math, pi=M.PI,tau=pi*2;
function lab(host){
 const canvas=host.querySelector('canvas'),scene=new T.Scene(), cam=new T.OrthographicCamera(-310,310,310,-310,10,5000);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const gl=renderer.getContext();
 let lastDraw=null;
 function ready(){
   if(!lastDraw)return true;
   return gl.clientWaitSync(lastDraw,0,0)!==gl.TIMEOUT_EXPIRED;
 }
 const body=new T.Group(), moving=new T.Group(),glass=new T.Group();
 scene.add(body,moving,glass);
 const color=(hex,metalness=.32,roughness=.47,opts={})=>new T.MeshStandardMaterial({color:hex,metalness,roughness,...opts});
 const black=color('#202d34',.54,.32),dark=color('#0f1a1f',.41,.38),red=color('#e74c25',.28,.36),
 paint=color('#196b66',.39,.26),trim=color('#79c1a8',.49,.34),ivory=color('#fff0cd',.16,.42),
 nickel=color('#c3c8bc',.84,.23),steel=color('#546068',.76,.22),gold=color('#e1a757',.76,.28),
 brass=color('#99612d',.74,.34),film=color('#3c251e',.26,.43),plinth=color('#4b3026',.16,.52),
 optic=color('#175377',.69,.11,{emissive:'#051929'}),lamp=color('#fff0ae',.2,.25,{emissive:'#ffab40',emissiveIntensity:.5});
 const scratch=document.createElement('canvas');scratch.width=512;scratch.height=256;
 const ec=scratch.getContext('2d'),sky=ec.createLinearGradient(0,0,0,256);
 [[0,'#85887f'],[.34,'#343c47'],[.5,'#8a938f'],[.59,'#262b31'],[1,'#6f6255']].forEach(([t,c])=>sky.addColorStop(t,c));
 ec.fillStyle=sky;ec.fillRect(0,0,512,256);
 for(const [x,y,w,h,c] of [[18,49,92,61,'#fff9e0'],[143,45,40,80,'#ecf6ff'],[310,30,151,58,'#cedffb'],[479,95,8,71,'#ffaf6e']]){
   ec.fillStyle=c;ec.fillRect(x,y,w,h);
 }
 const env=new T.CanvasTexture(scratch);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
 scene.environment=env;
 function mesh(group,geo,mat,x=0,y=0,z=0){
   const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;group.add(o);return o;
 }
 function box(g,m,x,y,z,w,h,d){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z)}
 function rounded(g,m,x,y,z,w,h,d,r=5,b=1.3){
   const a=w/2,bh=h/2,s=new T.Shape();
   r=M.min(a,bh,r); s.moveTo(-a+r,-bh);s.lineTo(a-r,-bh);s.quadraticCurveTo(a,-bh,a,-bh+r);
   s.lineTo(a,bh-r);s.quadraticCurveTo(a,bh,a-r,bh);s.lineTo(-a+r,bh);s.quadraticCurveTo(-a,bh,-a,bh-r);
   s.lineTo(-a,-bh+r);s.quadraticCurveTo(-a,-bh,-a+r,-bh);
   return mesh(g,new T.ExtrudeGeometry(s,{depth:d,curveSegments:5,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:3}),m,x,y,z-d/2);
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
   const c=a.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,a.width,128);c.fillStyle=fg;
   c.font='bold '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,a.width/2,70,a.width-15);
   const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z);
 }
 function bolt(g,x,y,z,r=3.1){
   cyl(g,nickel,x,y,z,r,2.5,'z',18);
   const slot=box(g,black,x,y,z+1.32,r*1.4,.7,.35);slot.rotation.z=M.sin(x+y);
 }
 // Merge only immutable draw calls in one local frame. Movable wheel transforms stay separate.
 function batch(g){
   const bags=new Map();
   for(const o of [...g.children]){
     if(!o.isMesh||o.material.map||o.material.transparent)continue;
     o.updateMatrix();
     let list=bags.get(o.material)||[];list.push(o);bags.set(o.material,list);
   }
   bags.forEach((list,m)=>{
     if(list.length<2)return;
     const verts=[],norms=[];
     for(const o of list){
       const buf=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
       buf.applyMatrix4(o.matrix);
       for(const n of buf.attributes.position.array)verts.push(n);
       for(const n of buf.attributes.normal.array)norms.push(n);
       buf.dispose();o.geometry.dispose();g.remove(o);
     }
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
     mesh(g,geo,m);
   });
 }
 // Wood and rubber feet, pedestal, enamel transport case and steel viewing plate.
 for(const x of [-182,128])for(const z of [-113,48])cyl(body,black,x,-9,z,16,12,'y',24,19);
 rounded(body,plinth,-27,2,-34,404,26,190,10,2);
 rounded(body,gold,-27,8,-34,405,2,191,1,0);
 rounded(body,black,-27,19,-36,392,8,179,4);
 rounded(body,paint,-53,140,-72,324,225,137,28,4.2);
 rounded(body,trim,-55,142,-2,323,215,8,27,1.5);
 rounded(body,paint,-55,142,3,315,208,5,24,1.5);
 rounded(body,black,-49,145,8,215,157,4,25,1.5);
 rounded(body,steel,-49,145,11,204,149,3,20,.9);
 rounded(body,black,-49,145,14,199,144,2,19,.5);
 // Rear heat sink.
 rounded(body,black,-232,148,-78,42,156,94,9,1.2);
 for(let k=0;k<10;k++)rounded(body,steel,-242,78+15.3*k,-77,29,5,105,1,1);
 for(const x of [-191,77])for(const y of [58,226])bolt(body,x,y,9,4);
 for(const x of [-135,36])for(const y of [88,201])bolt(body,x,y,17);
 // Indicator, identification and transport wheel.
 rounded(body,brass,-54,163,17,119,40,2,5,.9);
 rounded(body,ivory,-54,163,19,114,36,1,4,.35);
 tag(body,'HALO  /  16',-54,168,20,100,20,'#ffedc4','#1a3b39',94);
 tag(body,'LIGHT  IN  MOTION',-54,154,20,89,7,'#ffedc4','#824022',81);
 for(let n=0;n<5;n++)rounded(body,steel,-95,101+6*n,16,47,2,2,.9,.2);
 for(const [x,m] of [[-44,red],[-10,trim],[24,gold]]){
   cyl(body,steel,x,113,21,12,9);cyl(body,m,x,113,27,9.8,5);box(body,ivory,x,118,30,1.6,6,1);
 }
 for(let k=0;k<6;k++)rounded(body,dark,-177,118+k*14,7,16,5,1.5,2,.6);
 // Reel arms with offset sockets and leather carrying handle.
 for(const [x,y] of [[-125,366],[104,366]]){
   const arm=rounded(body,black,x+(x>0?-22:12),290,-53,34,189,34,13,2);
   arm.rotation.z=x>0?-.28:.165;
   cyl(body,paint,x,y,-42,32,79);ring(body,gold,x,y,-1,25,2);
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
 rounded(body,nickel,74,154,19,26,46,14,4,1);
 box(body,dark,74,154,26,16,27,2);
 for(let i=-2;i<=2;i++)for(const x of [66,82])box(body,gold,x,154+i*7.6,30,3,3,6);
 for(const x of [57,91]){box(body,steel,x,154,37,6,42,32);bolt(body,x,167,54);bolt(body,x,141,54)}
 for(const y of [140,168])box(body,brass,74,y,55,39,3,3);
 for(const x of [57,91])box(body,black,x,154,55,3,22,2);
 for(const [x,r,d,m] of [[101,25,16,black],[131,31,43,paint],[146,34,11,gold],[177,30,50,black],[202,34,11,brass],[218,38,24,black],[232,39,5,gold],[236,35,5,black]]){
   cyl(glass,m,x,154,37,r,d,'x',64);
 }
 for(let j=0;j<7;j++)ring(glass,nickel,156+j*6,154,37,30.6,.88,'x');
 ring(glass,steel,238,154,37,30,2,'x');
 cyl(glass,optic,239,154,37,27.9,1.8,'x',72);
 ring(glass,gold,240,154,37,21,.65,'x');cyl(glass,lamp,240,154,37,9,1.5,'x');
 box(body,black,129,111,13,18,43,66);bolt(body,129,115,49,5);
 batch(glass);batch(body);
 // Machine rests on a recessed studio platform.
 const floor=mesh(scene,new T.PlaneGeometry(4400,4400),new T.ShadowMaterial({opacity:.22}),0,-16,0);
 floor.rotation.x=-pi/2;floor.castShadow=false;
 const shadow=document.createElement('canvas');shadow.width=shadow.height=128;
 const c=shadow.getContext('2d'),fade=c.createRadialGradient(64,64,8,64,64,64);
 fade.addColorStop(0,'rgba(32,30,16,.5)');fade.addColorStop(.62,'rgba(22,30,18,.32)');fade.addColorStop(1,'rgba(16,20,12,0)');
 c.fillStyle=fade;c.fillRect(0,0,128,128);
 const occlusion=mesh(scene,new T.PlaneGeometry(630,372),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}),-15,-15.7,-23);
 occlusion.rotation.x=-pi/2;occlusion.castShadow=occlusion.receiveShadow=false;
 const key=new T.DirectionalLight(0xffe9bc,2.55);
 key.castShadow=true;key.position.set(-470,770,570);key.target.position.set(0,150,0);
 Object.assign(key.shadow.camera,{left:-420,right:420,bottom:-420,top:420,near:100,far:1900});
 key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=1.3;key.shadow.bias=-.00045;
 const fill=new T.HemisphereLight(0xf8faff,0xb4a797,1.18),rim=new T.DirectionalLight(0xfff3da,2.1);
 rim.position.set(150,315,-360);scene.add(key,key.target,fill,rim);
 const wheels=new Map(),dummies=[];
 function makeWheel(id){
   const root=new T.Group(),turn=new T.Group(),cap=new T.Group(),rear=new T.Group();
   root.add(turn,cap,rear);moving.add(root);
   const isReel=id==='A'||id==='B',variable=id==='G'||id==='E';
   const r=BenchData.rollers.find(v=>v[0]===id)[3],tone=variable?red:nickel;
   const roll=cyl(rear,isReel?film:steel,0,0,0,1,16,'z',isReel?96:48);
   if(isReel){
      // The spokes do not cover the winding pack. Rim and plate are separated.
      for(const z of [-10,10]){
        const frame=z<0?turn:cap;
        ring(frame,nickel,0,0,z,103.5,3.9);ring(frame,steel,0,0,z,97,1);
        ring(frame,nickel,0,0,z,41,2.7);cyl(frame,black,0,0,z,40,3.4);
        for(let i=0;i<6;i++){
          const a=i*pi/3,cs=M.cos(a),sn=M.sin(a);
          const fin=rounded(frame,nickel,cs*68,sn*68,z,70,16,3,6,1);
          fin.rotation.z=a+.13;
          const crease=rounded(frame,steel,cs*70,sn*70,z+2.1,42,3,.6,1,.3);crease.rotation.z=a+.13;
          bolt(frame,cs*35,sn*35,z+2,2.8);
        }
      }
      const marker=new T.Group();rear.add(marker);roll.userData.marker=marker;
      for(let i=0;i<10;i++)ring(marker,i%3===0?brass:dark,0,0,8.05,.40+i*.058,.003);
      batch(marker);
      cyl(cap,id==='A'?paint:trim,0,0,14,27,6);ring(cap,gold,0,0,18,23,2.2);
      cyl(cap,steel,0,0,19,13,6,'z',10);cyl(cap,nickel,0,0,22,7,3,'z',8);
      box(cap,black,0,0,24,9,2,.8);
      const indicator=box(cap,red,86,2.3,13.4,12,7,2.7);
      indicator.rotation.z=.13;
   }else{
      cyl(turn,black,0,0,-11,r+3,3.8);
      cyl(cap,tone,0,0,10.8,r+2.9,4.8);ring(cap,variable?brass:steel,0,0,13,r-3,1.35);
      cyl(cap,black,0,0,14,r*.48,4,'z',10);bolt(cap,0,0,17,4);
      for(let i=0;i<6;i++){
        const a=i*pi/3;box(cap,variable?ivory:dark,M.cos(a)*(r-4.2),M.sin(a)*(r-4.2),14,2.4,2.4,.7);
      }
      box(cap,ivory,0,r-1,14.5,2,6,1);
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
   ink.fillStyle='#bb571d';ink.fillRect(x+5,25,55,78);
   ink.fillStyle='#ffcf65';ink.fillRect(x+13,33,25,52);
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
     roll.scale.x=roll.scale.z=w.r;
     if(roll.userData.marker){const m=roll.userData.marker;m.scale.x=m.scale.y=w.r;m.rotation.z=w.spin}
     turn.rotation.z=cap.rotation.z=w.spin;cap.position.z=spread*91;proxy.position.z=spread*91+12;
   });
   glass.position.x=spread*73; glass.position.z=spread*46;
   const path=FilmPath.trace(g),verts=[],uv=[],idx=[],pts=[],z=37+46*spread;
   for(let i=0;i<path.length;i++){
     const {x,y,m}=path[i],u=(m-g.film)/(BenchData.pitch*4);
     verts.push(x,y,z-8,x,y,z+8);uv.push(u,0,u,1);pts.push(new T.Vector3(x,y,z+7.85));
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
       const x=1.14*M.cos(k*tau/6),y=1.14*M.sin(k*tau/6);
       border.push(p.x-x*along.y,p.y+x*along.x,p.z+y);
       if(j){const a=j*6+k,b=j*6+(k+1)%6;tubeIdx.push(a-6,b-6,a,b-6,b,a)}
     }
   }
   const rimGeo=new T.BufferGeometry();rimGeo.setIndex(tubeIdx);
   rimGeo.setAttribute('position',new T.Float32BufferAttribute(border,3));rimGeo.computeVertexNormals();
   rail.geometry.dispose();rail.geometry=rimGeo;
 }
 const halo=mesh(scene,new T.TorusGeometry(1,.046,6,80),new T.MeshBasicMaterial({color:'#ffb948'}));halo.castShadow=false;
 let view={yaw:.39,pitch:.235,scale:1,x:0,y:222,z:0},width=1,height=1,geo=null,spread=0,active='';
 function aim(){
   const ratio=width/height,full=M.max(637,657/ratio)/view.scale;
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
 function size(){
   const box=host.getBoundingClientRect();width=M.max(1,M.round(box.width));height=M.max(1,M.round(box.height));
   renderer.setPixelRatio(M.min(1.65,window.devicePixelRatio));renderer.setSize(width,height,false);render();
 }
 function change(g,state){
   // Keep the transport responsive on software WebGL. Stopped frames always refresh shadows.
   renderer.shadowMap.autoUpdate=!state.active||!geo||Math.floor(g.tick/12)!==Math.floor(geo.tick/12);
   const finish=BenchData.stock[state.finish],light=BenchData.lamps[state.light];
   paint.color.set(finish[2]);trim.color.set(finish[3]);
   key.color.set(light[2]);key.intensity=2.5*light[3]*state.power/100;
   rim.intensity=light[3]*1.98;fill.intensity=.45+light[3]*.66;
   host.dataset.light=light[0];lamp.emissiveIntensity=state.active?2.2:.42;
   if(!geo||g.tick!==geo.tick||g.arm!==geo.arm||g.eye!==geo.eye||spread!==state.separate/100){
      spread=state.separate/100;wind(g,spread);
   }
   geo=g;active=state.selected;render();
 }
 function preset(k){
   const presets={hero:[.39,.235,1,0,222,0],front:[0,0,1.13,-7,223,25],gate:[.59,.20,2.2,72,159,45],
    side:[1.22,.28,1.06,25,218,0],back:[2.98,.24,1,0,217,0],layers:[.86,.36,.87,0,218,48]};
   const [yaw,pitch,scale,x,y,z]=presets[k];view={yaw,pitch,scale,x,y,z};render();
 }
 function pick(x,y){
   const box=canvas.getBoundingClientRect(),mouse=new T.Vector2(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height);
   const ray=new T.Raycaster();ray.setFromCamera(mouse,cam);
   const hits=ray.intersectObjects(dummies,false);
   if(!hits.length)return '';
   const piece=hits[0],opaque=ray.intersectObjects([body,glass],true)[0];
   return opaque&&opaque.distance<piece.distance?'':piece.object.name;
 }
 function move(dx,dy,mode){
   if(mode){const factor=cam.top*2/height;view.x=clamp(view.x-dx*factor*M.cos(view.yaw),-275,275);
     view.y=clamp(view.y+dy*factor,-20,550);view.z=clamp(view.z+dx*factor*M.sin(view.yaw),-225,225);}
   else{view.yaw+=dx*.009;view.pitch=clamp(view.pitch+dy*.008,-.11,1.21)}
   render();
 }
 function zoom(f){view.scale=clamp(view.scale*f,.63,3.4);render()}
 function pos(id){
   const w=wheels.get(id),v=w.root.position.clone();v.z+=w.proxy.position.z;v.project(cam);
   return [width*(1+v.x)/2,height*(1-v.y)/2];
 }
 size();new ResizeObserver(size).observe(host);
 return {change,render,move,zoom,pick,pos,preset,ready,view:()=>({...view}),info:()=>({...renderer.info.render,
   sceneTriangles:scene.getObjectsByProperty('isMesh',true).filter(o=>!dummies.includes(o)).reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count/3,0),
   count:scene.getObjectsByProperty('isMesh',true).length,textures:renderer.info.memory.textures,buffers:renderer.info.memory.geometries,
   webgl2:renderer.capabilities.isWebGL2}),picture:()=>{render();return canvas.toDataURL('image/png')}};
}
window.createLab=lab;
})();
