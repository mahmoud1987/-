'use strict';
/* Warehouse Drive 3D — real geometry, no photographic background or sprite motion. */
const T=window.THREE,D=window.DriveScene,P=window.DrivePhysics,$=id=>document.getElementById(id);
let canvas=$('world'),renderer=null,scene=null,camera=new T.PerspectiveCamera(58,16/9,.06,70),backend='initializing';
const state=P.create(),keys=new Set(),pointers=new Map(),tmp=new T.Vector3(),isMobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)||navigator.maxTouchPoints>1;
let mode=0,orbit=0,pitch=.16,last=0,elapsed=0,quality=1,menuOpen=false,audioOn=true,ac=null,engine=null,gain=null,ready=false,noticeTimer=0,drag=null,matCount=0,worldCount=0,shadowSun=null,truck=null,driver=null,wheels=[],workers=[],fallback=null,shadowFrame=0,camInitialized=false;
let metrics={frames:0,drawCalls:0,triangles:0};const Key={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'drive',w:'drive',ArrowDown:'reverse',s:'reverse'};
function action(a){return keys.has(a)||[...pointers.values()].includes(a)}
function inputs(){return {drive:action('drive'),reverse:action('reverse'),left:action('left'),right:action('right')}}
function paintKeys(){for(const b of document.querySelectorAll('[data-action]'))b.classList.toggle('active',action(b.dataset.action))}
function clearKeys(){keys.clear();pointers.clear();paintKeys()}
function notice(s){$('notice').textContent=s;$('notice').classList.remove('fade');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.add('fade'),1800)}
function initAudio(){if(!audioOn)return;try{if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ac=new A();engine=ac.createOscillator();gain=ac.createGain();engine.type='triangle';engine.frequency.value=40;gain.gain.value=0;engine.connect(gain);gain.connect(ac.destination);engine.start()}if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function interact(){initAudio();$('notice').classList.add('fade')}
window.addEventListener('keydown',e=>{const a=Key[e.key]||Key[e.key.toLowerCase()];if(a&&!menuOpen){e.preventDefault();keys.add(a);paintKeys();interact()}});
window.addEventListener('keyup',e=>{const a=Key[e.key]||Key[e.key.toLowerCase()];if(a){keys.delete(a);paintKeys()}});
for(const b of document.querySelectorAll('[data-action]')){
 b.addEventListener('pointerdown',e=>{if(menuOpen)return;e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.action);paintKeys();interact()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{pointers.delete(e.pointerId);paintKeys()});
}
function attachDrag(){
 canvas.addEventListener('pointerdown',e=>{if(menuOpen)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};interact()});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;orbit-=.008*(e.clientX-drag.x);pitch=P.clamp(pitch+.005*(e.clientY-drag.y),-.35,.72);drag.x=e.clientX;drag.y=e.clientY});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null});
}
window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{clearKeys();last=0});
window.addEventListener('contextmenu',e=>e.preventDefault());
$('camera').onclick=()=>{mode=(mode+1)%3;orbit=0;pitch=.16;camInitialized=false;notice(['Follow camera','Driver view','Orbit camera'][mode])};
$('settings').onclick=()=>{menuOpen=true;clearKeys();$('menu').showModal()};
function close(){menuOpen=false;$('menu').close();last=0}
$('close').onclick=$('resume').onclick=close;
$('menu').addEventListener('cancel',e=>{e.preventDefault();close()});
$('sound').onclick=()=>{audioOn=!audioOn;$('sound').textContent='Sound: '+(audioOn?'on':'off');if(audioOn)initAudio();else if(gain)gain.gain.value=0};
$('reset').onclick=()=>{Object.assign(state,P.create());mode=0;orbit=0;pitch=.16;camInitialized=false;clearKeys();close();notice('Returned to start')};
$('quality').onclick=()=>{quality=1-quality;$('quality').textContent='Graphics: '+(quality?'High':'Balanced');resize();if(shadowSun){shadowSun.shadow.map?.dispose();shadowSun.shadow.map=null;let sz=quality?(isMobile?1536:2048):1024;shadowSun.shadow.mapSize.set(sz,sz);renderer.shadowMap.needsUpdate=true}};
function resize(){const rect=canvas.getBoundingClientRect();const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(renderer){renderer.setPixelRatio(quality?Math.min(devicePixelRatio||1,isMobile?1.35:1.75):Math.min(devicePixelRatio||1,1));renderer.setSize(w,h,false)}else{canvas.width=w;canvas.height=h}camera.aspect=w/h;camera.updateProjectionMatrix();camInitialized=false}
window.addEventListener('resize',resize);
function rgb(c){return new T.Color().setRGB(...c)}
function grainMap(){
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const d=g.createImageData(64,64);let seed=17;for(let i=0;i<4096;i++){seed=(seed*1664525+1013904223)>>>0;let a=235+(seed>>>25)-16;for(let j=0;j<3;j++)d.data[4*i+j]=a;d.data[4*i+3]=255}g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);return t
}
function environment(){
 if(!T.PMREMGenerator)return;let generator=null,env=new T.Scene();try{
 env.background=new T.Color(0x78838a);
 let room=new T.Mesh(new T.BoxGeometry(15,9,25),new T.MeshBasicMaterial({color:0x9ca5aa,side:T.BackSide}));room.position.y=2;env.add(room);
 for(const x of [-4,0,4])for(const z of [-8,0,8]){
  const light=new T.Mesh(new T.PlaneGeometry(.5,5),new T.MeshBasicMaterial({color:new T.Color().setRGB(4,4.2,4.5),side:T.DoubleSide}));light.rotation.x=Math.PI/2;light.position.set(x,6.1,z);env.add(light);
 }
 generator=new T.PMREMGenerator(renderer);const rt=generator.fromScene(env,.04,.1,45);scene.environment=rt.texture;
 }catch{}finally{generator?.dispose();env.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
}
const unitBox=new T.BoxGeometry(1,1,1),unitCyl=new T.CylinderGeometry(.5,.5,1,16),matrix=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3();
const materials=new Map();
function material(name){
 if(materials.has(name))return materials.get(name);let d=D.materials[name]||{color:[.4,.4,.4],roughness:.6,metalness:0};
 let m=new T.MeshStandardMaterial({color:rgb(d.color),roughness:d.roughness,metalness:d.metalness,envMapIntensity:.7});
 if(name.startsWith('Cardboard')||name==='Pallet wood'){m.map=grainMap();m.envMapIntensity=.2}
 if(name==='Glazing'||name==='Stretch wrap'){m.transparent=true;m.opacity=name==='Glazing'?.23:.16;m.depthWrite=false;m.roughness=name==='Glazing'?.15:.24;m.side=T.DoubleSide}
 if(d.emissionStrength>0){m.emissive=rgb(d.emission);m.emissiveIntensity=d.emissionStrength}
 if(name==='Cobalt rack paint'){m.color.setRGB(.018,.075,.29)}
 if(name==='Safety orange'){m.color.setRGB(.85,.21,.012)}
 materials.set(name,m);return m
}
function batches(entries,parent,casts=true){
 const groups=new Map();
 for(const a of entries){const key=a.m+'|'+a.k+'|'+(a.shadow===false?0:1);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a)}
 for(const group of groups.values()){
  const a=group[0],mat=material(a.m),mesh=new T.InstancedMesh(a.k==='cylinder'?unitCyl:unitBox,mat,group.length);
  group.forEach((o,i)=>mesh.setMatrixAt(i,matrix.compose(v.fromArray(o.p),q.fromArray(o.q).normalize(),sc.fromArray(o.s))));
  mesh.castShadow=casts&&a.shadow!==false&&!mat.transparent&&a.m!=='Print ink';mesh.receiveShadow=!mat.transparent;mesh.computeBoundingSphere();parent.add(mesh);worldCount+=group.length;matCount++;
 }
}
function makeMesh(geom,mat,parent,x=0,y=0,z=0){const m=new T.Mesh(geom,mat);m.position.set(x,y,z);m.castShadow=!mat.transparent;m.receiveShadow=true;parent.add(m);return m}
function decode(s,Type){const raw=atob(s),ar=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)ar[i]=raw.charCodeAt(i);return new Type(ar.buffer)}
function model(data){
 const arr=[];
 for(const a of data){const raw=decode(a.vertices,Int16Array),pos=new Float32Array(raw.length/2),nor=new Float32Array(raw.length/2);for(let i=0,j=0;i<raw.length;i+=6,j+=3){for(let k=0;k<3;k++){pos[j+k]=raw[i+k]/1e4;nor[j+k]=raw[i+3+k]/1e4}}let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(new T.BufferAttribute(decode(a.indices,Uint16Array),1));g.computeBoundingSphere();let m=new T.MeshStandardMaterial({color:rgb(a.color),roughness:a.roughness,metalness:a.metalness,envMapIntensity:a.metalness>.25?.9:.5});arr.push({g,m,part:a.part,name:a.name})}
 return arr
}
let personModel=null;
function person(parent,seated=false,variant=0){
 const root=new T.Group();parent.add(root);const limbs={arms:[],legs:[]};
 for(const item of personModel.filter(a=>a.part==='workerBody'||a.part==='workerHead')){
  const m=variant&&item.name==='Safety vest'?item.m.clone():item.m;if(m!==item.m)m.color.setRGB(.92,.24,.02);makeMesh(item.g,m,root)
 }
 for(const sign of [-1,1]){
  const a=new T.Group(),l=new T.Group();a.position.set(sign*.24,1.49,0);l.position.set(sign*.105,.96,0);root.add(a,l);limbs.arms.push(a);limbs.legs.push(l);
  for(const item of personModel.filter(v=>v.part==='workerArm'))makeMesh(item.g,item.m,a);
  for(const item of personModel.filter(v=>v.part==='workerLeg'))makeMesh(item.g,item.m,l);
  if(seated){a.rotation.x=-1.05;l.rotation.x=-1.18}
 }
 return {root,limbs};
}
function floor(){
 const m=new T.MeshStandardMaterial({color:0x777b7e,roughness:.48,metalness:0,envMapIntensity:1});const g=new T.PlaneGeometry(15,32);g.rotateX(-Math.PI/2);let o=makeMesh(g,m,scene,0,-.002,9);o.castShadow=false;
 const loader=new T.TextureLoader(),files=['basecolor.jpg','normal-gl.jpg','roughness.jpg'];Promise.all(files.map((f,i)=>new Promise((resolve,reject)=>loader.load('assets/concrete/'+f,t=>{t.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,9);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());resolve(t)},undefined,reject)))).then(([color,normal,rough])=>{m.color.setRGB(.71,.71,.71);m.map=color;m.normalMap=normal;m.normalScale.set(.15,.15);m.roughnessMap=rough;m.roughness=.55;m.needsUpdate=true}).catch(()=>{});
}
function sign(x,z,label,side){
 const c=document.createElement('canvas');c.width=512;c.height=256;let g=c.getContext('2d');g.fillStyle='#ffce2a';g.fillRect(0,0,512,256);g.fillStyle='#23282b';g.font='bold 128px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(label,256,110);if(label!=='B'){g.fillStyle='#f0f3f5';g.fillRect(0,169,512,87);g.fillStyle='#1f2c34';g.font='bold 58px Arial';g.fillText('L2',256,213)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.MeshBasicMaterial({map:t,side:T.DoubleSide});const o=new T.Mesh(new T.PlaneGeometry(.85,.43),m);o.position.set(x,3.0,z);o.rotation.y=side*Math.PI/2;scene.add(o)
}
function trainWheels(){
 const rubber=new T.MeshStandardMaterial({color:0x191c20,roughness:.87}),rim=new T.MeshStandardMaterial({color:0x646b71,metalness:.75,roughness:.35});
 for(const x of [-.62,.62])for(const [z,r] of [[-.67,.30],[.57,.38]]){
  const steer=new T.Group();steer.position.set(x,r,z);truck.add(steer);let roll=new T.Group();steer.add(roll);
  let t=new T.CylinderGeometry(r,r,.25,32);t.rotateZ(Math.PI/2);makeMesh(t,rubber,roll);
  let g=new T.CylinderGeometry(r*.59,r*.59,.035,24);g.rotateZ(Math.PI/2);makeMesh(g,rim,roll,Math.sign(x)*.135,0,0);
  let hub=new T.CylinderGeometry(r*.23,r*.23,.045,20);hub.rotateZ(Math.PI/2);makeMesh(hub,rubber,roll,Math.sign(x)*.153,0,0);
  let tread=new T.InstancedMesh(unitBox,rubber,18);for(let j=0;j<18;j++){const a=j*Math.PI/9;matrix.compose(v.set(0,Math.cos(a)*(r-.008),Math.sin(a)*(r-.008)),q.setFromAxisAngle(new T.Vector3(1,0,0),a),sc.set(.225,.027,.064));tread.setMatrixAt(j,matrix)}tread.castShadow=true;tread.receiveShadow=true;roll.add(tread);wheels.push({steer,roll,rear:z<0});
 }
}
function initWebGL(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene=new T.Scene();scene.background=new T.Color(0x929ca6);scene.fog=new T.FogExp2(0x929ca6,.0032);
 const hemi=new T.HemisphereLight(0xe4efff,0x998e7c,1.0);scene.add(hemi);
 const sun=new T.DirectionalLight(0xfff1df,2.5);sun.position.set(-5,11,-5);sun.target.position.set(0,0,7);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-14,top:14,near:.5,far:36});sun.shadow.camera.updateProjectionMatrix();let sz=isMobile?1536:2048;sun.shadow.mapSize.set(sz,sz);sun.shadow.normalBias=.015;sun.shadow.bias=-.00015;scene.add(sun,sun.target);shadowSun=sun;
 environment();floor();batches(D.static,scene);sign(-2.70,-1.5,'B',1);sign(2.70,1.6,'B-12',-1);
 truck=new T.Group();scene.add(truck);for(const a of model(window.WarehouseBlenderModel))makeMesh(a.g,a.m,truck);
 batches(D.forks,truck);batches(D.cargo,truck);trainWheels();
 personModel=model(window.WarehouseBlenderWorkers);driver=person(truck,true).root;driver.position.set(0,.31,-.24);driver.scale.setScalar(.92);
 for(let i=0;i<3;i++){const p=person(scene,false,i===1?1:0);workers.push(p)}
 backend='WebGL 3D';$('renderer-label').textContent='';renderer.shadowMap.needsUpdate=true;
}
function updateCamera(dt){
 let desired=new T.Vector3(),target=new T.Vector3(),y=state.yaw+orbit;
 if(mode===1){desired.set(state.x+Math.sin(state.yaw)*.12,2.05,state.z+Math.cos(state.yaw)*.12);target.set(desired.x+Math.sin(y)*7,desired.y-Math.sin(pitch)*4,desired.z+Math.cos(y)*7)}
 else{
  const dist=mode===2?5:6.25,side=mode===2?0:-1.25,ang=y;
  desired.set(state.x-Math.sin(ang)*dist+Math.cos(ang)*side,mode===2?3.8+pitch*2:2.85+pitch*2,state.z-Math.cos(ang)*dist-Math.sin(ang)*side);
  desired.x=P.clamp(desired.x,-2.53,2.53);desired.z=P.clamp(desired.z,-6.2,22.9);
  target.set(state.x+Math.sin(ang)*1.4,1.3,state.z+Math.cos(ang)*1.4)
 }
 if(!camInitialized){camera.position.copy(desired);camInitialized=true}else camera.position.lerp(desired,Math.min(1,dt*9));
 camera.lookAt(target);camera.updateMatrixWorld();return camera
}
function pedestrianPose(i,t){let phase=(t*.025+i*.31)%1,forward=phase<.5,u=forward?phase*2:(1-phase)*2;return {x:i===1?2.36:-2.38,z:1.5+u*18,yaw:forward?0:Math.PI,swing:Math.sin(t*7.2+i)*.37}}
function updateActors(){
 if(truck){truck.position.set(state.x,0,state.z);truck.rotation.y=state.yaw;driver.visible=mode!==1;for(const w of wheels){w.steer.rotation.y=w.rear?-state.steer*.53:0;w.roll.rotation.x=state.wheel}for(let i=0;i<workers.length;i++){let p=pedestrianPose(i,elapsed),o=workers[i];o.root.position.set(p.x,0,p.z);o.root.rotation.y=p.yaw;for(let j=0;j<2;j++){o.limbs.legs[j].rotation.x=(j?1:-1)*p.swing;o.limbs.arms[j].rotation.x=(j?-1:1)*p.swing*.65}}}
}
/* True 3D CPU compatibility renderer for browsers without WebGL. It projects the same
   authored geometry and camera, not an image background. Reduced object detail only. */
function makeFallback(){
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('No supported canvas');
 const corners=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
 const sides=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
 const shade=[.66,.86,.72,.90,.48,1.05];
 function cstr(name,light=1){let c=D.materials[name]?.color||[.25,.25,.25];return 'rgb('+c.map(x=>Math.round(Math.min(1,Math.pow(x,.48)*light)*255)).join(',')+')'}
 function block(a){let m=new T.Matrix4().compose(new T.Vector3(...a.p),new T.Quaternion(...a.q).normalize(),new T.Vector3(...a.s));return {p:a.p,v:corners.map(c=>new T.Vector3(...c).applyMatrix4(m)),colors:shade.map(l=>cstr(a.m,l)),m:a.m}}
 const source=D.static.filter(a=>a.m!=='Print ink'&&a.m!=='Kraft tape'&&!(a.m==='Floor markings'&&a.s.some(x=>x<.006)));
 const blocks=source.map(block);
 const localBody=[
  [[0,.40,-.15],[1.18,.32,2.0],'Graphite steel'],[[0,.73,-.69],[1.16,.65,.95],'Safety yellow'],
  [[0,.62,.48],[1.12,.42,.67],'Safety yellow'],[[0,2.44,-.21],[1.16,.10,1.44],'Safety yellow'],
  [[0,1.40,-.43],[.49,.47,.16],'Graphite steel'],[[0,1.15,-.26],[.47,.13,.47],'Graphite steel'],
  [[0,1.53,-.20],[.34,.40,.25],'Safety yellow'],[[0,1.92,-.20],[.22,.25,.22],'Industrial panels'],[[0,2.04,-.20],[.31,.10,.28],'Safety yellow']
 ];
 for(const x of [-.47,.47])for(const z of [-.78,.38])localBody.push([[x,1.65,z],[.075,1.60,.075],'Graphite steel']);
 for(const x of [-.35,.35])localBody.push([[x,1.46,.92],[.13,2.54,.15],'Graphite steel']);
 for(const x of [-.62,.62])for(const z of [-.67,.57])localBody.push([[x,.32,z],[.25,.64,.64],'Graphite steel']);
 const locals=localBody.map(([p,s,m])=>block({p,s,m,q:[0,0,0,1]})).concat(D.cargo.concat(D.forks).filter(a=>a.m!=='Print ink'&&a.m!=='Stretch wrap').map(block));
 const ground=block({p:[0,-.045,9],s:[15,.08,32],m:'Industrial panels',q:[0,0,0,1]});ground.colors[5]='#777c80';
 let faces=[],projected=0,lastDraw=0;const vec=new T.Vector3();
 function view(v){return v.clone().applyMatrix4(camera.matrixWorldInverse)}
 function poly(points){
  const out=[],near=.08;
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],aa=a.z<-near,bb=b.z<-near;if(aa)out.push(a);if(aa!==bb)out.push(a.clone().lerp(b,(-near-a.z)/(b.z-a.z)))}
  if(out.length<3)return null;
  let p=out.map(a=>{let b=a.clone().applyMatrix4(camera.projectionMatrix);return [(b.x+1)*canvas.width*.5,(1-b.y)*canvas.height*.5]});
  if(p.every(x=>x[0]<0)||p.every(x=>x[0]>canvas.width)||p.every(x=>x[1]<0)||p.every(x=>x[1]>canvas.height))return null;
  return {p,d:out.reduce((s,v)=>s-v.z,0)/out.length}
 }
 function add(b,verts=b.v,alpha=1){let w=verts.map(view);for(let i=0;i<6;i++){let p=poly(sides[i].map(j=>w[j]));if(!p)continue;
  const pp=p.p;let area=0;for(let j=0;j<pp.length;j++){let a=pp[j],b=pp[(j+1)%pp.length];area+=a[0]*b[1]-b[0]*a[1]}if(area>=0)continue;faces.push({p:pp,d:p.d,c:b.colors[i],a:alpha});projected++}
 }
 function transformed(b,x,z,a){let c=Math.cos(a),s=Math.sin(a);return b.v.map(v=>new T.Vector3(x+v.x*c+v.z*s,v.y,z-v.x*s+v.z*c))}
 function personBlock(x,z,yaw,t){
  const p=[[[0,1.28,0],[.36,.55,.25],'Safety yellow'],[[0,1.72,0],[.23,.25,.22],'Industrial panels'],[[0,1.87,0],[.31,.10,.28],'Safety yellow']];
  for(const sign of [-1,1]){p.push([[sign*.105,.49,Math.sin(t)*sign*.09],[.15,.88,.18],'Graphite steel']);p.push([[sign*.24,1.27,-Math.sin(t)*sign*.08],[.12,.45,.13],'Graphite steel'])}
  for(const [pos,size,m] of p){const b=block({p:pos,s:size,m,q:[0,0,0,1]});add(b,transformed(b,x,z,yaw))}
 }
 function draw(now){
  if(now-lastDraw<40)return;lastDraw=now;faces=[];projected=0;
  ctx.fillStyle='#84909a';ctx.fillRect(0,0,canvas.width,canvas.height);
  add(ground);
  for(const b of blocks){let dx=b.p[0]-camera.position.x,dz=b.p[2]-camera.position.z;if(dx*dx+dz*dz>33*33)continue;add(b,b.v,b.m==='Glazing'?.45:1)}
  for(const b of locals)add(b,transformed(b,state.x,state.z,state.yaw));
  for(let i=0;i<3;i++){let p=pedestrianPose(i,elapsed);personBlock(p.x,p.z,p.yaw,elapsed*7.2+i)}
  faces.sort((a,b)=>b.d-a.d);for(const f of faces){ctx.globalAlpha=f.a;ctx.fillStyle=f.c;ctx.beginPath();ctx.moveTo(...f.p[0]);for(let i=1;i<f.p.length;i++)ctx.lineTo(...f.p[i]);ctx.closePath();ctx.fill();ctx.strokeStyle=f.c;ctx.lineWidth=.25;ctx.stroke()}
  ctx.globalAlpha=1;metrics.drawCalls=faces.length;metrics.triangles=projected*2;
 }
 return {draw,worldCount:blocks.length};
}
function initFallback(error){
 try{renderer?.dispose()}catch{}renderer=null;scene=null;truck=null;driver=null;workers=[];wheels=[];shadowSun=null;
 let newCanvas=canvas.cloneNode(false);canvas.replaceWith(newCanvas);canvas=newCanvas;
 fallback=makeFallback();backend='CPU 3D compatibility';$('renderer-label').textContent='3D compatibility · reduced detail';
 console.info('WebGL unavailable; real perspective CPU 3D mode enabled.',error?.message||'');
}
function hud(){
 $('speed').textContent=String(Math.round(Math.abs(state.speed)*3.6));
 $('map-car').setAttribute('transform','translate('+(62+state.x*6.4).toFixed(1)+' '+(85-(state.z+5.5)/28.5*70).toFixed(1)+') rotate('+(state.yaw*180/Math.PI).toFixed(1)+')');
 if(ac&&gain&&engine){gain.gain.setTargetAtTime(audioOn&&!menuOpen&&Math.abs(state.speed)>.05?.013:.0001,ac.currentTime,.12);engine.frequency.setTargetAtTime(40+Math.abs(state.speed)*22,ac.currentTime,.12)}
}
let lastBump=0;
function tick(now){
 const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
 if(!menuOpen){elapsed+=dt;P.step(state,dt,inputs());if(state.bumped&&now-lastBump>1500){lastBump=now;notice('Aisle boundary · steer away')}}
 updateActors();updateCamera(dt);hud();
 if(renderer){try{if(++shadowFrame%(isMobile?4:2)===0)renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);metrics.drawCalls=renderer.info.render.calls;metrics.triangles=renderer.info.render.triangles}catch(e){initFallback(e);resize();attachDrag()}}
 else if(fallback)fallback.draw(now);
 metrics.frames++;requestAnimationFrame(tick);
}
try{
 if(!T||!D||!P)throw Error('3D assets missing');
 try{initWebGL()}catch(err){initFallback(err)}
 resize();attachDrag();ready=true;$('loading').hidden=true;requestAnimationFrame(tick);
}catch(e){$('loading').textContent='Unable to start 3D. Reload the page or use a WebGL-enabled browser.';console.error(e)}
Object.defineProperty(window,'warehouseDriveStatus',{get:()=>({ready,backend,mode:'real-3d',x:state.x,z:state.z,yaw:state.yaw,speedKmh:Math.abs(state.speed)*3.6,camera:mode,paused:menuOpen,worldInstances:D.static.length,frames:metrics.frames,drawCalls:metrics.drawCalls,triangles:metrics.triangles})});
