(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DrivePhysics=factory()})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const MAX=2.65,REV=1.65;
function create(){return {x:0,z:0,yaw:0,speed:0,steer:0,wheel:0,bumped:false}}
function bounds(x,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 // Full loaded vehicle: body AND carried pallet. Rack inner edges are +/- 2.85m.
 for(const a of [-.78,.78])for(const b of [-1.34,2.38]){
  const X=x+a*c+b*s,Z=z-a*s+b*c;
  if(X<-2.67||X>2.67||Z<-5.65||Z>23.1)return false;
 }
 return true;
}
function step(s,dt,input){
 dt=clamp(dt,0,.05);
 const t=(input.drive?1:0)-(input.reverse?1:0),steer=(input.right?1:0)-(input.left?1:0);
 const target=t>0?MAX:t<0?-REV:0,rate=t?3.5:5.7;
 s.speed+=(target-s.speed)*Math.min(1,dt*rate);if(Math.abs(s.speed)<.025)s.speed=0;
 s.steer+=(steer-s.steer)*Math.min(1,dt*9);s.bumped=false;
 if(Math.abs(s.speed)>.025){
  let a=s.yaw+s.steer*(s.speed/1.65)*1.12*dt;
  let x=s.x+Math.sin(a)*s.speed*dt,z=s.z+Math.cos(a)*s.speed*dt;
  if(bounds(x,z,a)){s.x=x;s.z=z;s.yaw=a;s.wheel+=s.speed*dt/.34}
  else {if(bounds(s.x,s.z,a))s.yaw=a;s.speed=0;s.bumped=true}
 }
 s.yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw));return s;
}
return {create,step,bounds,clamp};
});
