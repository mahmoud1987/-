(function(root){
'use strict';
const levels=[
 {name:'01',time:240, jobs:[{p:[0,-1.9],d:[4.8,4.7]},{p:[-4.6,-3.1],d:[-4.8,4.7]},{p:[3.2,2.2],d:[0,6]}]},
 {name:'02',time:210,jobs:[{p:[2.8,-2.6],d:[-4.8,4.7]},{p:[-4.1,1.4],d:[4.8,-5.0]},{p:[3.4,2.1],d:[0,6]}]},
 {name:'03',time:240,jobs:[{p:[-4.2,-1.5],d:[4.8,4.7]},{p:[4.4,-3.3],d:[-4.8,4.7]},{p:[0,1.5],d:[4.8,-5.0]},{p:[-3.5,0],d:[0,6]}]},
 {name:'04',time:285,jobs:[{p:[-5.6,-7.2],d:[6.8,9.2]},{p:[5,-4.6],d:[-6.8,9.2]},{p:[-6.4,1.4],d:[6.8,-8.5]},{p:[3.5,2.5],d:[-6.8,-8.5]},{p:[0,5.0],d:[0,10.4]}]},
 {name:'05',time:320,jobs:[{p:[0,-3],d:[-6.8,9.2]},{p:[-6,-2.3],d:[6.8,9.2]},{p:[6,-4.6],d:[-6.8,-8.5]},{p:[-6.4,4.6],d:[6.8,-8.5]},{p:[5.4,5.1],d:[0,10.4]},{p:[0,0.5],d:[0,-9.8]}]},
 {name:'06',time:350,jobs:[{p:[-5.5,-6.2],d:[6.8,9.2]},{p:[5.5,-3.0],d:[-6.8,9.2]},{p:[-5.4,1.4],d:[6.8,-8.5]},{p:[4,3.0],d:[-6.8,-8.5]},{p:[0,5.0],d:[0,10.4]},{p:[0,-1.5],d:[0,-9.8]},{p:[-6.4,5.2],d:[4.8,4.7]}]}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const bounds={x:21,z:174};
const zoneCenters=[-130.5,-43.5,43.5,130.5],zoneForLevel=[1,1,2,2,0,3];
const baseRackCenters=[-38,-34.3,-30.6,-26.9,-18,-14.3,-10.6,-6.9,-3.2,3.2,6.9,10.6,14.3,18,26.9,30.6,34.3,38];
const rackCenters=zoneCenters.flatMap(c=>baseRackCenters.map(z=>z+c));
const rackX=9.15,outerRackX=19.65,rackRows=[-outerRackX,-rackX,rackX,outerRackX];
const storageRacks=rackCenters.flatMap(z=>rackRows.map(x=>({x,z})));
const guards=zoneCenters.flatMap(c=>[-19,-9,9,19].flatMap(x=>[-41,41].map(z=>[x,c+z,1.1,1.3])));
const receivingRacks=zoneCenters.flatMap((c,zone)=>[0,23.5,-23.5].flatMap((z,i)=>[-1,1].map(side=>({x:side*(i===0?rackX:outerRackX),z:c+z,side,zone})))).map((r,i)=>({...r,id:'R-'+String(i+1).padStart(2,'0')}));
const barriers=[...storageRacks.map(r=>[r.x,r.z,2.4,2.65]),...receivingRacks.map(r=>[r.x,r.z,2.4,2.65,r.id]),...guards,[5.7,-168,2.4,1.2,'office'],[3.2,-168,.12,6,'officeWall'],[8.2,-168,.12,6,'officeWall'],[5.7,-171,5,.12,'officeWall'],[4.1,-165,1.8,.12,'officeWall'],[7.4,-165,1.6,.12,'officeWall']];
const shelfHeights=[.30,1.82,3.34];
const slots=receivingRacks.flatMap(r=>shelfHeights.map((height,i)=>({rack:r.id,slot:r.id+' / L'+(i+1),side:r.side,d:[r.x-r.side*.60,r.z],shelf:height,zone:r.zone,rackX:r.x})));
// Continuous journeys through the warehouse: a pickup begins near the last drop.
const rackOrder=[3,2,5,4,1,0];
const regionZones={north:0,south:3,middle:2};
for(let li=0;li<levels.length;li++){
 const l=levels[li],northbound=li%2===1,first=northbound?'south':'north';
 const journey=northbound?['north','middle','north','south','middle','south','north']:['south','middle','south','north','middle','north','south'];
 l.start=[0,northbound?163.5:-163.5,northbound?Math.PI:0];l.zone=regionZones[first];
 let previous=null,routeFrom=first,routeDistance=0,occupied=new Set();
 for(let ji=0;ji<l.jobs.length;ji++){
  const j=l.jobs[ji],to=journey[ji],targetZone=regionZones[to],floor=ji%3;
  const preferred=to==='north'?[4,5,0,1,2,3]:to==='south'?[3,2,1,0,5,4]:[4,5,0,1,2,3];
  const shift=Math.floor(ji/2)%preferred.length;const candidates=preferred.slice(shift).concat(preferred.slice(0,shift));
  let slot;for(const k of candidates){const candidate=slots[targetZone*18+k*3+floor];if(!occupied.has(candidate.slot)){slot=candidate;break}}
  occupied.add(slot.slot);
  j.p=previous?[previous.rackX-previous.side*5.0,previous.d[1]+(ji%2?2.6:-2.6)]:[0,northbound?156:-156];
  Object.assign(j,slot,{d:[...slot.d],routeFrom,routeTo:to});
  routeDistance+=dist(j.p,j.d);previous=j;routeFrom=to;
 }
 l.time=Math.ceil(routeDistance*.50+l.jobs.length*65+160);
}
const makeJobs=jobs=>jobs.map(j=>({...j,p:[...j.p],d:[...j.d],rot:0,damage:0}));
class Sim {
 constructor(){this.start(0,false);this.mode='intro';}
 start(level=0,free=false){this.level=level;this.free=free;this.mode='playing';this.x=levels[level].start[0];this.z=levels[level].start[1];this.angle=levels[level].start[2];this.v=0;this.height=0;this.health=100;this.score=0;this.time=free?Infinity:levels[level].time;this.index=0;this.jobs=makeJobs(levels[level].jobs);this.completed=[];this.carry=false;this.secured=false;this.offset=null;this.cool=0;this.elapsed=0;this.messages=[];this.hits=0;this.cargoHits=0;this.cargoCool=0;this.shelfCool=0;this.onFoot=false;this.walkX=this.x;this.walkZ=this.z;this.walkAngle=this.angle;this.walkSpeed=0;this.walkPhase=0;this.role='driver';this.monitorZone=-1;this.monitorSeated=false;this.workerTasks=[];this.workerIndex=0;this.workerCrates=[];this.heldCrates=[];this.teamDone=0;this.helper=null;this.supervisor={camera:0,checked:0,t:0,cycle:0};this.npcs=this.makeNPCs();}
 makeNPCs(){const actors=[];
 // Dedicated work bays on the two sides of each of the four zones. Keep the central
 // driving aisle, zone boundaries and all three receiving cross-aisles clear.
 const bays=[-36,-30,-16,-8,8,16,30,36];
 for(let i=0;i<zoneCenters.length;i++){const c=zoneCenters[i];
 for(const side of [-1,1]){
 for(let lane=0;lane<2;lane++)for(let bay=0;bay<8;bay++){
 const center=c+bays[bay]+(lane? .4:-.4),span=1.1+(bay%3)*.2,dir=(lane+bay)%2?-1:1;
 actors.push({kind:'worker',x:side*[11.45,13.65][lane],z:center-dir*span*.7,a:dir===1?0:Math.PI,side,center,phase:i*7+lane*2.3+bay*1.7+side,dir,span,speed:0,loaded:(lane+bay)%2===0,workWait:0,turnWait:0})}
 const count=i===0||side===-1?7:6;
 for(let bay=0;bay<count;bay++){const center=c+bays[bay+(count===6?1:0)],dir=bay%2?-1:1,span=1.15;
 actors.push({kind:'truck',x:side*16.8,z:center-dir*span*.7,a:dir===1?0:Math.PI,center,phase:i*7+bay*1.3+side,dir,span,speed:0,loaded:bay%2===0,workWait:0,turnWait:0,lift:.38})}
 }}return actors.map((a,i)=>({...a,id:'NPC-'+String(i+1),variant:i%4,scale:.94+(i%7)*.02,walkPhase:i*.71,walkBlend:0}))}
 npcNear(x,z,pad=0){return this.npcs.some(a=>dist([x,z],[a.x,a.z])<(a.kind==='truck'?1.1:.34)+pad)||(this.onlineMode&&this.onlinePlayers?.some(a=>dist([x,z],[a.x,a.z])<(a.kind==='truck'?1.1:.34)+pad))}
 stepNPC(dt){for(const a of this.npcs){
 if(a===this.helper?.truck)continue;
 if(a.returningHome){const h=a.returningHome;if(!h.path.length&&dist([a.x,a.z],h.target)>.15){h.wait+=dt;if(h.wait>1.5){h.wait=0;const r=this.planReturnPath([a.x,a.z],h.target,false,{ignoreNPC:a,avoidPlayer:true});if(r)h.path=r.slice(1)}continue}if(this.helperMove(dt,h)){a.returningHome=null;a.speed=0;a.lift=.38;a.dir=1;a.turnWait=.25}continue}

 const truck=a.kind==='truck',radius=truck?1.1:.34,pace=truck?1.65:1.12+(a.variant||0)*.10;
 a.phase+=dt;
 const rotate=target=>{const d=Math.atan2(Math.sin(target-a.a),Math.cos(target-a.a));a.a+=clamp(d,-(truck?2.6:4.5)*dt,(truck?2.6:4.5)*dt);return Math.abs(d)<.15};
 const advance=z=>{const moved=Math.abs(z-a.z);a.z=z;a.walkPhase+=moved*5.5;a.speed=moved/Math.max(dt,.001);a.walkBlend+=clamp(Math.min(1,a.speed/1.25)-a.walkBlend,-5*dt,5*dt)};
 const stop=()=>advance(a.z);
 // Work at each endpoint: pickup, carry, unload, then return empty. Independent
 // of the player's mission, so colleagues never take the marked player pallet.
 if(a.workWait>0){a.workWait=Math.max(0,a.workWait-dt);if(truck)a.lift=.38+.30*Math.sin(Math.PI*a.workWait/.95);
 stop();if(a.workWait<=0){if(a.loaded){this.teamDone++;this.supervisor.checked++}a.loaded=!a.loaded;a.dir*=-1;a.turnWait=.24;if(truck)a.lift=.38}continue}
 a.turnWait=Math.max(0,a.turnWait-dt);
 const approaching=(x,z,px,pz,pad)=>{const next=dist([x,z],[px,pz]),current=dist([a.x,a.z],[px,pz]);return next<radius+pad&&next<current+.00001};
 const playerClose=(x,z,pad)=>approaching(x,z,this.x,this.z,pad)||((this.onFoot||this.role==='worker')&&approaching(x,z,this.walkX,this.walkZ,Math.min(pad,.85)))||(this.onlinePlayers||[]).some(p=>approaching(x,z,p.x,p.z,pad)||(p.onFoot&&approaching(x,z,p.wx,p.wz,Math.min(pad,.85))));
 // Yield before approaching the player. Move away along the assigned lane when
 // possible; never enter a cross aisle or walk through a person/vehicle.
 const remaining=Math.max(0,a.span-a.dir*(a.z-a.center));
 const facing=rotate(a.dir===1?0:Math.PI);
 const desired=facing&&a.turnWait===0?Math.min(pace,Math.sqrt(3.4*remaining)):0;
 const nextSpeed=a.speed+clamp(desired-a.speed,-2.8*dt,1.8*dt);
 const nz=a.z+a.dir*Math.min(remaining,Math.max(0,nextSpeed)*dt);
 if(playerClose(a.x,nz,truck?1.9:1.45)||this.collision(a.x,nz,radius)||this.npcs.some(n=>n!==a&&Math.abs(n.x-a.x)<radius+(n.kind==='truck'?1.1:.34)+.15&&dist([a.x,nz],[n.x,n.z])<radius+(n.kind==='truck'?1.1:.34)+.15)){
 const away=Math.sign(a.z-(this.onFoot?this.walkZ:this.z));if(away&&a.dir!==away&&a.span-away*(a.z-a.center)>.4){a.dir=away;a.turnWait=.24}stop();continue}
 if(!facing){stop();continue}
 advance(nz);
 if(a.span-a.dir*(a.z-a.center)<=.015){stop();a.workWait=truck?.95:.62}
 }}
 startRole(role,level=0,free=false){this.start(level,free||role==='monitor');this.role=role;if(role==='monitor'){this.monitorZone=-1;this.monitorSeated=false;this.onFoot=true;this.walkX=5.7;this.walkZ=-166.0;this.walkAngle=Math.PI;return}if(role==='worker'){this.onFoot=true;this.walkX=-2;this.walkZ=this.z;this.walkAngle=this.angle;this.makeWorkerTasks(level);this.time=free?Infinity:420;}}
 returnToSafe(){if(this.role==='monitor'){this.monitorZone=-1;if(!this.monitorSeated){this.walkX=5.7;this.walkZ=-166.0;this.walkAngle=Math.PI;this.walkSpeed=0}this.post('hint','returned');return true}
 if(this.onFoot){const target=this.role==='worker'?this.goal:[this.x,this.z];if(!target)return false;for(const rad of [1.8,2.2,2.8,3.4,4.2,5.2])for(let n=0;n<8;n++){const a=n*Math.PI/4,x=target[0]+Math.sin(a)*rad,z=target[1]+Math.cos(a)*rad;if(!this.walkBlocked(x,z)){this.walkX=x;this.walkZ=z;this.walkAngle=Math.atan2(target[0]-x,target[1]-z);this.walkSpeed=0;this.post('hint','returned');return true}}return false}
 const start=levels[this.level].start;for(const dz of [0,3,-3,6,-6,9,-9]){const x=start[0],z=start[1]+dz;if(!this.collision(x,z,.9)&&!this.npcNear(x,z,.9)&&!this.jobs.slice(this.index+(this.carry?1:0)).some(j=>dist([x,z],j.p)<2)){this.x=x;this.z=z;this.angle=start[2];this.v=0;if(this.secured&&!this.carry){this.secured=false;this.offset=null;this.height=0}this.post('hint','returned');return true}}return false}
 planReturnPath(from,to,walking,opts={}){
  const minX=-20,maxX=20,minZ=-173,maxZ=173,w=maxX-minX+1,h=maxZ-minZ+1,N=w*h;
  const id=(x,z)=>(z-minZ)*w+x-minX,point=i=>[minX+i%w,minZ+Math.floor(i/w)];
  const ground=this.jobs.slice(this.index+(this.carry||this.secured?1:0)).filter(j=>j!==opts.ignoreJob),npcList=this.npcs.filter(a=>a!==opts.ignoreNPC);
  const blocked=(x,z)=>walking?this.walkBlocked(x,z):!!(this.collision(x,z,.9)||npcList.some(a=>dist([x,z],[a.x,a.z])<(a.kind==='truck'?2:.9+.34))||ground.some(j=>dist([x,z],j.p)<1.15)||(opts.avoidPlayer&&dist([x,z],[this.viewX,this.viewZ])<1.6));
  const pad=walking?.32:.9,circles=npcList.map(a=>[a.x,a.z,(a.kind==='truck'?1.1:.34)+pad]);
  if(opts.avoidPlayer)circles.push([this.viewX,this.viewZ,1.60]);for(const j of ground)circles.push([j.p[0],j.p[1],walking?.83:1.15]);
  if(walking){if(this.role!=='monitor')circles.push([5.7,-166.9,.62]);if(this.role==='driver')circles.push([this.x,this.z,1.13]);const load=this.loadPose();if(load&&load.y<1.6)circles.push([load.x,load.z,.9])}
  const clear=(a,b)=>{if(blocked(...b))return false;const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz;
   for(const [x,z,w,d] of barriers){let lo=0,hi=1;for(const [o,t,mn,mx] of [[a[0],dx,x-w/2-pad,x+w/2+pad],[a[1],dz,z-d/2-pad,z+d/2+pad]]){if(Math.abs(t)<1e-9){if(o<mn||o>mx){lo=2;break}}else{let u=(mn-o)/t,v=(mx-o)/t;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)break}}if(lo<=hi)return false}
   for(const [x,z,r] of circles){const t=den?clamp(((x-a[0])*dx+(z-a[1])*dz)/den,0,1):0;if(Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)<r+.015)return false}return true};
  if(dist(from,to)<.05)return [from,to];if(clear(from,to))return [from,to];
  const candidates=p=>{let out=[];for(let x=Math.max(minX,Math.floor(p[0])-3);x<=Math.min(maxX,Math.ceil(p[0])+3);x++)for(let z=Math.max(minZ,Math.floor(p[1])-3);z<=Math.min(maxZ,Math.ceil(p[1])+3);z++)if(!blocked(x,z)&&clear(p,[x,z]))out.push(id(x,z));return out.sort((a,b)=>dist(p,point(a))-dist(p,point(b)))};
  const starts=candidates(from),goals=new Set(candidates(to));if(!starts.length||!goals.size)return null;
  let parents=new Int32Array(N);parents.fill(-2);let queue=new Int32Array(N),head=0,tail=0;for(const i of starts){parents[i]=-1;queue[tail++]=i}let end=-1;
  // Half-metre occupancy raster avoids repeatedly scanning every rack during BFS.
  const gw=(maxX-minX)*2+1,gh=(maxZ-minZ)*2+1,grid=new Uint8Array(gw*gh);
  const gindex=(x,z)=>Math.round((z-minZ)*2)*gw+Math.round((x-minX)*2);
  const paint=(xmin,xmax,zmin,zmax,test)=>{let xa=Math.max(0,Math.ceil((xmin-minX)*2)),xb=Math.min(gw-1,Math.floor((xmax-minX)*2)),za=Math.max(0,Math.ceil((zmin-minZ)*2)),zb=Math.min(gh-1,Math.floor((zmax-minZ)*2));for(let iz=za;iz<=zb;iz++)for(let ix=xa;ix<=xb;ix++)if(test(minX+ix*.5,minZ+iz*.5))grid[iz*gw+ix]=1};
  for(const [x,z,w,d] of barriers)paint(x-w/2-pad,x+w/2+pad,z-d/2-pad,z+d/2+pad,()=>true);
  for(const [x,z,r] of circles)paint(x-r,x+r,z-r,z+r,(a,b)=>Math.hypot(a-x,b-z)<r);
  const isBlocked=i=>{const p=point(i);return grid[gindex(...p)]!==0};
  while(head<tail){const i=queue[head++];if(goals.has(i)){end=i;break}const [x,z]=point(i);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<minX||nx>maxX||nz<minZ||nz>maxZ)continue;let j=id(nx,nz);if(parents[j]!==-2||isBlocked(j)||grid[gindex(x+dx*.5,z+dz*.5)])continue;parents[j]=i;queue[tail++]=j}}
  if(end<0)return null;let raw=[];for(let i=end;i>=0;i=parents[i])raw.push(point(i));raw.reverse();raw.unshift(from);raw.push(to);
  // Remove unnecessary turns, only if the entire straight segment remains unobstructed.
  let path=[raw[0]],i=0;while(i<raw.length-1){let far=raw.length-1;while(far>i+1&&!clear(raw[i],raw[far]))far--;if(!clear(raw[i],raw[far]))return null;path.push(raw[far]);i=far}return path;
 }
 requestHelp(){if(this.mode!=='playing'||this.role!=='driver'||!this.job||this.carry||this.secured||this.helper)return false;const j=this.job;
 const trucks=this.npcs.filter(a=>a.kind==='truck'&&!a.returningHome&&!a.loaded).sort((a,b)=>dist([a.x,a.z],j.p)-dist([b.x,b.z],j.p));
 for(const truck of trucks){const opts={ignoreNPC:truck,ignoreJob:j,avoidPlayer:true};for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const pickup=[j.p[0]-Math.sin(angle)*1.64,j.p[1]-Math.cos(angle)*1.64],drop=[j.d[0]-j.side*1.64,j.d[1]];if(this.collision(...pickup,.9)||this.collision(...drop,.9))continue;
 const path=this.planReturnPath([truck.x,truck.z],pickup,false,opts);if(!path)continue;const delivery=this.planReturnPath(pickup,drop,false,opts);if(!delivery)continue;
 this.helper={truck,home:[truck.x,truck.center],job:j,stage:'pickup',path: path.slice(1),target:pickup,pickupAngle:angle,drop,delivery:delivery.slice(1),height:0,held:false,phase:0,wait:0};
 truck.loaded=false;this.post('hint','helperAssigned');return true}}
 this.post('hint','helperUnavailable');return false}
 helperMove(dt,h){const a=h.truck;if(!h.path.length)return true;const goal=h.path[0],d=dist([a.x,a.z],goal),step=Math.min(d,dt*3.7);if(d<.015){h.path.shift();return h.path.length===0}const dx=(goal[0]-a.x)/d,dz=(goal[1]-a.z)/d,nx=a.x+dx*step,nz=a.z+dz*step;
 const blocked=this.npcs.some(n=>n!==a&&dist([nx,nz],[n.x,n.z])<(n.kind==='truck'?2.10:1.30))||dist([nx,nz],[this.viewX,this.viewZ])<1.5;
 if(blocked){a.speed=0;h.wait+=dt;if(h.wait>2){h.wait=0;const r=this.planReturnPath([a.x,a.z],h.target,false,{ignoreNPC:a,ignoreJob:h.job,avoidPlayer:true});if(r)h.path=r.slice(1)}return false}
 h.wait=0;a.x=nx;a.z=nz;a.a=Math.atan2(dx,dz);a.speed=3.7;a.phase+=dt;if(d<=step+.001)h.path.shift();return !h.path.length}
 stepHelper(dt){const h=this.helper;if(!h)return;const a=h.truck;if(h.stage==='pickup'){if(this.helperMove(dt,h)){a.a=h.pickupAngle;a.speed=0;h.stage='lift';h.phase=0}}
 else if(h.stage==='lift'){h.phase+=dt;h.held=true;h.height=Math.min(.40,h.phase*.55);if(h.height>=.40){h.stage='deliver';h.target=h.drop;h.path=h.delivery.slice();h.phase=0}}
 else if(h.stage==='deliver'){if(this.helperMove(dt,h)){a.a=h.job.side*Math.PI/2;a.speed=0;h.stage='place'}}
 else if(h.stage==='place'){const target=h.job.shelf+.16;h.height=Math.min(target,h.height+dt*.95);if(h.height>=target){h.phase+=dt;if(h.phase>.65)this.finishHelper(h)}}}
 finishHelper(h){if(this.helper!==h||this.job!==h.job)return;const j=h.job,a=h.truck;
 this.completed.push({p:[...j.d],y:j.shelf,slot:j.slot,rack:j.rack,type:'delivered',rot:a.a,damage:j.damage,by:'team'});this.teamDone++;this.score+=100+Math.max(0,Math.floor(this.free?0:this.time/12));this.index++;a.loaded=false;this.helper=null;const opts={ignoreNPC:a,avoidPlayer:true};const route=this.planReturnPath([a.x,a.z],h.home,false,opts);a.returningHome={truck:a,job:null,target:h.home,path:route?route.slice(1):[],wait:0};this.post('delivery','helperDelivered');
 if(this.index===this.jobs.length){if(this.free){this.index=0;this.completed=[];this.jobs=makeJobs(levels[(Math.floor(this.elapsed/10))%levels.length].jobs)}else{this.mode='won';this.score+=Math.round(this.health*2+this.time);this.post('won','won')}}}
 stepSupervisor(dt){if(this.role==='monitor')return;const m=this.supervisor;m.t+=dt;if(m.t<5)return;m.t=0;m.cycle++;let zone=zoneCenters.reduce((best,c,i)=>Math.abs(c-this.viewZ)<Math.abs(zoneCenters[best]-this.viewZ)?i:best,0);m.camera=m.cycle%3===0?(m.camera+1)%4:zone}
 makeWorkerTasks(level){const dir=level%2?-1:1;this.workerIndex=0;this.heldCrates=[];this.workerCrates=[];this.workerTasks=Array.from({length:6},(_,i)=>({p:[(i%2?1:-1)*5.4,this.z+dir*(13+i*13)],type:i%2===0?'crates':'check',label:(i%2===0?'BOX-':'CHK-')+String(i+1).padStart(2,'0')}));
 for(let i=0;i<this.workerTasks.length;i++){const task=this.workerTasks[i];if(task.type!=='crates')continue;const src=i===0?[-2,this.z+dir*3.5]:[this.workerTasks[i-1].p[0]*.78,this.workerTasks[i-1].p[1]+dir*2.1];for(let k=0;k<2;k++)this.workerCrates.push({id:'C-'+i+'-'+k,task:i,p:[src[0]+(k? .48:-.48),src[1]],state:'floor'})}}
 get workerGoal(){return this.workerTasks[this.workerIndex]||null}
 get workerPickup(){const boxes=this.workerCrates.filter(c=>c.task===this.workerIndex&&c.state==='floor');return boxes.sort((a,b)=>dist([this.walkX,this.walkZ],a.p)-dist([this.walkX,this.walkZ],b.p))[0]||null}
 get collectingCrates(){return this.workerGoal?.type==='crates'&&this.heldCrates.length<2}
 get inspectReady(){if(!this.workerGoal)return false;if(this.collectingCrates)return !!this.workerPickup&&dist([this.walkX,this.walkZ],this.workerPickup.p)<1.55;return dist([this.walkX,this.walkZ],this.workerGoal.p)<1.6}
 dropWorkerCrate(){if(this.role!=='worker'||!this.heldCrates.length||this.mode!=='playing')return false;const box=this.heldCrates.at(-1);for(const d of [1.1,1.5,2.0]){const x=this.walkX+Math.sin(this.walkAngle)*d,z=this.walkZ+Math.cos(this.walkAngle)*d;if(!this.collision(x,z,.35)&&!this.workerCrates.some(c=>c!==box&&c.state!=='held'&&dist([x,z],c.p)<.55)){box.p=[x,z];box.state='floor';this.heldCrates.pop();this.post('hint','crateDropped');return true}}return false}
 inspect(){if(!this.inspectReady){this.post('hint',this.collectingCrates?'crateApproach':'workerApproach');return false}
 if(this.collectingCrates){const c=this.workerPickup;c.state='held';this.heldCrates.push(c);this.post('hint','cratePicked');return true}
 const task=this.workerGoal;if(task.type==='crates'){for(const [i,c] of this.heldCrates.entries()){c.state='delivered';c.p=[task.p[0]+(i?.45:-.45),task.p[1]]}this.heldCrates=[];this.score+=90;this.post('delivery','cratesDelivered')}else{this.score+=70;this.post('delivery','workerChecked')}
 this.workerIndex++;if(this.workerIndex===this.workerTasks.length){if(this.free)this.makeWorkerTasks(this.level);else{this.mode='won';this.post('won','won')}}return true}
 get viewX(){return this.role==='monitor'&&this.monitorSeated?5.7:this.onFoot?this.walkX:this.x}
 get viewZ(){return this.role==='monitor'&&this.monitorSeated?(this.monitorZone<0?-168:zoneCenters[this.monitorZone]):this.onFoot?this.walkZ:this.z}
 get viewAngle(){return this.onFoot?this.walkAngle:this.angle}
 get boardDistance(){return dist([this.walkX,this.walkZ],[this.x,this.z])}
 get canBoard(){return this.onFoot&&this.boardDistance<=2.4}
 walkBlocked(x,z){if(this.role!=='monitor'&&dist([x,z],[5.7,-166.9])<.62)return true;if(this.npcNear(x,z,.32)||this.collision(x,z,.32)||(this.role==='driver'&&dist([x,z],[this.x,this.z])<1.13))return true;const ground=[...this.jobs.slice(this.index+((this.carry||this.secured||this.helper?.held)?1:0)),...this.completed.filter(j=>!j.rack)];const p=this.loadPose();return ground.some(j=>dist([x,z],j.p)<.83)||!!(p&&p.y<1.6&&dist([x,z],[p.x,p.z])<.9)}
 toggleWalk(){if(this.role!=='driver'||this.mode!=='playing')return false;if(this.onFoot){if(!this.canBoard){this.post('hint','walkBack');return false}this.onFoot=false;this.walkSpeed=0;this.v=0;this.post('hint','boarded');return true}
 if(Math.abs(this.v)>.15){this.post('hint','stopToWalk');return false}
 const si=Math.sin(this.angle),co=Math.cos(this.angle),candidates=[[1.55,-.25],[-1.55,-.25],[1.7,-.9],[-1.7,-.9],[0,-1.7]];
 for(const [a,b] of candidates){const x=this.x+co*a+si*b,z=this.z-si*a+co*b;if(!this.walkBlocked(x,z)){this.onFoot=true;this.v=0;this.walkX=x;this.walkZ=z;this.walkAngle=this.angle;this.walkSpeed=0;this.post('hint','walkOut');return true}}
 this.post('hint','noExit');return false}
 stepWalk(dt,input){const turn=(input.left?1:0)-(input.right?1:0);this.walkAngle+=turn*dt*2.35;const drive=(input.forward?1:0)-(input.back?1:0),v=drive*(input.brake?2.8:1.65),dx=Math.sin(this.walkAngle)*v*dt,dz=Math.cos(this.walkAngle)*v*dt;let moved=0;if(!this.walkBlocked(this.walkX+dx,this.walkZ)){this.walkX+=dx;moved+=Math.abs(dx)}if(!this.walkBlocked(this.walkX,this.walkZ+dz)){this.walkZ+=dz;moved+=Math.abs(dz)}this.walkSpeed=moved>.001?Math.abs(v):0;this.walkPhase+=moved*5.5;}
 get job(){return this.jobs[this.index]||null}
 get fork(){return [this.x+Math.sin(this.angle)*1.62,this.z+Math.cos(this.angle)*1.62]}
 local(p){const dx=p[0]-this.x,dz=p[1]-this.z,si=Math.sin(this.angle),co=Math.cos(this.angle);return {side:dx*co-dz*si,forward:dx*si+dz*co}}
 loadPose(){if(!this.offset)return null;const si=Math.sin(this.angle),co=Math.cos(this.angle),o=this.offset;return {x:this.x+co*o.side+si*o.forward,z:this.z-si*o.side+co*o.forward,y:Math.max(0,this.height-.16),rot:this.angle+o.rot}}
 get goal(){if(this.role==='monitor')return this.monitorSeated?null:[5.7,-166.7];if(this.role==='worker')return (this.collectingCrates?this.workerPickup?.p:this.workerGoal?.p)||null;return this.job?(this.carry?this.job.d:this.job.p):null}
 get aligned(){if(!this.job||this.carry||this.secured)return false;const d=this.local(this.job.p);return Math.abs(d.side)<.57&&d.forward>1.12&&d.forward<2.25}
 get faceShelf(){return !!this.job&&Math.sin(this.angle)*this.job.side>.86}
 get inBay(){if(!this.carry||!this.job||!this.faceShelf)return false;const p=this.loadPose();return !!p&&dist([p.x,p.z],this.job.d)<.82}
 get shelfHeightOK(){return this.job&&Math.abs((this.loadPose()?.y??0)-this.job.shelf)<=.14}
 get targetHeight(){return this.job?this.job.shelf+.16:0}
 get shelfClose(){if(!this.carry||!this.job)return false;const p=this.loadPose();return !!p&&dist([p.x,p.z],this.job.d)<4.0}
 get ready(){if(this.role==='monitor')return this.monitorSeated||dist([this.walkX,this.walkZ],[5.7,-166.7])<1.45;if(this.role==='worker')return this.inspectReady;if(this.onFoot)return this.canBoard;if(this.helper)return false;if(!this.job||Math.abs(this.v)>.8)return false;if(this.carry)return this.inBay&&this.shelfHeightOK;if(this.secured)return false;return this.aligned&&this.height<=.12}
 get hint(){if(this.role==='monitor')return this.monitorSeated?'monitorInfo':this.ready?'deskReady':'deskApproach';if(this.role==='worker'){if(this.collectingCrates)return this.inspectReady?'crateReady':'crateApproach';if(this.workerGoal?.type==='crates')return this.inspectReady?'crateDeliverReady':'crateDeliverApproach';return this.inspectReady?'workerReady':'workerApproach'}if(this.onFoot)return this.canBoard?'walkBoard':'walkExplore';if(this.helper)return 'helperWorking';if(this.secured&&!this.carry)return 'raiseLoad';if(this.carry){if(this.shelfClose){if(!this.shelfHeightOK)return (this.loadPose()?.y??0)<this.job.shelf?'raiseShelf':'lowerShelf';if(this.inBay)return 'releaseShelf';return 'alignShelf'}if(this.height<.21)return 'raiseMove';return 'drop'}if(this.aligned&&this.height>.12)return 'lowerFork';if(this.ready)return 'readyPick';return 'alignFork'}
 post(type,msg){if(type==='delivery'&&this.role!=='monitor')this.supervisor.checked++;this.messages.push({type,msg})}
 action(){if(this.mode!=='playing')return false;if(this.role==='monitor'){if(this.monitorSeated){this.monitorSeated=false;this.monitorZone=-1;this.onFoot=true;this.walkX=5.7;this.walkZ=-166.0;this.walkAngle=0;this.post('hint','deskStand');return true}if(!this.ready){this.post('hint','deskApproach');return false}this.monitorSeated=true;this.onFoot=false;this.monitorZone=-1;this.walkSpeed=0;this.post('hint','deskSit');return true}if(this.role==='worker')return this.inspect();if(this.onFoot)return this.toggleWalk();if(this.helper){this.post('hint','helperWorking');return false}if(!this.job)return false;
 if(this.secured&&!this.carry){this.post('hint','raiseLoad');return false;}
 if(!this.ready){this.post('hint',this.hint);return false;}
 if(!this.carry){const l=this.local(this.job.p);this.secured=true;this.offset={...l,rot:(this.job.rot||0)-this.angle};this.v=0;this.post('engage','engaged');return true;}
 const p=this.loadPose();this.completed.push({p:[p.x,p.z],y:this.job.shelf,slot:this.job.slot,rack:this.job.rack,type:'delivered',rot:p.rot,damage:this.job.damage});this.carry=false;this.secured=false;this.offset=null;this.v=0;this.score+=100+Math.max(0,Math.floor(this.free?0:this.time/12));this.index++;this.post('delivery','delivered');
 if(this.index===this.jobs.length){if(this.free){this.index=0;this.completed=[];this.jobs=makeJobs(levels[(Math.floor(this.elapsed/10))%levels.length].jobs);}else{this.mode='won';this.score+=Math.round(this.health*2+this.time);this.post('won','won');}}
 return true;
 }
 collision(nx,nz,rad=.68+(this.carry?.22:0),ignoreRack=null){if(nx<-bounds.x+rad||nx>bounds.x-rad||nz<-bounds.z+rad||nz>bounds.z-rad)return 'wall';return barriers.some(([x,z,w,d,id])=>(!ignoreRack||id!==ignoreRack)&&Math.abs(nx-x)<w/2+rad&&Math.abs(nz-z)<d/2+rad)?'rack':null;}
 cargoContact(nx,nz){if(Math.abs(this.v)<.04)return null;let fx=Math.sin(this.angle),fz=Math.cos(this.angle),front=[nx+fx*1.62,nz+fz*1.62],loads=[...this.jobs.slice(this.index+((this.carry||this.secured||this.helper?.held)?1:0)),...this.completed.filter(j=>!j.rack)];let p=loads.find(j=>dist([nx,nz],j.p)<1.18||(this.v>2.4&&dist(front,j.p)<.67&&this.height<.38));return p||null;}
 bumpCargo(p,nx,nz){if(this.helper&&p===this.job){this.v=0;return}let dx=p.p[0]-nx,dz=p.p[1]-nz,d=Math.hypot(dx,dz)||1;const push=Math.min(.72,.18+Math.abs(this.v)*.13),tx=p.p[0]+dx/d*push,tz=p.p[1]+dz/d*push;
 let shifted=false;if(!this.collision(tx,tz,.67)&&![...this.jobs.slice(this.index+((this.carry||this.secured||this.helper?.held)?1:0)),...this.completed.filter(j=>!j.rack)].some(j=>j!==p&&dist([tx,tz],j.p)<1.1)){p.p=[tx,tz];p.rot=(p.rot||0)+.12*Math.sign(dx||1);shifted=true}
 this.v*=.3;
 if(this.cargoCool<=0){this.cargoCool=.75;p.damage=Math.min(3,(p.damage||0)+1);this.cargoHits++;this.health=Math.max(0,this.health-3);this.score=Math.max(0,this.score-5);this.post('cargo',shifted?'cartonhit':'cartonblocked');if(this.health===0&&!this.free){this.mode='lost';this.post('lost','damage');}}
 }
 step(dt,input){if(this.mode!=='playing')return;dt=clamp(dt,0,.06);this.elapsed+=dt;this.cool=Math.max(0,this.cool-dt);this.cargoCool=Math.max(0,this.cargoCool-dt);this.shelfCool=Math.max(0,this.shelfCool-dt);if(!this.free){this.time=Math.max(0,this.time-dt);if(this.time===0){this.mode='lost';this.post('lost','timeup');return;}}
 if(!this.onlineMode){this.stepNPC(dt);this.stepHelper(dt)}this.stepSupervisor(dt);if(this.mode!=='playing'||this.role==='monitor'&&this.monitorSeated)return;
 if(this.onFoot){this.stepWalk(dt,input);return;}
 const lift=(input.up?1:0)-(input.down?1:0),oldHeight=this.height;this.height=clamp(this.height+lift*dt*.95,0,3.65);
 if(this.carry&&this.shelfClose&&lift&&((oldHeight<=this.targetHeight&&this.height>=this.targetHeight)||(oldHeight>=this.targetHeight&&this.height<=this.targetHeight)))this.height=this.targetHeight;
 if(this.secured&&!this.carry&&this.height>=.18){this.carry=true;this.post('pickup','picked');}
 if(this.secured&&!this.carry&&input.back){this.secured=false;this.offset=null;this.post('hint','disengaged');}
 let drive=(input.forward?1:0)-(input.back?1:0);if((this.secured&&!this.carry)||(this.carry&&this.height<.21))drive=0;
 const buttons=(input.left?1:0)-(input.right?1:0),turn=buttons||clamp(Number(input.steer)||0,-1,1);
 let limit=clamp(Number(this.speedLimit)||15,15,100)/3.6,max=this.carry?limit*.78:limit,assist=false;if(!this.carry&&!this.secured&&this.job&&drive>0&&!turn){const d=this.local(this.job.p);if(Math.abs(d.side)<.62&&d.forward>1&&d.forward<5.5){assist=true;max=d.forward<=1.64?0:Math.min(max,Math.max(.6,(d.forward-1.64)*.85));}}if(this.carry&&drive>0&&!turn&&this.faceShelf&&this.shelfClose){const p=this.loadPose(),d=this.local(this.job.d),f=this.offset?.forward||1.62;const travel=d.forward-f;if(Math.abs(p.z-this.job.d[1])<.64&&travel>-.35&&travel<3){assist=true;max=travel<=.04?0:Math.min(max,Math.max(.45,travel*.85));}}const desired=input.brake?0:drive*(drive===-1?2.2:Math.min(max,turn?Math.max(2.8,limit*.26):max));
 const a=assist?12:input.brake?Math.max(7.2,limit*.55):drive?2.8+Math.max(0,limit-4.2)*.12:3.5;this.v+=(clamp(desired-this.v,-a*dt,a*dt));if(Math.abs(this.v)<.035)this.v=0;
 if(turn&&Math.abs(this.v)>.05)this.angle+=turn*Math.sign(this.v)*Math.min(1.5,Math.abs(this.v)*.68)*dt;
 const steps=Math.max(1,Math.ceil(Math.abs(this.v*dt)/.18));for(let i=0;i<steps;i++){let nx=this.x+Math.sin(this.angle)*this.v*dt/steps,nz=this.z+Math.cos(this.angle)*this.v*dt/steps;
 if(Math.abs(this.v)>.04&&this.npcNear(nx,nz,.85)){this.v=0;return;}
 let hard=Math.abs(this.v)>.04?this.collision(nx,nz):null;if(!hard&&this.carry&&Math.abs(this.v)>.04){const p=this.loadPose();if(p){const px=p.x+(nx-this.x),pz=p.z+(nz-this.z),near=this.faceShelf&&Math.abs(pz-this.job.d[1])<.66&&Math.abs(px-this.job.d[0])<1.85;hard=this.collision(px,pz,.64,near&&this.shelfHeightOK?this.job.rack:null);if(hard==='rack'&&near&&!this.shelfHeightOK&&this.collision(px,pz,.64,this.job.rack)===null)hard='height';}}if(hard==='height'){this.v=0;if(this.shelfCool<=0){this.shelfCool=.8;this.post('hint',(this.loadPose()?.y??0)<this.job.shelf?'raiseShelf':'lowerShelf')}}else if(hard){this.v=0;if(this.cool<=0){this.cool=1;this.health=Math.max(0,this.health-8);this.score=Math.max(0,this.score-15);this.hits++;this.post('hit',hard==='wall'?'wallhit':'rackhit');if(this.health===0&&!this.free){this.mode='lost';this.post('lost','damage');}}}else{const cargo=this.cargoContact(nx,nz);if(cargo){this.bumpCargo(cargo,nx,nz);}else{this.x=nx;this.z=nz;}}if(Math.abs(this.v)<.04)break;}
 
 }
}
root.WarehouseSim={Sim,levels,barriers,dist,bounds,rackCenters,rackX,guards,receivingRacks,slots,shelfHeights,storageRacks,zoneCenters,rackRows};if(typeof module!=='undefined')module.exports=root.WarehouseSim;
})(typeof window!=='undefined'?window:globalThis);
