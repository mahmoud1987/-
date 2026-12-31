'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {WebSocketServer,WebSocket}=require('ws'),{Sim}=require('./sim');
const root=__dirname,rooms=new Map(),roles=new Set(['driver','worker','monitor']);
const MAX_ROOMS=6,MAX_PLAYERS=30,ROUND_MS=300000,waiting=new Map(),PORT=Number(process.env.PORT)||10000;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)),num=(v,lo,hi,d=0)=>Number.isFinite(v)?clamp(v,lo,hi):d;
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.bin':'application/octet-stream'};
const publicFiles=new Set(['index.html','style.css','game.js','sim.js','three-engine.js','worker-model.js','blender-model.js','three.min.js','online.js','sw.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png']);
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');res.setHeader('X-Content-Type-Options','nosniff');
 if(u.pathname==='/health'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ok:true,rooms:rooms.size}))}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
 let name;try{name=decodeURIComponent(u.pathname).replace(/^\/+/, '')||'index.html'}catch{res.writeHead(400);return res.end()}
 if(!publicFiles.has(name)&&!/^assets\/(real-models|concrete030)\/[a-z0-9-]+\.(jpg|png|json|bin)$/i.test(name)){res.writeHead(404);return res.end('Not found')}
 const file=path.join(root,name);fs.stat(file,(err,st)=>{if(err||!st.isFile()){res.writeHead(404);return res.end('Not found')}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Content-Length',st.size);res.setHeader('Cache-Control',name.startsWith('assets/')?'public, max-age=86400':'no-cache');if(req.method==='HEAD')return res.end();fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)});
});
const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:{threshold:768,serverNoContextTakeover:true,clientNoContextTakeover:true,concurrencyLimit:4}});
server.on('upgrade',(req,socket,head)=>{
 const origin=req.headers.origin;let allowed=false;
 try{const host=new URL(origin).hostname;allowed=host===req.headers.host?.split(':')[0]||host==='warehouse-simulator-3d.onrender.com'||host==='mahmoud1987.github.io'||host==='localhost'||host==='127.0.0.1'}catch{}
 if(req.url!=='/ws'||!allowed||wss.clients.size>=40){socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');return socket.destroy()}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
});
function send(ws,message){if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<1024*1024)ws.send(JSON.stringify(message))}
function code(){let c;do{c=crypto.randomBytes(5).toString('hex').slice(0,6).toUpperCase()}while(rooms.has(c));return c}
function newRoom(){const c=code(),sim=new Sim();sim.startRole('driver',0,true);sim.x=0;sim.z=-163.5;const room={code:c,sim,players:new Map(),emptySince:0,lastHelp:null};rooms.set(c,room);return room}
function spawn(role,slot){const x=[-1.65,1.65,-5,5][slot%4],z=-163.5+Math.floor(slot/4)*6.8;return {role,x,z,a:0,onFoot:role!=='driver',wx:x,wz:z,wa:0,walkPhase:0,walkSpeed:0,v:0,height:0,held:0,carry:false,monitorSeated:false}}
function state(p,d){if(!d||typeof d!=='object')return p.state;const a=p.state,role=a.role;
 const x=num(d.x,-20,20,a.x),z=num(d.z,-173,173,a.z),wx=num(d.wx,-20,20,a.wx),wz=num(d.wz,-173,173,a.wz);
 return {role,x,z,a:num(d.a,-10000,10000,a.a),onFoot:role==='monitor'?!d.monitorSeated:role==='worker'||!!d.onFoot,wx,wz,wa:num(d.wa,-10000,10000,a.wa),walkPhase:num(d.walkPhase,0,1e7,a.walkPhase),walkSpeed:num(d.walkSpeed,0,4),v:num(d.v,-28,28),height:num(d.height,0,3.6),held:role==='worker'?Math.round(num(d.held,0,2)):0,carry:role==='driver'&&!!d.carry,monitorSeated:role==='monitor'&&!!d.monitorSeated}}
function playerList(room){return [...room.players.values()].map(p=>({id:p.id,name:p.name,slot:p.slot,boxes:p.boxes,accidents:p.accidents,energy:p.energy,...p.state}))}
const n=v=>Math.round(v*100)/100;
function actors(room){const h=room.sim.helper;return room.sim.npcs.map(a=>[n(a.x),n(a.z),n(a.a),n(a.speed||0),a===h?.truck?Number(h.held):Number(a.loaded),n(a.walkPhase||0),n(a.walkBlend||0),n(a===h?.truck?h.height:a.lift||0),n(a.phase||0)])}
function sendWorld(room,all=false){const data={type:'world',roundRemaining:room.match?Math.max(0,Math.ceil((room.endsAt-Date.now())/1000)):null,players:playerList(room),teamDone:room.sim.teamDone,helper:room.sim.helper?{owner:room.helpOwner,truck:room.sim.helper.truck.id,held:room.sim.helper.held,height:room.sim.helper.height}:null};if(all)data.npcs=actors(room);const packed=JSON.stringify(data);for(const p of room.players.values())if(p.ws.readyState===WebSocket.OPEN&&p.ws.bufferedAmount<256*1024)p.ws.send(packed)}
function rankPlayers(room){return [...room.players.values()].map(p=>({id:p.id,name:p.name,boxes:p.boxes,accidents:p.accidents,energy:p.energy})).sort((a,b)=>b.boxes-a.boxes||a.accidents-b.accidents||b.energy-a.energy)}
function finishMatch(room,reason='time',winnerOverride=null){
 if(room.ended)return;room.ended=true;const scores=rankPlayers(room),a=scores[0],b=scores[1],tie=!!(a&&b&&a.boxes===b.boxes&&a.accidents===b.accidents&&a.energy===b.energy);
 const winner=winnerOverride||(!tie?a?.id:null)||null;
 for(const p of room.players.values())send(p.ws,{type:'matchEnd',reason,winner,scores});room.endedAt=Date.now()
}
function leave(ws){
 waiting.delete(ws);const r=ws.room,p=ws.player;if(!r)return;
 if(r.match&&!r.ended&&p){const remaining=[...r.players.values()].find(a=>a.ws!==ws);if(remaining)finishMatch(r,'opponent-left',remaining.id)}
 if(p)r.players.delete(p.id);ws.room=null;ws.player=null;if(r.players.size===0){if(r.match)rooms.delete(r.code);else r.emptySince=Date.now()}else if(!r.ended&&r.players.size===1)sendWorld(r,false)
}
function addPlayer(ws,room,d,slot){const role=roles.has(d.role)?d.role:'driver',id=crypto.randomBytes(8).toString('hex'),name=String(d.name||'').trim().slice(0,24)||('Player '+(slot+1));const player={id,slot,name,ws,state:spawn(role,slot),boxes:0,accidents:0,energy:100,lastEvent:0,lastDeliveryAt:0,lastAccidentAt:0};ws.room=room;ws.player=player;room.players.set(id,player);room.emptySince=0;return player}
function welcome(player,room){send(player.ws,{type:'welcome',code:room.match?'':room.code,id:player.id,slot:player.slot,state:player.state,match:!!room.match,roundRemaining:room.match?Math.ceil((room.endsAt-Date.now())/1000):null})}
function join(ws,d){if(ws.room)leave(ws);waiting.delete(ws);let room;
 if(d.type==='create'){if(rooms.size>=MAX_ROOMS)return send(ws,{type:'error',reason:'busy'});room=newRoom()}
 else{room=rooms.get(String(d.code||'').trim().toUpperCase());if(!room||room.match)return send(ws,{type:'error',reason:'missing'})}
 if(room.players.size>=MAX_PLAYERS)return send(ws,{type:'error',reason:'full'});
 const slot=Array.from({length:MAX_PLAYERS},(_,i)=>i).find(k=>![...room.players.values()].some(p=>p.slot===k));const player=addPlayer(ws,room,d,slot);welcome(player,room);send(ws,{type:'world',players:playerList(room),teamDone:room.sim.teamDone,npcs:actors(room),helper:null})
}
function queueMatch(ws,d){
 if(ws.room)leave(ws);waiting.set(ws,{role:['driver','worker'].includes(d.role)?d.role:'driver',name:String(d.name||'').trim().slice(0,24),queuedAt:Date.now()});matchWaiting()
}
function matchWaiting(){
 for(const [ws] of waiting)if(ws.readyState!==WebSocket.OPEN)waiting.delete(ws);
 while(waiting.size>=2&&rooms.size<MAX_ROOMS){
  const pool=[...waiting.entries()],first=pool[0],rest=pool.slice(1),same=rest.filter(x=>x[1].role===first[1].role),eligible=same.length?same:rest;
  const second=eligible[crypto.randomInt(eligible.length)];waiting.delete(first[0]);waiting.delete(second[0]);
  const room=newRoom();room.match=true;room.endsAt=Date.now()+ROUND_MS;
  const a=addPlayer(first[0],room,first[1],0),b=addPlayer(second[0],room,second[1],1);
  welcome(a,room);welcome(b,room);sendWorld(room,true);
 }
 const active=[...wss.clients].filter(w=>w.readyState===WebSocket.OPEN&&(waiting.has(w)||w.room&&!w.room.ended)).length;
 for(const [ws] of waiting)send(ws,{type:'searching',active,waiting:waiting.size});
}
function help(ws,d){const room=ws.room,p=ws.player;if(!room||!p||p.state.role!=='driver'||p.state.carry||room.sim.helper)return send(ws,{type:'helpError'});
 const j=d.job;if(!j||!Array.isArray(j.p)||!Array.isArray(j.d)||j.p.length!==2||j.d.length!==2||![...j.p,...j.d,j.shelf,j.side].every(Number.isFinite)||Math.abs(j.p[0])>20||Math.abs(j.p[1])>173||Math.abs(j.d[0])>20||Math.abs(j.d[1])>173||![.30,1.82,3.34].includes(j.shelf)||![-1,1].includes(j.side))return send(ws,{type:'helpError'});
 room.sim.x=p.state.x;room.sim.z=p.state.z;room.sim.role='driver';room.sim.onFoot=p.state.onFoot;room.sim.walkX=p.state.wx;room.sim.walkZ=p.state.wz;
 room.sim.jobs=[{p:j.p.map(n),d:j.d.map(n),shelf:j.shelf,side:j.side,slot:String(j.slot||'').slice(0,20),rack:String(j.rack||'').slice(0,12),damage:num(j.damage,0,100),rot:0}];room.sim.index=0;room.sim.carry=false;room.sim.secured=false;
 if(room.sim.requestHelp()){room.helpOwner=p.id;room.helpIndex=Number.isInteger(d.index)?d.index:0;sendWorld(room,true)}else send(ws,{type:'helpError'});
}
wss.on('connection',ws=>{ws.alive=true;ws.rate=0;ws.rateAt=Date.now();ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});ws.on('close',()=>leave(ws));ws.on('message',raw=>{
 let d;try{d=JSON.parse(raw)}catch{return}if(!d||typeof d.type!=='string')return;
 const at=Date.now();if(at-ws.rateAt>1000){ws.rateAt=at;ws.rate=0}if(++ws.rate>30)return;
 if(d.type==='match')return queueMatch(ws,d);if(d.type==='cancelMatch'){waiting.delete(ws);return}if(d.type==='create'||d.type==='join')return join(ws,d);if(d.type==='leave')return leave(ws);
 if(!ws.room||ws.room.ended)return;if(d.type==='state')ws.player.state=state(ws.player,d.state);
 else if(d.type==='event'){const p=ws.player,seq=d.seq,now=Date.now();if(!Number.isInteger(seq)||seq<=p.lastEvent||seq>p.lastEvent+10)return;p.lastEvent=seq;if(d.kind==='delivery'&&p.state.role!=='monitor'&&now-p.lastDeliveryAt>500){const count=p.state.role==='worker'?2:1;p.boxes+=count;p.energy=Math.min(100,p.energy+5*count);p.lastDeliveryAt=now;send(p.ws,{type:'energy',value:p.energy})}else if(d.kind==='accident'&&now-p.lastAccidentAt>250){p.accidents++;p.energy=Math.max(0,p.energy-8);p.lastAccidentAt=now;send(p.ws,{type:'energy',value:p.energy})}}
 else if(d.type==='help')help(ws,d);else if(d.type==='leave')leave(ws)
 })});
let ticks=0;setInterval(()=>{ticks++;for(const room of rooms.values()){
 if(room.players.size===0){if(Date.now()-room.emptySince>120000)rooms.delete(room.code);continue}
 if(room.ended){if(Date.now()-room.endedAt>120000){for(const p of room.players.values()){p.ws.room=null;p.ws.player=null}rooms.delete(room.code)}continue}
 if(room.match&&Date.now()>=room.endsAt){finishMatch(room);continue}
 const players=playerList(room);room.sim.onlinePlayers=players;const p=players[0];room.sim.x=p.x;room.sim.z=p.z;room.sim.walkX=p.wx;room.sim.walkZ=p.wz;room.sim.onFoot=p.onFoot;room.sim.role='driver';
 const prior=room.sim.helper;room.sim.stepNPC(.05);room.sim.stepHelper(.05);
 if(prior&&!room.sim.helper){const owner=room.players.get(room.helpOwner);if(owner){owner.boxes++;owner.energy=Math.min(100,owner.energy+5);send(owner.ws,{type:'helpDone',index:room.helpIndex});send(owner.ws,{type:'energy',value:owner.energy})};room.helpOwner=null}
 if(ticks%3===0||ticks%8===0)sendWorld(room,ticks%8===0);
}},50).unref();
setInterval(matchWaiting,1000).unref();
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},20000).unref();
server.listen(PORT,'0.0.0.0',()=>console.log('Warehouse online listening on '+PORT));
