/* Private multiplayer rooms: movement and AI colleagues shared between devices. */
(function(){
 const $t=id=>document.getElementById(id), state={socket:null,id:null,code:'',slot:0,connected:false,peers:new Map(),npcTargets:null,lastSend:0,lastTick:0,helpPending:false};
 const words={ar:{online:'العب أونلاين',title:'البحث عن منافس',desc:'يتم اختيار لاعب حقيقي متاح عشوائيًا. تبدأ جولة مدتها 5 دقائق عند العثور عليه.',name:'اسم اللاعب (اختياري)',create:'إعادة البحث',join:'دخول غرفة',code:'رمز الغرفة',close:'إلغاء',waiting:'جاري الاتصال بخادم اللعبة…',searching:'جاري البحث عن لاعب حقيقي…',active:'نشطون الآن',queued:'ينتظرون المنافسة',selectRole:'اختر سائق الرافعة أو عامل المستودع أولًا.',round:'الجولة',victory:'لقد فزت بالجولة!',defeat:'فاز المنافس بالجولة',draw:'تعادل',opponentLeft:'غادر المنافس المباراة',newRound:'جولة جديدة',home:'القائمة الرئيسية',opponent:'المنافس',roundTime:'الوقت المتبقي',missing:'الغرفة غير موجودة أو انتهت.',full:'الغرفة ممتلئة (30 لاعبًا).',competition:'المنافسة',leaderboard:'النتائج',boxes:'صندوق',accidents:'حادث',energy:'طاقة',mapFriends:'اللاعبون الحقيقيون',mapOutside:'خارج نطاق الخريطة',busy:'الخادم مشغول. حاول لاحقًا.',failed:'تعذّر الاتصال. حاول مرة أخرى.',lost:'انقطع الاتصال بالمباراة',copy:'نسخ الرمز',copied:'تم النسخ',players:'اللاعبون',leave:'مغادرة الجولة',you:'أنت',friend:'صديقك',speed:'السرعة القصوى',km:'كم/س'},en:{online:'Play online',title:'Finding an opponent',desc:'A random available real player will be matched with you for a five-minute round.',name:'Player name (optional)',create:'Search again',join:'Join room',code:'Room code',close:'Cancel',waiting:'Connecting to game server…',searching:'Finding a real player…',active:'Active now',queued:'Waiting to play',selectRole:'Choose forklift driver or warehouse worker first.',round:'Round',victory:'You won!',defeat:'Opponent won the round',draw:'Draw',opponentLeft:'Opponent left the match',newRound:'New round',home:'Main menu',opponent:'Opponent',roundTime:'Time remaining',missing:'Room not found or expired.',full:'Room is full (30 players).',competition:'Competition',leaderboard:'Leaderboard',boxes:'boxes',accidents:'accidents',energy:'energy',mapFriends:'Real players',mapOutside:'Outside map range',busy:'Server busy. Try again later.',failed:'Could not connect. Try again.',lost:'Match connection lost',copy:'Copy code',copied:'Copied',players:'Players',leave:'Leave match',you:'You',friend:'Friend',speed:'Maximum speed',km:'km/h'}};
 const t=k=>(words[lang]||words.en)[k]||k;
 function translateOnline(){for(const el of document.querySelectorAll('[data-online]'))el.textContent=t(el.dataset.online);$t('roomName').placeholder=t('name');$t('joinCode').placeholder=t('code');$t('speedLimitValue').textContent=String(Math.round(sim.speedLimit||15))+' '+t('km');if(state.connected)updateBadge()}
 function updateBadge(){const names=[...state.peers.values()].slice(0,1).map(p=>p.name).join(' · ');const left=Math.max(0,Math.ceil(state.roundRemaining||0));
 $t('onlineRoomCode').textContent=state.match?t('roundTime')+' '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):state.code;
 $t('onlineCount').textContent=(state.connected?t('players')+': '+(state.peers.size+1)+(state.match?'/2':'/30'):t('lost'))+(names?' · '+names:'');drawScores()}
 function socketUrl(){if(location.hostname==='localhost'||location.hostname==='127.0.0.1'||location.hostname.includes('warehouse-simulator-online'))return (location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws';return 'wss://warehouse-simulator-online.onrender.com/ws'}
 const send=m=>{const ws=state.socket;if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m))};
 function disconnect(){let ws=state.socket;state.socket=null;state.connected=false;state.match=false;state.matchEnded=false;state.id=null;state.code='';state.roundRemaining=0;state.peers.clear();state.npcTargets=null;state.helpPending=false;sim.onlineMode=false;sim.onlinePlayers=[];sim.helper=null;$t('onlineBadge').classList.add('hidden');$t('onlineFriendLabel').classList.add('hidden');if(ws){try{ws.close(1000,'Leave room')}catch{}}}
 function fail(key){$t('roomMessage').textContent=t(key);$t('createRoom').disabled=false;$t('createRoom').classList.remove('hidden');$t('joinRoom').disabled=false}
 function connect(type='match'){if(type==='match'&&selectedRole==='monitor'){fail('selectRole');return}let code=$t('joinCode').value.trim().toUpperCase();if(type==='join'&&!/^[A-F0-9]{6}$/.test(code)){fail('missing');return}
 const prior=state.socket;if(prior){state.socket=null;prior.close()}$t('createRoom').classList.add('hidden');$t('createRoom').disabled=$t('joinRoom').disabled=true;$t('roomMessage').textContent=t('waiting');
 let ws;try{ws=new WebSocket(socketUrl())}catch{fail('failed');return}state.socket=ws;
 let timeout=setTimeout(()=>{if(state.socket===ws&&!state.connected){state.socket=null;ws.close();fail('failed')}},65000);
 ws.addEventListener('open',()=>{if(state.socket!==ws)return;send({type,code,role:selectedRole,name:$t('roomName').value})});
 ws.addEventListener('message',ev=>{if(state.socket!==ws)return;let m;try{m=JSON.parse(ev.data)}catch{return}
 if(m.type==='searching'){clearTimeout(timeout);$t('roomMessage').textContent=t('searching')+'\n'+t('active')+': '+m.active+' · '+t('queued')+': '+m.waiting;return}
 if(m.type==='welcome'){clearTimeout(timeout);state.connected=true;state.match=!!m.match;state.matchEnded=false;state.roundRemaining=m.roundRemaining||0;state.code=m.code;state.id=m.id;state.slot=m.slot;state.peers.clear();state.npcTargets=null;state.firstWorld=false;state.seq=0;state.scores=[];state.scoreSig='';$t('roomModal').classList.add('hidden');$t('createRoom').disabled=$t('joinRoom').disabled=false;
  start(m.slot%3===0?0:2,true);sim.onlineMode=true;sim.onlinePlayers=[];sim.x=m.state.x;sim.z=m.state.z;sim.angle=m.state.a;sim.walkX=m.state.wx;sim.walkZ=m.state.wz;sim.walkAngle=m.state.wa;
  if(sim.role==='driver'&&sim.jobs[0])sim.jobs[0].p=[m.state.x,Math.min(-136,m.state.z+4.8)];
  if(sim.role==='worker'){sim.makeWorkerTasks(sim.level);if(m.slot)for(const c of sim.workerCrates)c.p[0]+=3}
  cameraMode=0;camPos=null;$t('onlineBadge').classList.remove('hidden');updateBadge();sendState();updateHUD()
 }else if(m.type==='matchEnd'){endMatch(m)}else if(m.type==='error'){clearTimeout(timeout);state.socket=null;ws.close();fail(m.reason)}
 else if(m.type==='world'&&state.connected&&!state.matchEnded){world(m)}
 else if(m.type==='energy'){sim.health=Math.min(100,Math.max(0,m.value));updateHUD()}
 else if(m.type==='helpError'){state.helpPending=false;notify('helperUnavailable');updateHUD()}
 else if(m.type==='helpDone'){state.helpPending=false;const j=sim.job;if(j&&m.index===sim.index&&!sim.carry){sim.completed.push({p:[...j.d],y:j.shelf,slot:j.slot,rack:j.rack,type:'delivered',rot:j.side*Math.PI/2,damage:j.damage,by:'team'});sim.index++;sim.score+=100;if(sim.index>=sim.jobs.length){sim.index=0;sim.completed=[];sim.jobs=levels[sim.level].jobs.map(j=>({...j,p:[...j.p],d:[...j.d],rot:0,damage:0}));sim.jobs[0].p[0]=state.slot%2?3:-3}sim.helper=null;notify('helperDelivered');celebrate();updateHUD()}}
 });
 ws.addEventListener('error',()=>{if(!state.connected&&state.socket===ws)fail('failed')});
 ws.addEventListener('close',()=>{clearTimeout(timeout);if(state.socket!==ws)return;state.socket=null;if(state.connected){state.connected=false;if(state.match&&!state.matchEnded){release();sim.mode='paused';$t('menu').classList.add('hidden');showRoundResult({reason:'connection-lost',winner:null,scores:state.scores||[]})}state.peers.clear();sim.onlinePlayers=[];sim.helper=null;state.helpPending=false;updateBadge()}else fail('failed')})
 }
 function world(m){if(Number.isFinite(m.roundRemaining))state.roundRemaining=m.roundRemaining;state.scores=(m.players||[]).map(p=>({id:p.id,name:p.name,boxes:p.boxes||0,accidents:p.accidents||0,energy:p.energy??100}));const ids=new Set();for(const p of m.players||[]){if(p.id===state.id)continue;ids.add(p.id);let old=state.peers.get(p.id);if(!old){old={...p,target:p};state.peers.set(p.id,old)}else{old.target=p;old.name=p.name;old.role=p.role;old.onFoot=p.onFoot;old.carry=p.carry;old.held=p.held;old.monitorSeated=p.monitorSeated}}
 for(const id of state.peers.keys())if(!ids.has(id))state.peers.delete(id);
 if(m.npcs?.length===sim.npcs.length){state.npcTargets=m.npcs;if(!state.firstWorld){state.firstWorld=true;for(let i=0;i<sim.npcs.length;i++){const a=sim.npcs[i],v=m.npcs[i];[a.x,a.z,a.a,a.speed,a.loaded,a.walkPhase,a.walkBlend,a.lift,a.phase]=v;a.loaded=!!a.loaded}}}
 sim.teamDone=m.teamDone||0;
 if(m.helper?.owner===state.id){const truck=sim.npcs.find(a=>a.id===m.helper.truck);if(truck)sim.helper={truck,held:m.helper.held,height:m.helper.height};state.helpPending=false}else sim.helper=null;
 state.roomHelper=m.helper;updateBadge()
 }
 function sendState(){if(!state.connected||state.matchEnded)return;const a=animationPose();send({type:'state',state:{x:sim.x,z:sim.z,a:sim.angle,onFoot:sim.onFoot||!!a,wx:a?a.x:sim.walkX,wz:a?a.z:sim.walkZ,wa:a?sim.angle:sim.walkAngle,walkPhase:sim.walkPhase,walkSpeed:sim.walkSpeed,v:sim.v,height:sim.height,held:sim.heldCrates.length,carry:sim.carry,monitorSeated:sim.monitorSeated}})}
 function lerp(a,b,k){return a+(b-a)*k}
 function angle(a,b,k){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k}
 function tick(now){if(!sim.onlineMode)return;const dt=Math.min(.1,Math.max(.001,((now-state.lastTick)||16)/1000));state.lastTick=now;const k=Math.min(1,dt*14);
 if(state.npcTargets)for(let i=0;i<sim.npcs.length;i++){const a=sim.npcs[i],v=state.npcTargets[i];a.x=lerp(a.x,v[0],k);a.z=lerp(a.z,v[1],k);a.a=angle(a.a,v[2],k);a.speed=lerp(a.speed||0,v[3],k);a.loaded=!!v[4];a.walkPhase=lerp(a.walkPhase||0,v[5],k);a.walkBlend=lerp(a.walkBlend||0,v[6],k);a.lift=lerp(a.lift||0,v[7],k);a.phase=v[8]}
 const blockers=[];for(const p of state.peers.values()){const q=p.target;for(const f of ['x','z','wx','wz','walkPhase','walkSpeed','v','height'])p[f]=lerp(p[f],q[f],k);p.a=angle(p.a,q.a,k);p.wa=angle(p.wa,q.wa,k);
 if(p.role==='driver')blockers.push({kind:'truck',x:p.x,z:p.z});if(p.onFoot)blockers.push({kind:'worker',x:p.wx,z:p.wz})}sim.onlinePlayers=blockers;
 if(now-state.lastSend>=85){state.lastSend=now;sendState()}
 }
 function drawPeers(proj){let shown=null;for(const p of state.peers.values()){
  const x=p.onFoot?p.wx:p.x,z=p.onFoot?p.wz:p.z,heading=p.onFoot?p.wa:p.a;const distance=camPos?Math.hypot(x-camPos[0],z-camPos[2]):1e6;
  if(distance>55)continue;
  if(p.role==='driver'){
   const root=transform(p.x,0,p.z,p.a),far=distance>qualityConfig[quality].detail;
   draw(p.onFoot?emptyTruck:far?farTruckMesh:truck,root);if(!far)drawVehicleWheels(root,p.walkPhase+p.v*.2);if(p.height>1.35)draw(mastExtend,transform(p.x,p.height-1.35,p.z,p.a));draw(far?oldForks:forks,transform(p.x,p.height,p.z,p.a));if(p.carry)drawStage1CPallet(mul(root,transform(0,Math.max(0,p.height-.16),1.64)))
  }
  if(p.role==='monitor'&&p.monitorSeated){const pose=transform(5.7,0,-166.9,Math.PI);draw(supervisorBodyMesh,pose);draw(supervisorHeadMesh,mul(pose,transform(0,1.18,0)))}
  if(p.onFoot&&!p.monitorSeated){const root=transform(p.wx,0,p.wz,p.wa),walk=realWalkPose(p.walkPhase,p.walkSpeed),holding=p.held>0;
   if(threeEngine?.realWorkerReady&&quality>=1)draw(holding&&threeEngine.realCarryReady?realCarryMarkers[carryPose(p.walkPhase,p.walkSpeed)]:p.role==='monitor'&&threeEngine.realMonitorReady?realMonitorMarkers[walk]:realWorkerMarkers[walk],root);
   else {draw(npcPersonVariants[1],root);for(const sign of [-1,1]){draw(npcLegVariants[1],mul(root,pitchTransform(sign*.105,.96,0,sign*Math.sin(p.walkPhase)*.42)));draw(npcArmVariants[1],mul(root,pitchTransform(sign*.24,1.49,0,holding?-.88:-sign*Math.sin(p.walkPhase)*.32)))}}for(let i=0;i<p.held;i++)draw(workerBoxMesh,mul(root,transform(0,.70+i*.43,.43)))
  }
  const y=p.onFoot?2.1:2.95,m=proj,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(w>0&&Math.abs(cx/w)<.97&&Math.abs(cy/w)<.95&&(!shown||distance<shown.distance))shown={p,distance,left:(cx/w+1)*50,top:(1-cy/w)*50}
 }const label=$t('onlineFriendLabel');label.classList.toggle('hidden',!shown);if(shown){label.textContent=shown.p.name;label.style.left=shown.left+'%';label.style.top=shown.top+'%'}}
 function onGameEvent(ev){if(!state.connected||state.matchEnded)return;let kind=null;if(ev.type==='delivery'&&['delivered','cratesDelivered'].includes(ev.msg))kind='delivery';if(ev.type==='hit'||ev.type==='cargo')kind='accident';if(!kind)return;send({type:'event',kind,seq:++state.seq})}
 function drawScores(){if(!state.scores)return;const sig=JSON.stringify(state.scores.map(p=>[p.id,p.boxes,p.accidents,p.energy]))+lang;const open=!$t('leaderModal').classList.contains('hidden');if(sig===state.scoreSig&&!open)return;state.scoreSig=sig;let score=[...state.scores].sort((a,b)=>b.boxes-a.boxes||a.accidents-b.accidents||b.energy-a.energy);const show=(el,entries)=>{el.replaceChildren();entries.forEach((p,i)=>{let row=document.createElement('div');row.textContent=(score.indexOf(p)+1)+'. '+p.name+(p.id===state.id?' ('+t('you')+')':'')+' · '+p.boxes+' '+t('boxes')+' · '+p.accidents+' '+t('accidents')+' · '+p.energy+'%';el.append(row)})};show($t('onlineBoard'),score.slice(0,3));if(!$t('leaderModal').classList.contains('hidden'))show($t('leaderList'),score)}
 function requestHelp(){if(!state.connected||state.helpPending||sim.helper||!sim.job||sim.carry||sim.secured){notify('helperUnavailable');return}state.helpPending=true;const j=sim.job;send({type:'help',index:sim.index,job:{p:j.p,d:j.d,shelf:j.shelf,side:j.side,rack:j.rack,slot:j.slot,damage:j.damage}});setTimeout(()=>{if(state.helpPending){state.helpPending=false;notify('helperUnavailable')}},25000)}
 function playerColor(slot){return slot===0?'#ffd338':slot===1?'#ff525b':'hsl('+Math.round((slot*137.508+150)%360)+' 88% 65%)'}
function drawMapPeers(ctx,xy){
 if(!state.connected)return;
 const w=ctx.canvas.width,h=ctx.canvas.height,big=w>250,rect=ctx.canvas.getBoundingClientRect?.(),scale=big&&rect?Math.max(.22,Math.min(1,rect.width/w,rect.height/h)):1,r=big?Math.min(14,Math.max(6,4.5/scale)):3.5,pad=Math.max(14,r+3),fontSize=big?Math.round(11/scale):9,labels=[],positions=[];
 ctx.save();ctx.font='bold '+fontSize+'px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';ctx.lineJoin='round';
 const [sx,sy]=xy(sim.viewX,sim.viewZ),selfColor=playerColor(state.slot),sr=big?Math.max(11,5.4/scale):9;
 if(sx>=8&&sx<=w-8&&sy>=8&&sy<=h-8){ctx.lineWidth=big?4:3;ctx.strokeStyle='#102631';ctx.beginPath();ctx.arc(sx,sy,sr+1.5,0,Math.PI*2);ctx.stroke();ctx.lineWidth=big?3:2;ctx.strokeStyle=selfColor;ctx.beginPath();ctx.arc(sx,sy,sr,0,Math.PI*2);ctx.stroke()}
 for(const p of state.peers.values()){
  const [rx,rz]=xy(p.role==='monitor'&&p.monitorSeated?5.7:p.onFoot?p.wx:p.x,p.role==='monitor'&&p.monitorSeated?-166.9:p.onFoot?p.wz:p.z),x=Math.max(pad,Math.min(w-pad,rx)),y=Math.max(pad,Math.min(h-pad,rz)),outside=x!==rx||y!==rz;
  positions.push({x,y,p,outside});
  ctx.strokeStyle='#0b2530';ctx.fillStyle=playerColor(p.slot);ctx.lineWidth=big?2:1.8;
  if(outside){const a=Math.atan2(rz-y,rx-x),size=big?Math.max(9,r+3):5;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*size,y+Math.sin(a)*size);ctx.lineTo(x+Math.cos(a+2.45)*size,y+Math.sin(a+2.45)*size);ctx.lineTo(x+Math.cos(a-2.45)*size,y+Math.sin(a-2.45)*size);ctx.closePath()}
  else{ctx.beginPath();ctx.arc(x,y,r+1.5,0,Math.PI*2)}
  ctx.fill();ctx.stroke();if(!outside){ctx.fillStyle='#103c46';ctx.beginPath();ctx.arc(x,y,Math.max(1.3,r*.45),0,Math.PI*2);ctx.fill()}
 }
 if(big||positions.length<=3) for(const {x,y,p,outside} of positions){
  const raw=String(p.name||t('friend')),label=raw.length>(big?18:8)?raw.slice(0,big?18:8)+'…':raw;
  const tw=ctx.measureText(label).width+Math.max(6,5/scale),th=big?Math.ceil(fontSize*1.3):13;
  const offsets=[[r+5,-th/2],[-tw-r-5,-th/2],[-tw/2,-th-r-5],[-tw/2,r+5],[r+5,-th-r-2],[-tw-r-5,r+6]];
  let box=null;
  for(const [dx,dy] of offsets){const bx=Math.max(9,Math.min(w-tw-9,x+dx)),by=Math.max(9,Math.min(h-th-9,y+dy));if(!labels.some(q=>bx<q.x+q.w+2&&bx+tw+2>q.x&&by<q.y+q.h+2&&by+th+2>q.y)&&!positions.some(q=>q.p!==p&&q.x>bx-5&&q.x<bx+tw+5&&q.y>by-5&&q.y<by+th+5)){box={x:bx,y:by,w:tw,h:th};break}}
  if(!box&&!big)continue;if(!box)continue;labels.push(box);ctx.fillStyle='#0b2837e8';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.fillStyle=playerColor(p.slot);ctx.fillText(label,box.x+3,box.y+box.h/2)
 }
 ctx.restore();
}
 function beginMatch(){if(selectedRole==='monitor'){$t('roomModal').classList.remove('hidden');translateOnline();fail('selectRole');return} $t('roomModal').classList.remove('hidden');$t('roomMessage').textContent='';translateOnline();connect('match')}
 $t('onlineBtn').onclick=beginMatch;
 $t('createRoom').onclick=()=>connect('match');$t('joinRoom').onclick=()=>{};$t('roomClose').onclick=()=>{if(!state.connected){send({type:'cancelMatch'});disconnect();$t('roomModal').classList.add('hidden');$t('createRoom').disabled=$t('joinRoom').disabled=false}};
 for(const id of ['roomName','joinCode','joinRoom','roomCopy'])$t(id).classList.add('hidden');
 $t('roomMessage').style.whiteSpace='pre-line';
 const roundModal=document.createElement('div');roundModal.className='modal hidden';roundModal.id='roundResultModal';const roundSheet=document.createElement('div');roundSheet.className='sheet short';
 const roundTitle=document.createElement('h2'),roundDetails=document.createElement('p'),roundScores=document.createElement('div');roundScores.className='leader-list';
 const playAgain=document.createElement('button'),roundHome=document.createElement('button');playAgain.className='primary';roundHome.className='secondary';playAgain.dataset.online='newRound';roundHome.dataset.online='home';roundHome.textContent=t('home');playAgain.textContent=t('newRound');
 roundSheet.append(roundTitle,roundDetails,roundScores,playAgain,roundHome);roundModal.append(roundSheet);document.getElementById('app').append(roundModal);
 function showRoundResult(m){roundModal.classList.remove('hidden');roundTitle.textContent=m.reason==='connection-lost'?t('lost'):m.winner===state.id?t('victory'):m.winner?t('defeat'):t('draw');roundDetails.textContent=m.reason==='opponent-left'?t('opponentLeft'):'';roundScores.replaceChildren();for(const p of m.scores||[]){const row=document.createElement('p');row.textContent=p.name+' · '+p.boxes+' '+t('boxes')+' · '+p.accidents+' '+t('accidents')+' · '+p.energy+'%';roundScores.append(row)}playAgain.textContent=t('newRound');roundHome.textContent=t('home')}
 function endMatch(m){if(state.matchEnded)return;state.matchEnded=true;state.roundRemaining=0;state.helpPending=false;if(mapOpen)closeMap();release();sim.mode='paused';$t('menu').classList.add('hidden');showRoundResult(m);updateBadge()}
 playAgain.onclick=()=>{roundModal.classList.add('hidden');home();beginMatch()};roundHome.onclick=()=>{roundModal.classList.add('hidden');home()};

 $t('roomCopy').onclick=async()=>{try{await navigator.clipboard.writeText(state.code);$t('roomCopy').textContent=t('copied');setTimeout(()=>$t('roomCopy').textContent=t('copy'),1600)}catch{$t('onlineRoomCode').textContent=state.code}};
 $t('leaveRoom').onclick=()=>home();$t('leaderOpen').onclick=()=>{$t('leaderModal').classList.remove('hidden');drawScores()};$t('leaderClose').onclick=()=>{$t('leaderModal').classList.add('hidden')};$t('speedLimit').oninput=()=>{sim.speedLimit=Number($t('speedLimit').value);store('warehouse-speed-limit',String(sim.speedLimit));translateOnline()};
 let limit=15;try{limit=Number(localStorage.getItem('warehouse-speed-limit')||15)}catch{}sim.speedLimit=Math.max(15,Math.min(100,Number.isFinite(limit)?limit:15));$t('speedLimit').value=sim.speedLimit;
 const playerLegend=document.createElement('span');playerLegend.id='onlineMapLegend';playerLegend.style.color='#51ffe0';playerLegend.className='hidden';const legendIcon=document.createElement('b');legendIcon.textContent='●';legendIcon.style.color='#ffd338';const redIcon=document.createElement('b');redIcon.textContent=' ● ';redIcon.style.color='#ff525b';const legendText=document.createElement('span');legendText.dataset.online='mapFriends';playerLegend.append(legendIcon,redIcon,legendText);document.querySelector('.map-legend')?.append(playerLegend);
$t('mapOpen').addEventListener('click',()=>{if(sim.onlineMode&&mapOpen){mapZoom=1;playerLegend.classList.remove('hidden');drawMap()}else playerLegend.classList.add('hidden')});
$t('lang').addEventListener('click',translateOnline);translateOnline();window.WarehouseOnline={state,tick,drawPeers,disconnect,requestHelp,drawMapPeers,translateOnline,onGameEvent};
 window.addEventListener('pagehide',()=>{if(state.socket)state.socket.close()});
})();
