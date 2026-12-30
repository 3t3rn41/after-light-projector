(function(){
'use strict';
const el=id=>document.getElementById(id),set=(id,text)=>el(id).textContent=text;
const each=(key,cb)=>document.querySelectorAll('[data-'+key+']').forEach(cb);
const D=BenchData,cv=el('host').querySelector('canvas');
const init=()=>({arm:0,eye:0,finish:0,light:0,power:100,azimuth:0,separate:0,tick:0,selected:'',active:false,tab:'thread',cam:'hero'});
let s=init(),geo,lab,current=0,t0=0,first=0,notice='';
const num=n=>(n<0?'−':'')+Math.abs(n).toFixed(3);
const signed=n=>n===0?'0 mm':(n>0?'+':'−')+Math.abs(n)+' mm';
const diag={
 A:'已放出的长度按每步 7.6 mm 累加。供片盘半径由卷带截面积反推。',
 B:'片路本身也会改变长度。收片盘需扣掉在途片长的增量，再换算半径。',
 C:'把供片盘送来的胶片引向机身左侧。随盘径变化，入轮切点会轻微漂移。',
 D:'从这只轮的离开点量到 F 轮的入点，经过张紧轮 E，得到下段片长。',
 E:'向下拉长下段，向上缩短下段。拨到居中使下段长度回到通行区间。',
 F:'下齿轮与反向导轮 G 用内公切线连接。二者间的胶片中线穿过片门。',
 G:'唯一反向绕行的导轮。观察橙色胶片穿过高度 154 时距片门中心的偏差。',
 H:'将胶片交给收片盘。出口切点随收片半径变化。'
};
const theater=el('theater');
function frame(n){
 const screen=el('preview');
 paperFlight(screen,n/D.end);
 if(theater.open){
   el('bigFilm').getContext('2d').drawImage(screen,0,0);
   set('filmTick',String(n).padStart(3,'0')+' / '+D.end);
   el('filmRail').value=n;
   set('filmRun',s.active?'暂停':n===D.end?'重播':'放映');
 }
}
function choose(k){s.tab=k;for(const t of ['thread','light','cut'])el(t).hidden=t!==k;pressed('tab',k)}
function pressed(k,val){each(k,b=>{const on=b.dataset[k]===String(val);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})}
function status(){
 if(s.separate)return ['分解中','先合拢零件，再继续走片。'];
 if(!geo.centred&&!geo.taut)return ['双项偏移','先调 G 轮使胶片过门，再用 E 轮调整下段。'];
 if(!geo.centred)return ['偏离片门','将 G 轮向'+(geo.error>0?'左':'右')+'拨回，过门偏差需在 ±1 mm 内。'];
 if(!geo.taut)return ['片长超界','将 E 轮向'+(geo.walk>273?'上':'下')+'拨回，检查下段片长。'];
 if(s.active)return ['放映中','按 24 步 / 秒走片，可随时暂停查验。'];
 if(s.tick===480)return ['已到卷尾','走片 3,648 mm。可回卷或直接重播。'];
 return ['对位完成','双项通过，镜筒就位。'+(s.tick?'可从当前步继续。':'可以开始放映。')];
}
function show(){
 geo=FilmPath.setup(s.arm,s.eye,s.tick);
 if(theater.open){frame(s.tick);return}
 if(lab)lab.change(geo,s);
 const [state,hint]=status(),ok=geo.pass&&!s.separate;
 el('expand').disabled=!ok;set('expandNote',ok?'放大原画 ↗':s.separate?'请先合拢':'请先对位');
 set('state',state);el('state').classList.toggle('off',!ok);set('explain',notice||hint);
 set('run',s.active?'Ⅱ　暂停':s.tick===D.end?'▶　重播':'▶　放映');
 set('tick',String(s.tick).padStart(3,'0'));
 const pair=n=>String(n).padStart(2,'0');
 set('clock','00:'+pair(Math.floor(s.tick/24))+':'+pair(s.tick%24));
 el('scrub').value=s.tick;el('eye').value=s.eye;el('power').value=s.power;el('separate').value=s.separate;
 set('eyeV',signed(s.eye));set('armV',signed(s.arm));set('powerV',s.power+'%');set('angleV',s.azimuth+'°');el('azimuth').value=s.azimuth;set('sepV',s.separate+'%');
 set('loop',num(geo.walk));set('err',num(geo.error));
 el('err').classList.toggle('bad',!geo.centred);el('loop').classList.toggle('bad',!geo.taut);
 for(const k of ['finish','light','arm','cam'])pressed(k,s[k]);
 pressed('roll',s.selected);
 const w=geo.wheels.find(v=>v.id===s.selected);
 set('part',w?w.id+' · '+w.title+'　R '+num(w.r)+' mm':'左盘供片，右盘收片');
 set('desc',w?diag[w.id]:'按 A 到 B 依次点选八个轮位，或在模型上点轮子。橙色是胶片路径，红色轮可调。');
 set('tag',w?w.id+' · '+w.title+'　R '+num(w.r)+' mm':'拖转视角　·　点选卷盘与导轮');
 set('released',num(geo.film));set('path',num(geo.total));set('take',num(geo.take));set('radius',num(geo.ra)+' / '+num(geo.rb));
 set('balance','放出 − 收进 − 在途增量 = '+(Math.abs(geo.balance)<1e-7?'0.000':num(geo.balance))+' mm');
 el('rows').innerHTML=geo.parts.map(k=>'<tr><td>'+k.id+'</td><td>'+(k.kind==='arc'?'圆弧':'直线')+'</td><td>'+(k.kind==='arc'?num(k.angle*180/Math.PI):'—')+'</td><td>'+num(k.len)+'</td></tr>').join('');
 frame(s.tick);magnify();
}
function magnify(){if(lab)set('zoom',Math.round(lab.view().scale*100)+'%')}
function stop(){
 cancelAnimationFrame(current);current=0;s.active=false;notice='';
}
function go(){
 if(!s.active)return;
 const target=Math.min(D.end,first+Math.floor((performance.now()-t0)*D.fps/1000));
 if(target>s.tick&&(target===D.end||theater.open||!lab||lab.ready())){s.tick=target;if(target===D.end)stop();show()}
 if(s.active)current=requestAnimationFrame(go);
}
function allowed(){
 if(!geo.pass||s.separate){
   notice='走片锁定。'+status()[1];show();return false;
 }
 return true;
}
function step(t){
 stop();if(!allowed()){el('scrub').value=s.tick;return}
 s.tick=Math.max(0,Math.min(D.end,t));show();
}
function apply(mod){
 stop();Object.assign(s,mod);show();
}
function face(k){
 if(!lab)return;
 s.cam=k;
 if(k==='layers'){stop();s.separate=100;choose('cut')}
 lab.preset(k);show();
}
function select(id){s.selected=id;show()}
function alter(effect){
 effect();s.cam='';pressed('cam','');magnify();
}
function start(){
 try{lab=createLab(el('host'))}catch(error){console.error('WebGL',error.message);el('blocked').hidden=false;el('photo').disabled=true}
 el('paints').innerHTML=D.stock.map(([k,title,c],i)=>'<button data-finish="'+i+'"><i style="--dot:'+c+'"></i>'+title+'</button>').join('');
 el('lamps').innerHTML=D.lamps.map(([k,title],i)=>'<button data-light="'+i+'">'+title+'</button>').join('');
 el('belt').innerHTML=D.rollers.map(r=>'<button data-roll="'+r[0]+'"><b>'+r[0]+'</b>'+r[5]+'</button>').join('');
 const bind=(id,fn)=>el(id).addEventListener('click',fn);
 each('tab',b=>b.onclick=()=>choose(b.dataset.tab));
 each('roll',b=>b.onclick=()=>select(b.dataset.roll));
 each('cam',b=>b.onclick=()=>face(b.dataset.cam));
 each('arm',b=>b.onclick=()=>apply({arm:+b.dataset.arm,selected:'E'}));
 for(const k of ['finish','light'])each(k,b=>b.onclick=()=>{s[k]=+b.dataset[k];show()});
 el('eye').oninput=e=>apply({eye:+e.target.value,selected:'G'});
 el('power').oninput=e=>{s.power=+e.target.value;show()};
 el('azimuth').oninput=e=>{s.azimuth=+e.target.value;show()};
 el('separate').oninput=e=>apply({separate:+e.target.value});
 el('scrub').oninput=e=>step(+e.target.value);
 const playButton=el('run');
 playButton.style.touchAction='manipulation';
 let justTapped=false;
 playButton.addEventListener('pointerup',event=>{
    if(event.pointerType==='touch'&&event.isPrimary){
       const r=playButton.getBoundingClientRect();
       if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)return;
       justTapped=true;
       togglePlay();
    }
 });
 playButton.addEventListener('click',e=>{
   if(justTapped&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)){
     justTapped=false;return;
   }
   justTapped=false;
   togglePlay();
 });
 function togglePlay(){
   if(s.active){stop();show();return}
   if(!allowed())return;
   notice='';if(s.tick===D.end)s.tick=0;
   s.active=true;first=s.tick;show();t0=performance.now();current=requestAnimationFrame(go);
 }
 bind('next',()=>step(s.tick+1));bind('prev',()=>step(s.tick-1));
 bind('rewind',()=>apply({tick:0}));
 bind('fault',()=>{stop();Object.assign(s,{eye:18,arm:-14,tick:0,selected:'G',separate:0});face('front')});
 bind('align',()=>apply({eye:0,arm:0,selected:'',separate:0}));
 bind('layers',()=>face('layers'));bind('join',()=>{stop();s.separate=0;face('hero')});
 bind('reset',()=>{stop();s=init();choose('thread');if(lab)lab.preset('hero');document.querySelector('details').open=false;show()});
 bind('help',()=>{stop();show();el('guide').showModal()});
 bind('close',()=>el('guide').close());
 bind('expand',()=>{
   if(!allowed())return;
   stop();theater.showModal();show();
 });
 bind('filmPrev',()=>step(s.tick-1));bind('filmNext',()=>step(s.tick+1));
 bind('filmRun',togglePlay);
 el('filmRail').oninput=e=>step(+e.target.value);
 function exitFilm(){stop();theater.close();show()}
 bind('exitFilm',exitFilm);
 theater.addEventListener('cancel',e=>{e.preventDefault();exitFilm()});
 bind('clear',()=>select(''));
 bind('in',()=>lab&&alter(()=>lab.zoom(1.2)));bind('out',()=>lab&&alter(()=>lab.zoom(1/1.2)));
 let ptr=null;
 cv.onpointerdown=e=>{
   if(!lab||e.button!==0||ptr)return;
   ptr={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.shiftKey,total:0};cv.setPointerCapture(e.pointerId);
 };
 cv.onpointermove=e=>{
   if(!ptr||ptr.id!==e.pointerId)return;
   const dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;ptr.x=e.clientX;ptr.y=e.clientY;
   ptr.total+=Math.hypot(dx,dy);
   if(ptr.total>=4)alter(()=>lab.move(dx,dy,ptr.pan));
 };
 cv.onpointerup=e=>{
   if(!ptr||ptr.id!==e.pointerId)return;
   if(ptr.total<4)select(lab.pick(e.clientX,e.clientY));
   ptr=null;
 };
 cv.onlostpointercapture=cv.onpointercancel=()=>ptr=null;
 cv.addEventListener('wheel',e=>{if(!lab)return;e.preventDefault();alter(()=>lab.zoom(e.deltaY<0?1.1:1/1.1))},{passive:false});
 cv.onkeydown=e=>{
   if(!lab)return;
   const keys={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,16],ArrowDown:[0,-16]};
   if(keys[e.key]){e.preventDefault();alter(()=>lab.move(...keys[e.key],e.shiftKey))}
   else if(['+','=','-'].includes(e.key)){e.preventDefault();alter(()=>lab.zoom(e.key==='-'?1/1.1:1.1))}
 };
 function save(href,name){const a=document.createElement('a');a.href=href;a.download=name;document.body.appendChild(a);a.click();a.remove()}
 bind('photo',()=>{if(lab){stop();show();save(lab.picture(),'halo-'+s.tick+'.png')}});
 bind('csv',()=>{
   stop();show();const v=lab?lab.view():null;
   const rows=[['part','kind','angle_deg','length_mm','step','G_mm','E_mm','x_error_mm','loop_mm','path_mm','out_mm','in_mm','supply_r_mm','takeup_r_mm','aligned','spread_pct','enamel','light','main_pct','yaw_rad','pitch_rad','zoom','target_x','target_y','target_z']];
   for(const seg of geo.parts)rows.push([seg.id,seg.kind,seg.kind==='arc'?seg.angle*180/Math.PI:'',seg.len,s.tick,s.eye,s.arm,
     geo.error,geo.walk,geo.total,geo.film,geo.take,geo.ra,geo.rb,geo.pass?1:0,s.separate,D.stock[s.finish][0],D.lamps[s.light][0]+(s.azimuth?"@"+s.azimuth:""),s.power,
     ...v?[v.yaw,v.pitch,v.scale,v.x,v.y,v.z]:['','','','','','']]);
   const raw=rows.map(row=>row.map(k=>typeof k==='number'&&!Number.isInteger(k)?k.toFixed(7):k).join(',')).join('\r\n')+'\r\n';
   const url=URL.createObjectURL(new Blob([raw],{type:'text/csv;charset=utf-8'}));save(url,'halo-'+s.tick+'.csv');setTimeout(()=>URL.revokeObjectURL(url),3000);
 });
 function holdPosition(){
   if(s.active){stop();show()}
 }
 // Window focus can move to a second display while the image is still visible.
 window.addEventListener('blur',holdPosition);
 window.addEventListener('pagehide',holdPosition);
 document.addEventListener('freeze',holdPosition);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)holdPosition()});
 choose('thread');show();
 window.Halo={inspect:()=>({state:{...s},view:lab?.view(),info:lab?.info(),length:geo.total,balance:geo.balance,pass:geo.pass}),point:id=>lab.pos(id),assembly:()=>lab.assembly()};
}
start();
})();
