(function(root){
'use strict';
const levels=[
 {name:'01',time:180, jobs:[{p:[0,-1.9],d:[4.8,4.7]},{p:[-4.6,-3.1],d:[-4.8,4.7]}]},
 {name:'02',time:210,jobs:[{p:[2.8,-2.6],d:[-4.8,4.7]},{p:[-4.1,1.4],d:[4.8,-5.0]},{p:[3.4,2.1],d:[0,6]}]},
 {name:'03',time:240,jobs:[{p:[-4.2,-1.5],d:[4.8,4.7]},{p:[4.4,-3.3],d:[-4.8,4.7]},{p:[0,1.5],d:[4.8,-5.0]},{p:[-3.5,0],d:[0,6]}]},
 {name:'04',time:285,jobs:[{p:[-5.6,-7.2],d:[6.8,9.2]},{p:[5,-4.6],d:[-6.8,9.2]},{p:[-6.4,1.4],d:[6.8,-8.5]},{p:[3.5,2.5],d:[-6.8,-8.5]},{p:[0,5.0],d:[0,10.4]}]},
 {name:'05',time:320,jobs:[{p:[0,-3],d:[-6.8,9.2]},{p:[-6,-2.3],d:[6.8,9.2]},{p:[6,-4.6],d:[-6.8,-8.5]},{p:[-6.4,4.6],d:[6.8,-8.5]},{p:[5.4,5.1],d:[0,10.4]},{p:[0,0.5],d:[0,-9.8]}]},
 {name:'06',time:350,jobs:[{p:[-5.5,-6.2],d:[6.8,9.2]},{p:[5.5,-3.0],d:[-6.8,9.2]},{p:[-5.4,1.4],d:[6.8,-8.5]},{p:[4,3.0],d:[-6.8,-8.5]},{p:[0,5.0],d:[0,10.4]},{p:[0,-1.5],d:[0,-9.8]},{p:[-6.4,5.2],d:[4.8,4.7]}]}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const barriers=[[-10,0,2.5,18.5],[10,0,2.5,18.5],[-13.9,-11.9,1.1,1.3],[13.9,-11.9,1.1,1.3],[-13.9,11.8,1.1,1.3],[13.9,11.8,1.1,1.3]];
class Sim {
 constructor(){this.start(0,false);this.mode='intro';}
 start(level=0,free=false){this.level=level;this.free=free;this.mode='playing';this.x=0;this.z=-6;this.angle=0;this.v=0;this.height=0;this.health=100;this.score=0;this.time=free?Infinity:levels[level].time;this.index=0;this.jobs=levels[level].jobs.map(j=>({p:[...j.p],d:[...j.d]}));this.completed=[];this.carry=false;this.cool=0;this.elapsed=0;this.messages=[];this.hits=0;}
 get job(){return this.jobs[this.index]||null}
 get fork(){return [this.x+Math.sin(this.angle)*1.62,this.z+Math.cos(this.angle)*1.62]}
 get goal(){return this.job?(this.carry?this.job.d:this.job.p):null}
 get ready(){return this.job&&dist(this.fork,this.goal)<(this.carry?1.8:1.5)&&Math.abs(this.v)<2.0}
 post(type,msg){this.messages.push({type,msg})}
 action(){ if(this.mode!=='playing')return false;if(!this.job)return false;
 if(!this.ready){this.post('hint','near');return false;}
 if(!this.carry){this.carry=true;this.height=.46;this.v*=.45;this.post('pickup','picked');return true;}
 this.completed.push({p:[...this.job.d],type:'delivered'});this.carry=false;this.height=0;this.score+=100+Math.max(0,Math.floor(this.free?0:this.time/12));this.index++;this.post('delivery','delivered');
 if(this.index===this.jobs.length){if(this.free){this.index=0;this.completed=[];this.jobs=levels[(Math.floor(this.elapsed/10))%levels.length].jobs.map(j=>({p:[...j.p],d:[...j.d]}));}else{this.mode='won';this.score+=Math.round(this.health*2+this.time);this.post('won','won');}}
 return true;
 }
 collision(nx,nz){if(nx<-14.1||nx>14.1||nz<-12.0||nz>12.0)return true;const rad=.68+(this.carry?.22:0);return barriers.some(([x,z,w,d])=>Math.abs(nx-x)<w/2+rad&&Math.abs(nz-z)<d/2+rad);}
 step(dt,input){if(this.mode!=='playing')return;dt=clamp(dt,0,.06);this.elapsed+=dt;this.cool=Math.max(0,this.cool-dt);if(!this.free){this.time=Math.max(0,this.time-dt);if(this.time===0){this.mode='lost';this.post('lost','timeup');return;}}
 const drive=(input.forward?1:0)-(input.back?1:0),turn=(input.left?1:0)-(input.right?1:0);
 let max=this.carry?3.6:5;const desired=input.brake?0:drive*(drive===-1?2.8:max);
 const a=input.brake?12:drive?5:5.5;this.v+=(clamp(desired-this.v,-a*dt,a*dt));if(Math.abs(this.v)<.035)this.v=0;
 if(turn&&Math.abs(this.v)>.05)this.angle+=turn*Math.sign(this.v)*Math.min(1.5,Math.abs(this.v)*.68)*dt;
 let nx=this.x+Math.sin(this.angle)*this.v*dt,nz=this.z+Math.cos(this.angle)*this.v*dt;
 if(this.collision(nx,nz)){this.v*=-.16;if(this.cool<=0){this.cool=1;this.health=Math.max(0,this.health-8);this.score=Math.max(0,this.score-15);this.hits++;this.post('hit','collision');if(this.health===0&&!this.free){this.mode='lost';this.post('lost','damage');}}}else{this.x=nx;this.z=nz;}
 const lift=(input.up?1:0)-(input.down?1:0);this.height=clamp(this.height+lift*dt*.75,this.carry?.10:0,1.65);
 }
}
root.WarehouseSim={Sim,levels,barriers,dist};if(typeof module!=='undefined')module.exports=root.WarehouseSim;
})(typeof window!=='undefined'?window:globalThis);
