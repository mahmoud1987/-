'use strict';
/* Warehouse Drive — independent photographic 2.5D free-drive game. */
const W=1672,H=941,$=id=>document.getElementById(id);
const canvas=$('world'),ctx=canvas.getContext('2d',{alpha:false});
const keys=new Set(),pointers=new Map(),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const state={distance:0,lateral:0,speed:0,steer:0,camera:0,time:0,camShift:0,camZoom:1,moving:false};
const limit=18,maxSpeed=9/3.6;
const pics={aisle:new Image(),forklift:new Image(),workers:new Image()};
const tasks=Object.entries(pics).map(([name,img])=>new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error(name));img.src='assets/'+name+'.webp'}));
let playing=false,menuOpen=false,last=0,noticeTimer=0,soundOn=true,ac=null,engine=null,volume=null;
function action(a){return keys.has(a)||[...pointers.values()].includes(a)}
function active(){for(const b of document.querySelectorAll('[data-action]'))b.classList.toggle('active',action(b.dataset.action))}
function clearInputs(){keys.clear();pointers.clear();active()}
const KEY={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'drive',w:'drive',ArrowDown:'reverse',s:'reverse'};
function initSound(){if(!soundOn)return;try{if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ac=new A();engine=ac.createOscillator();volume=ac.createGain();engine.type='triangle';engine.frequency.value=42;volume.gain.value=0;engine.connect(volume);volume.connect(ac.destination);engine.start()}if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function interact(){initSound();$('notice').classList.add('fade')}
window.addEventListener('keydown',e=>{const a=KEY[e.key]||KEY[e.key.toLowerCase()];if(!a||menuOpen)return;e.preventDefault();keys.add(a);active();interact()});
window.addEventListener('keyup',e=>{const a=KEY[e.key]||KEY[e.key.toLowerCase()];if(a){keys.delete(a);active()}});
for(const b of document.querySelectorAll('[data-action]')){
 b.addEventListener('pointerdown',e=>{if(menuOpen)return;e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.action);active();interact()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{pointers.delete(e.pointerId);active()});
}
window.addEventListener('blur',clearInputs);document.addEventListener('visibilitychange',()=>{clearInputs();last=0});
window.addEventListener('contextmenu',e=>e.preventDefault());
$('camera').onclick=()=>{state.camera=1-state.camera;showNotice(state.camera?'Closer view':'Wide view')};
$('settings').onclick=()=>{menuOpen=true;clearInputs();$('menu').showModal()};
function close(){menuOpen=false;$('menu').close();last=0}
$('close').onclick=$('resume').onclick=close;
$('menu').addEventListener('cancel',e=>{e.preventDefault();close()});
$('sound').onclick=()=>{soundOn=!soundOn;$('sound').textContent='Sound: '+(soundOn?'on':'off');if(soundOn)initSound();else if(volume)volume.gain.value=0};
$('reset').onclick=()=>{Object.assign(state,{distance:0,lateral:0,speed:0,steer:0,camShift:0,camZoom:1});clearInputs();close();showNotice('Returned to start')};
function showNotice(message){$('notice').textContent=message;$('notice').classList.remove('fade');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.add('fade'),2200)}
function step(dt){
 if(menuOpen)return;
 const drive=Number(action('drive'))-Number(action('reverse')),steer=Number(action('right'))-Number(action('left'));
 const target=drive>0?maxSpeed:drive<0?-1.65:0;
 state.speed+=(target-state.speed)*Math.min(1,dt*(drive?2.8:4.7));
 if(Math.abs(state.speed)<.025)state.speed=0;
 const previous=state.distance;
 state.distance=clamp(state.distance+state.speed*dt,0,limit);
 if((state.distance===limit&&state.speed>0)||(state.distance===0&&state.speed<0)){
  state.speed=0;
  if(previous!==state.distance)showNotice(state.distance===limit?'End of aisle · reverse to continue':'Start of aisle');
 }
 state.steer+=(steer-state.steer)*Math.min(1,dt*7);
 if(Math.abs(state.speed)>.025)state.lateral=clamp(state.lateral+state.steer*state.speed*dt*.61,-2.25,2.25);
 state.time+=dt;
 state.moving=Math.abs(state.speed)>.05;
 const z=1.018+state.distance/limit*.70+state.camera*.095;
 state.camZoom+=(z-state.camZoom)*Math.min(1,dt*4);
 const allowed=Math.max(0,(state.camZoom-1)*W*.31);
 state.camShift+=(clamp(-state.lateral*43,-allowed,allowed)-state.camShift)*Math.min(1,dt*4);
}
// Photographic plate transformed around aisle vanishing point; independent sprites are
// projected to this same plane. It is intentionally not an unrestricted 3D camera.
function plate(){const zoom=state.camZoom,px=1230,py=265;let x=clamp(px*(1-zoom)+state.camShift,W-W*zoom,0),y=clamp(py*(1-zoom),H-H*zoom,0);return {zoom,x,y}}
function shadow(x,y,rx,ry,opacity=.42){ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);let g=ctx.createRadialGradient(0,0,.12,0,0,1);g.addColorStop(0,'rgba(9,12,14,'+opacity+')');g.addColorStop(1,'rgba(9,12,14,0)');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
function worker(idx,progress,transform){
 const k=idx===0?0:idx===1?2:0,phase=(progress+idx*.35)%1;
 // Workers walk away from the camera along the two pedestrian edges.
 const path=idx===0?[255,636,990,398,282,76]:idx===1?[1380,495,1307,382,174,71]:[1040,410,1115,369,100,54];
 const [x0,y0,x1,y1,h0,h1]=path,t=phase;
 const x=(x0+(x1-x0)*t)*transform.zoom+transform.x;
 const y=(y0+(y1-y0)*t)*transform.zoom+transform.y;
 let h=(h0+(h1-h0)*t)*transform.zoom,frame=(Math.floor(state.time*4.4+idx)%2)+k;
 const sw=543,sh=724,ww=h*sw/sh;
 // Keep each cutout anchored to its soles. Hide excessive magnification near frame edges.
 if(h>360||y<0||y>H+30)return;
 ctx.save();ctx.globalAlpha=Math.min(1,t*25,(1-t)*25);shadow(x,y-2,h*.18,h*.035,.35);
 const bob=Math.sin(state.time*13+idx)*h*.008;
 ctx.drawImage(pics.workers,frame*sw,0,sw,sh,x-ww/2,y-h+bob,ww,h);ctx.restore();
}
// Rotate the visible elliptical wheel hubs independently of the vehicle sprite.
function spinHub(cx,cy,rx,ry,w,h,angle){
 ctx.save();
 ctx.translate(-w/2+(cx-265)*w/1032,-h+cy*h/1024);
 ctx.scale(rx*w/1032,ry*h/1024);
 ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,Math.PI*2);ctx.clip();
 ctx.rotate(angle);
 ctx.drawImage(pics.forklift,cx-rx,cy-ry,rx*2,ry*2,-1,-1,2,2);ctx.restore();
}
function render(){
 const p=plate();
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(pics.aisle,p.x,p.y,W*p.zoom,H*p.zoom);
 worker(0,(state.time*.020+.04)%1,p);worker(1,(state.time*.024+.38)%1,p);worker(2,(state.time*.017+.30)%1,p);
 // A distant coworker forklift is composed from the same photographic sprite.
 const nx=(1222+Math.sin(state.time*.28)*18)*p.zoom+p.x,ny=(393+Math.sin(state.time*.35)*7)*p.zoom+p.y,nh=104*p.zoom,nw=nh*1.03;
 shadow(nx,ny-4,nw*.4,nh*.08,.32);ctx.drawImage(pics.forklift,265,0,1032,1024,nx-nw/2,ny-nh,nw,nh);
 const depth=state.distance/limit,scale=1-state.camera*.06-depth*.085;
 const h=628*scale,w=h*1032/1024;
 const x=726+state.lateral*100+state.steer*10+depth*100+state.camera*38;
 const y=904-depth*37+state.camera*22;
 const bounce=state.moving?Math.sin(state.time*15)*Math.min(1.7,Math.abs(state.speed)*.7):0;
 shadow(x-18,y-8,w*.45,h*.072,.60);shadow(x+65,y-4,w*.36,h*.039,.45);
 ctx.save();ctx.translate(x,y+bounce);ctx.rotate(state.steer*.012);
 ctx.drawImage(pics.forklift,265,0,1032,1024,-w/2,-h,w,h);
 if(state.distance>.005){spinHub(857,910,23,58,w,h,-state.distance*3.1);spinHub(1091,759,20,45,w,h,-state.distance*2.7);}
 ctx.restore();
 // Small amber beacon pulse and gentle contact shadow reinforce vehicle motion.
 if(state.moving){ctx.save();ctx.globalAlpha=.13+.10*Math.sin(state.time*8);const gx=x-w*.13,gy=y-h*.97;let g=ctx.createRadialGradient(gx,gy,0,gx,gy,29*scale);g.addColorStop(0,'#ffb800');g.addColorStop(1,'rgba(255,184,0,0)');ctx.fillStyle=g;ctx.fillRect(gx-30,gy-30,60,60);ctx.restore()}
 $('speed').textContent=String(Math.round(Math.abs(state.speed)*3.6));
 $('map-car').setAttribute('transform','translate('+(62+state.lateral*6).toFixed(1)+' '+(85-depth*62).toFixed(1)+') rotate('+ (state.steer*15).toFixed(0)+')');
 if(ac&&volume&&engine){volume.gain.setTargetAtTime(soundOn&&!menuOpen&&state.moving?.015:.0001,ac.currentTime,.12);engine.frequency.setTargetAtTime(42+Math.abs(state.speed)*18,ac.currentTime,.12)}
}
function tick(now){const dt=last?Math.min(.05,(now-last)/1000):0;last=now;step(dt);render();requestAnimationFrame(tick)}
Promise.all(tasks).then(()=>{playing=true;$('loading').hidden=true;requestAnimationFrame(tick)}).catch(()=>{$('loading').textContent='Could not load the scene. Reload the page.'});
// Read-only test/status view for device checks, not a game control.
Object.defineProperty(window,'warehouseDriveStatus',{get:()=>({ready:playing,mode:'photographic-2.5d',distance:state.distance,lateral:state.lateral,speedKmh:Math.abs(state.speed)*3.6,camera:state.camera,paused:menuOpen,assets:Object.fromEntries(Object.entries(pics).map(([k,v])=>[k,v.complete&&v.naturalWidth>0]))})});
