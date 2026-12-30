/* Optional Playwright exercise. Run from the project folder after installing Playwright
   and its Chromium. PW_BROWSER may name a compatible executable on this machine.
   All page loads are offline. Downloads are checked in the temporary browser profile. */
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'..')
async function inspect(file,widths,height,exercise,options={}){
  const browser=await chromium.launch({headless:true,executablePath:process.env.PW_BROWSER||undefined,args:['--disable-background-networking']})
  try{
    console.log('Chromium',browser.version())
    for(const width of widths){
      const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true,offline:true,hasTouch:true,...options})
      const p=await ctx.newPage(),errors=[]
      p.setDefaultTimeout(45000)
      p.on('pageerror',err=>errors.push(err.message))
      p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
      const click=sel=>p.locator(sel).click(),text=sel=>p.locator(sel).innerText(),fill=(sel,value)=>p.locator(sel).fill(value)
      async function fits(){
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(el=>el.scrollWidth<=el.clientWidth+1)),'layout '+width)
      }
      await p.goto(pathToFileURL(path.join(root,file)).href)
      await exercise({p,width,click,text,fill,fits})
      await fits()
      assert.deepEqual(errors,[])
      await ctx.close()
      console.log('offline window',width,height,'PASS')
    }
    console.log('BROWSER PASS',file)
  }finally{await browser.close()}
}

const math=require('../app/path.js')
const widths=process.argv.includes('--all')?[1440,390,1120,880,720,320]:[1440,390]
const info=JSON.stringify
inspect('app/index.html',widths,1024,async({p,width,click,text,fits})=>{
 const touch=width<500,principal=width===1440||width===390;
 let observations=0
 const tap=q=>touch?p.locator(q).tap():click(q);
 const key=(q,k)=>p.locator(q).press(k);
 const probe=()=>p.evaluate(()=>Halo.inspect());
 const close=(a,b,d=.000501)=>assert(Math.abs(a-b)<=d,a+' vs '+b);
 const readNum=async id=>Number((await text('#'+id)).replace('−','-'));
 async function read(what){
   const g=await probe(),s=g.state,f=math.setup(s.arm,s.eye,s.tick);
   assert.equal(s.active,false);assert.equal(f.pass,g.pass);
   assert(g.info.sceneTriangles>85000&&g.info.count>85&&g.info.triangles>0,info(g.info));
   if(what==='open'||what==='reset')assert(g.info.triangles>85000,info(g.info));
   assert(Math.abs(g.balance)<1e-7);close(g.length,f.total,1e-8);
   const [a,b,c,l,t]=await Promise.all(['err','loop','path','released','take'].map(readNum));
   for(const [got,exp] of [[a,f.error],[b,f.walk],[c,f.total],[l,f.film],[t,f.take]])close(got,exp);
   assert.equal(Number(await text('#tick')),s.tick);
   assert.equal(await p.locator('#rows > tr').count(),13);
   const clipped=await p.evaluate(()=>Array.from(document.querySelectorAll('body,main,.viewer,.console,.route,.camera,.belt,.metrics,.metrics div,.readings,.sample,button,.pane,.stat,.runrow,.mast,.details,dialog[open]')).filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.id,e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(clipped,[]);await fits();
   observations++;
   return g;
 }
 async function save(id,type,name){
   const evt=p.waitForEvent('download');await tap('#'+id);const d=await evt;
   const s=await probe();assert.equal(d.suggestedFilename(),'halo-'+s.state.tick+'.'+type);
   const bytes=fs.readFileSync(await d.path());
   if(type==='csv'){
     const lines=bytes.toString('utf8').trimEnd().split(/\r?\n/).map(z=>z.split(','));
     assert.equal(lines.length,14);assert(lines.every(z=>z.length===25));
     const g=math.setup(s.state.arm,s.state.eye,s.state.tick);
     lines.slice(1).forEach((z,i)=>{assert.equal(z[0],g.parts[i].id);close(+z[3],g.parts[i].len,1e-7);close(+z[9],g.total,1e-7);close(+z[21],s.view.scale,1e-7)});
   }else{
     assert.equal(bytes.subarray(1,4).toString(),'PNG');assert(bytes.readUInt32BE(16)>275);assert(bytes.length>12000);
   }
 }
 const base=await read('open');assert.equal(base.state.tick,0);assert.equal(base.state.cam,'hero');

 await tap('#help');assert(await p.locator('#guide').isVisible());await fits();await tap('#close');
 await tap('#fault');assert.equal((await read('jam')).pass,false);
 assert(await p.locator('#expand').isDisabled());
 await tap('#run');assert((await text('#explain')).includes('锁定'));
 await tap('#next');assert.equal((await probe()).state.tick,0);

 await key('#eye','ArrowLeft');await key('#eye','ArrowLeft');
 const arm=await read('gate-fixed');assert.equal(arm.state.eye,0);assert.equal(arm.pass,false);
 await tap('[data-arm="0"]');assert.equal((await read('threaded')).pass,true);
 if(principal){
   for(const id of ['A','C','D','E','F','G','H','B']){
     const [x,y]=await p.evaluate(id=>Halo.point(id),id);
     const q=p.locator('#host canvas');
     touch?await q.tap({position:{x,y}}):await q.click({position:{x,y}});
     const snap=await probe();
     assert.equal(snap.state.selected,id,info({id,x,y,actual:snap.state.selected}));
   }
   await read('picked-all');
   await tap('[data-roll="G"]');assert.equal((await probe()).state.selected,'G');
   await tap('#clear');assert.equal((await probe()).state.selected,'');
 }
 await tap('#next');await tap('#next');await tap('#prev');assert.equal((await probe()).state.tick,1);
 await key('#scrub','End');assert.equal((await read('end')).state.tick,480);
 await tap('#run');await p.waitForFunction(()=>Halo.inspect().state.tick>=2&&Halo.inspect().state.tick<300);
 await tap('#run');
 const paused=await read('paused');assert(paused.state.tick>0&&paused.state.tick<480);
 console.log(width,'pause step',paused.state.tick);
 if(principal){
   await key('#scrub','End');await key('#scrub','ArrowLeft');
   await tap('#run');await p.waitForFunction(()=>!Halo.inspect().state.active);assert.equal((await probe()).state.tick,480);
   await tap('#rewind');assert.equal((await probe()).state.tick,0);
 }
 await p.locator('#scrub').evaluate(e=>{e.value=240;e.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.equal((await read('midpoint')).state.tick,240);
 await tap('#expand');await fits();assert(await p.locator('#theater').isVisible());
 await tap('#filmNext');assert.equal((await probe()).state.tick,241);
 await tap('#filmPrev');assert.equal((await probe()).state.tick,240);
 assert(await p.evaluate(()=>document.getElementById('bigFilm').toDataURL()===document.getElementById('preview').toDataURL()));
 await tap('#exitFilm');
 const onSpindle=await p.evaluate(()=>Halo.assembly().first[0][4]);close(onSpindle,math.setup(0,0,240).wheels[0].spin,1e-8);
 await tap('[data-tab="light"]');await tap('[data-finish="1"]');await tap('[data-light="2"]');
 await key('#power','ArrowRight');await tap('[data-cam="gate"]');
 const dark=await read('wine');assert.equal(dark.state.finish,1);assert.equal(dark.state.power,105);

 await tap('[data-cam="layers"]');const l=await read('layers');assert.equal(l.state.separate,100);
 await tap('#run');assert.equal((await probe()).state.active,false);await tap('#next');assert.equal((await probe()).state.tick,240);

 await key('#separate','ArrowLeft');assert.equal((await probe()).state.separate,95);
 await tap('#join');assert.equal((await probe()).state.separate,0);
 await tap('[data-tab="light"]');await tap('[data-finish="2"]');await tap('[data-light="1"]');
 await key('#power','Home');await tap('[data-cam="side"]');await read('blue');
 await tap('[data-cam="hero"]');await tap('#in');await tap('#out');
 const canvas=p.locator('#host canvas');await key('#host canvas','ArrowLeft');await key('#host canvas','+');
 if(!touch&&width===1440){
   await canvas.scrollIntoViewIfNeeded();const b=await canvas.boundingBox();
   await p.mouse.move(b.x+b.width*.5,b.y+b.height*.5);await p.mouse.down();await p.mouse.move(b.x+b.width*.56,b.y+b.height*.55,{steps:2});await p.mouse.up();
   await p.mouse.wheel(0,-100);await p.waitForFunction(()=>Halo.inspect().view.scale>1.15);
   await key('#host canvas','Shift+ArrowRight');assert.notEqual((await probe()).view.x,0);
 }
 assert.notEqual((await read('custom-cam')).view.yaw,base.view.yaw);
 await tap('#reset');await tap('summary');assert(await p.locator('table').isVisible());await fits();
 if(principal){
  await save('csv','csv','home');
  await tap('#fault');await save('csv','csv','jam');
  await tap('#align');await key('#scrub','End');await save('csv','csv','end');
  await tap('[data-cam="layers"]');await save('photo','png','assembly');
 }
 if(width===1440){
   await tap('#reset');
   for(const a of [-14,0,14])for(const e of [-18,-9,0,9,18]){
     await tap('[data-arm="'+a+'"]');await p.locator('#eye').evaluate((input,v)=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}))},e);
     const pair=await read('block-'+a+'-'+e);
     assert.equal(pair.pass,a===0&&e===0);
   }
   await tap('#reset');
   await tap('#run');await p.waitForFunction(()=>!Halo.inspect().state.active&&Halo.inspect().state.tick===480,null,{timeout:40000});
   assert.equal((await read('full-run')).state.tick,480);
 }
 await tap('#reset');const fresh=await read('reset');assert.deepEqual(fresh.state,base.state);assert.deepEqual(fresh.view,base.view);
 assert(fresh.info.buffers<=base.info.buffers+3);
 console.log(width,'states',observations,'geometries',fresh.info.buffers,'triangles',fresh.info.triangles);
}).catch(e=>{console.error(e);process.exitCode=1});
