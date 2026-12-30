/* Warehouse Simulator • Three.js PBR renderer. Own geometry and Blender-authored forklift. */
(function(global){
'use strict';
global.createWarehouseThreeRenderer=function(canvas,context){
 const T=global.THREE;if(!T||!global.WarehouseBlenderModel)return null;
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0x8395a0);
 const scene=new T.Scene();scene.background=new T.Color(0x8497a3);scene.fog=new T.Fog(0x8497a3,27,72);
 const camera=new T.Camera();camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false;
 const sun=new T.DirectionalLight(0xfff5e4,2.25);sun.position.set(-13,25,-9);sun.shadow.camera.near=1;sun.shadow.camera.far=65;sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.bottom=-20;sun.shadow.camera.top=20;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;sun.shadow.radius=2;scene.add(sun,sun.target);
 scene.add(new T.HemisphereLight(0xf0f7ff,0x5d6470,2.0));const fill=new T.DirectionalLight(0xe3f0ff,.85);fill.position.set(12,7,8);scene.add(fill);
 let pmrem;try{
 const env=new T.Scene();env.background=new T.Color(0x7c8790);let a=new T.Mesh(new T.BoxGeometry(4,3,4),new T.MeshBasicMaterial({color:0x9da5aa,side:T.BackSide}));env.add(a);
 for(let x of [-1,0,1]){let pane=new T.Mesh(new T.PlaneGeometry(.58,2.5),new T.MeshBasicMaterial({color:0xffffff}));pane.position.set(x,1.45,0);pane.rotation.x=Math.PI/2;env.add(pane)}
 const gen=new T.PMREMGenerator(renderer);pmrem=gen.fromScene(env,.08);scene.environment=pmrem.texture;gen.dispose();env.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
 }catch(e){console.warn('Environment reflection unavailable',e)}
 let rand=3537;function r(){rand=(rand*1664525+1013904223)>>>0;return rand/4294967296}
 function grain(kind){const n=128,bytes=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=4*(y*n+x),cloud=Math.sin(x*.17+Math.cos(y*.07))*Math.sin(y*.13+x*.08),v=kind==='floor'?222+cloud*6+(r()-.5)*20:kind==='card'?234+(r()-.5)*17+Math.sin(x*2.5)*3:240+(r()-.5)*7;for(let j=0;j<3;j++)bytes[i+j]=Math.max(0,Math.min(255,v));bytes[i+3]=255}let tex=new T.DataTexture(bytes,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex}
 const textures={floor:grain('floor'),card:grain('card'),generic:grain('generic')};
 let meshCache=new WeakMap(),active=new Set(),assets=[],workerAssets=new Map();
 function decode(str,Type){const raw=atob(str),buf=new ArrayBuffer(raw.length),bytes=new Uint8Array(buf);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Type(buf)}
 for(const part of [...global.WarehouseBlenderModel,...(global.WarehouseBlenderWorkers||[])]){let g=new T.BufferGeometry(),raw=decode(part.vertices,Int16Array),positions=new Float32Array(raw.length/2),normals=new Float32Array(raw.length/2);for(let i=0,j=0;i<raw.length;i+=6,j+=3){for(let k=0;k<3;k++){positions[j+k]=raw[i+k]/10000;normals[j+k]=raw[i+k+3]/10000}}g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setIndex(new T.BufferAttribute(decode(part.indices,Uint16Array),1));g.computeBoundingSphere();const material=new T.MeshStandardMaterial({color:new T.Color().setRGB(...part.color),metalness:part.metalness,roughness:part.roughness,envMapIntensity:.6,side:T.DoubleSide});if(part.part){for(let v=0;v<4;v++){let mat=v?material.clone():material;if(part.name==='Safety vest')mat.color.setRGB(...[[.92,.57,.022],[.95,.19,.04],[.50,.72,.04],[.82,.67,.05]][v]);else if(part.name==='Skin'&&v)mat.color.setRGB(...[[.60,.36,.23],[.32,.15,.08],[.76,.49,.30],[.20,.08,.04]][v]);else if(part.name==='Uniform'&&v)mat.color.setRGB(...[[.045,.12,.19],[.035,.18,.21],[.105,.15,.22],[.10,.11,.12]][v]);const key=part.part+v;if(!workerAssets.has(key))workerAssets.set(key,[]);workerAssets.get(key).push({g,material:mat,cast:true,receive:true,pool:null,capacity:0})}}else assets.push({g,material,cast:true,receive:true,pool:null,capacity:0})}
 const colorConvert=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
 function fromMesh(m){
  let cached=meshCache.get(m);if(cached)return cached;
  const raw=m.data;if(!raw||!raw.length)return null;
  const n=raw.length/9,positions=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Float32Array(n*3),uvs=new Float32Array(n*2);let i=0;
  for(let j=0;j<n;j++,i+=9){let k=j*3;for(let x=0;x<3;x++){positions[k+x]=raw[i+x];normals[k+x]=raw[i+3+x];colors[k+x]=colorConvert(Math.min(1,Math.max(0,raw[i+6+x])))}let nx=Math.abs(raw[i+3]),ny=Math.abs(raw[i+4]),nz=Math.abs(raw[i+5]);if(ny>=nx&&ny>=nz){uvs[j*2]=raw[i]*1.15;uvs[j*2+1]=raw[i+2]*1.15}else if(nx>=nz){uvs[j*2]=raw[i+2]*1.25;uvs[j*2+1]=raw[i+1]*1.25}else{uvs[j*2]=raw[i]*1.25;uvs[j*2+1]=raw[i+1]*1.25}}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('color',new T.BufferAttribute(colors,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));g.computeBoundingSphere();
  const look=m.look||'generic',alpha=m.transparent||1;let mat=new T.MeshStandardMaterial({vertexColors:true,roughness:look==='floor'?.39:look==='steel'?.44:look==='card'?.8:.68,metalness:look==='steel'?.28:look==='floor'?.08:0,envMapIntensity:look==='floor'?.65:.28,map:look==='floor'?textures.floor:look==='card'?textures.card:textures.generic,side:T.DoubleSide,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1});
  if(m.lamp){mat.emissive.setHex(0xffffff);mat.emissiveIntensity=.5}
  cached={g,material:mat,cast:!m.noShadow&&!m.transparent,receive:!m.transparent,pool:null,capacity:0};meshCache.set(m,cached);return cached
 }
 const matrix=new T.Matrix4(),batches=new Map();let currentQuality=-1,currentSize=[0,0],lastCount=0,renderFrame=0,updatedInstances=0,lastShadowEye=null;
 function addBatch(map,b,pose){if(!b)return;let list=map.get(b);if(!list){list=[];map.set(b,list)}list.push(pose)}
 function updateBatch(b,poses,quality){
  let recreated=false;if(!b.pool||b.capacity<poses.length){if(b.pool){scene.remove(b.pool);b.pool.dispose()}b.capacity=Math.max(4,2**Math.ceil(Math.log2(poses.length)));b.pool=new T.InstancedMesh(b.g,b.material,b.capacity);b.pool.instanceMatrix.setUsage(T.DynamicDrawUsage);b.pool.frustumCulled=false;scene.add(b.pool);recreated=true}
  let o=b.pool,previous=b.previousCount||0,changed=recreated;const gpu=o.instanceMatrix.array;o.visible=true;o.castShadow=quality>=2&&b.cast;o.receiveShadow=quality>=2&&b.receive;o.count=poses.length;
  for(let i=0;i<poses.length;i++){const pose=poses[i],base=i*16;let differs=recreated||i>=previous;for(let j=0;!differs&&j<16;j++)if(gpu[base+j]!==Math.fround(pose[j]))differs=true;if(differs){o.setMatrixAt(i,matrix.fromArray(pose));changed=true;updatedInstances++}}
  if(changed)o.instanceMatrix.needsUpdate=true;b.previousCount=poses.length;active.add(b)
 }
 function render(commands,proj,view,eye,quality,width,height){
   if(currentSize[0]!==width||currentSize[1]!==height){renderer.setSize(width,height,false);currentSize=[width,height]}
   const qualityChanged=quality!==currentQuality;renderFrame++;updatedInstances=0;if(qualityChanged){const sz=quality===3?2048:1024;renderer.shadowMap.enabled=quality>=2;if(sun.shadow.mapSize.x!==sz){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(sz,sz)}sun.castShadow=quality>=2;currentQuality=quality}
   camera.projectionMatrix.fromArray(proj);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.matrixWorldInverse.fromArray(view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.matrix.copy(camera.matrixWorld);camera.position.setFromMatrixPosition(camera.matrixWorld);
   // Shadow updates are throttled, but camera movement and quality changes refresh immediately.
   const shadowMove=!lastShadowEye||Math.hypot(eye[0]-lastShadowEye[0],eye[2]-lastShadowEye[2])>0.75;
   if(quality>=2&&(qualityChanged||shadowMove||renderFrame%2===0)){sun.position.set(eye[0]-13,25,eye[2]-9);sun.target.position.set(eye[0],0,eye[2]+6);sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;lastShadowEye=[eye[0],eye[2]]}else if(quality<2){sun.position.set(eye[0]-13,25,eye[2]-9);sun.target.position.set(eye[0],0,eye[2]+6);sun.target.updateMatrixWorld();lastShadowEye=null;}
   for(const b of active){if(b.pool)b.pool.visible=false;const poses=batches.get(b);if(poses)poses.length=0}active.clear();const batch=batches;
   for(const {m,pose} of commands){
     if(m.blender&&quality>=1){for(const b of assets)addBatch(batch,b,pose);if(m.driver)addBatch(batch,fromMesh(m.driver),pose)}
     else if(m.workerParts&&quality>=1&&workerAssets.size){for(const key of m.workerParts)for(const b of workerAssets.get(key+(m.workerVariant||0))||[])addBatch(batch,b,pose)}
     else addBatch(batch,fromMesh(m),pose)
   }
   for(const [b,poses] of batch)if(poses.length)updateBatch(b,poses,quality);
   renderer.render(scene,camera);lastCount=renderer.info.render.calls;return lastCount
 }
 return {render,dispose(){const geometries=new Set(),materials=new Set();for(const b of [...batches.keys(),...assets,...[...workerAssets.values()].flat()]){if(b.pool){scene.remove(b.pool);b.pool.dispose()}geometries.add(b.g);materials.add(b.material)}for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of Object.values(textures))t.dispose();pmrem?.dispose();renderer.dispose();batches.clear();active.clear()},get info(){return renderer.info},get calls(){return lastCount},get updatedInstances(){return updatedInstances}};
};
})(window);
