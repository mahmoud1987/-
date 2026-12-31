/* Warehouse Simulator • Three.js PBR renderer. Own geometry and Blender-authored forklift. */
(function(global){
'use strict';
global.createWarehouseThreeRenderer=function(canvas,context){
 const T=global.THREE;if(!T||!global.WarehouseBlenderModel)return null;
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene();
 const camera=new T.Camera();camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false;
 function initStage1Graphics(scene,renderer){
   // === STAGE 1A START ===
   // Task 1: renderer foundation (retain physical-pixel sizing)
   renderer.outputColorSpace=T.SRGBColorSpace;
   renderer.toneMapping=T.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.15;
   renderer.shadowMap.enabled=true;
   renderer.shadowMap.type=T.PCFSoftShadowMap;
   renderer.shadowMap.autoUpdate=false;
   renderer.shadowMap.needsUpdate=true;
   // game.js/renderDimensions() already supplies physical pixels; never apply device DPR twice.
   renderer.setPixelRatio(1);
   // === STAGE 1A END ===
   // === STAGE 1A START ===
   // Task 2: balanced industrial lighting
   const industrialBackground=0x8f9ca5;
   renderer.setClearColor(industrialBackground);
   scene.background=new T.Color(industrialBackground);
   // === STAGE 1B START ===
   // 1A follow-up: milder atmospheric fog
   scene.fog=new T.FogExp2(industrialBackground,.0038);
   // === STAGE 1B END ===
   // === STAGE 1A-FIX START ===
   // 3: stronger directional contrast without new lights
   // === STAGE 1B START ===
   // 1A follow-up: reinforce directional contrast without adding lights
   const hemisphere=new T.HemisphereLight(0xddeeff,0xb9ab96,.72);
   const ambient=new T.AmbientLight(0xe3edf5,.07);
   const sun=new T.DirectionalLight(0xfff5e8,2.83);
   // === STAGE 1B END ===
   sun.position.set(-16,24,-12);sun.target.position.set(0,0,0);
   // === STAGE 1A-FIX END ===
   sun.castShadow=true;
   Object.assign(sun.shadow.camera,{near:0.8,far:78,left:-24,right:24,bottom:-24,top:24});
   sun.shadow.camera.updateProjectionMatrix();
   const initialShadowSize=Math.min(2048,renderer.capabilities?.maxTextureSize||2048);
   sun.shadow.mapSize.set(initialShadowSize,initialShadowSize);
      // === STAGE 1A-FIX START ===
   // 3: reduce detached contact shadows
   sun.shadow.bias=-0.00018;sun.shadow.normalBias=.016;sun.shadow.radius=2;
   // === STAGE 1A-FIX END ===
   scene.add(hemisphere,ambient,sun,sun.target);
   // === STAGE 1A END ===
   return sun;
 }
 const sun=initStage1Graphics(scene,renderer);
 // PMREMGenerator belongs to the r160 core. No RoomEnvironment, loader or composer globals.
 function supportsIndustrialPMREM(){
   if(typeof T.PMREMGenerator!=='function')return false;
   if(typeof renderer.extensions?.has!=='function')return true;
   const caps=renderer.capabilities;
   if(caps?.isWebGL2)return renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
   return renderer.extensions.has('OES_texture_half_float')&&renderer.extensions.has('OES_texture_half_float_linear')&&renderer.extensions.has('EXT_color_buffer_half_float');
 }
 function makeIndustrialEnvironment(){
   if(!supportsIndustrialPMREM())return null;
   const env=new T.Scene();env.background=new T.Color(0x83919b);
   let generator=null;
   try{
     const room=new T.Mesh(new T.BoxGeometry(16,10,24),new T.MeshBasicMaterial({color:0x8b969c,side:T.BackSide}));room.position.y=2;env.add(room);
     const floor=new T.Mesh(new T.PlaneGeometry(15.8,23.8),new T.MeshBasicMaterial({color:0x696c6e}));floor.position.y=-2.95;floor.rotation.x=-Math.PI/2;env.add(floor);
     function panel(w,h,x,y,z,rx,ry,intensity,tint){
       // MeshBasicMaterial is self-lit here; linear HDR values above 1 create luminous panels in the reflection map.
       const c=new T.Color().setRGB(tint[0]*intensity,tint[1]*intensity,tint[2]*intensity);
       const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);env.add(mesh);
     }
     // === STAGE 1A START ===
     // Task 3: PMREM procedural LED panels
     for(const x of [-6,-2,2,6])for(const z of [-8,0,8])
       panel(.62,5.2,x,6.82,z,Math.PI/2,0,5.0,[.94,.97,1.0]);
     panel(4.0,2.4,-7.8,1.1,-3,0,Math.PI/2,1.25,[.83,.92,1.0]);
     panel(5.0,2.2,7.8,1.1,3,0,-Math.PI/2,1.15,[1.0,.91,.76]);
     panel(6.0,2.5,0,1.4,-11.8,0,0,1.4,[.91,.97,1.0]);
     // === STAGE 1A END ===
     generator=new T.PMREMGenerator(renderer);return generator.fromScene(env,0.035,0.1,60);
   }catch(e){return null}
   finally{generator?.dispose();env.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
 }
 const pmrem=makeIndustrialEnvironment();
 scene.environment=pmrem?.texture||null;
 const environmentStatus=pmrem?'pmrem-industrial':'direct-light-fallback';
 let rand=3537;function r(){rand=(rand*1664525+1013904223)>>>0;return rand/4294967296}
 function grain(kind){const n=128,bytes=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=4*(y*n+x),cloud=Math.sin(x*.17+Math.cos(y*.07))*Math.sin(y*.13+x*.08),v=kind==='floor'?222+cloud*6+(r()-.5)*20:kind==='card'?234+(r()-.5)*17+Math.sin(x*2.5)*3:240+(r()-.5)*7;for(let j=0;j<3;j++)bytes[i+j]=Math.max(0,Math.min(255,v));bytes[i+3]=255}let tex=new T.DataTexture(bytes,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex}
 // === STAGE 1A START ===
 // Task 5: local TextureLoader with all-or-nothing fallback
 const textures={floor:grain('floor'),card:grain('card'),generic:grain('generic')};
 // === STAGE 1B START ===
 // Task 3: shared UMD CanvasTexture atlas; two labels, one mesh batch
 function makeStage1BSignAtlas(){
   try{
     const canvas=global.document.createElement('canvas');canvas.width=1024;canvas.height=256;
     const ctx=canvas.getContext('2d');if(!ctx)return null;
     ctx.fillStyle='#f4f7f8';ctx.fillRect(0,0,1024,256);
     ctx.strokeStyle='#263b50';ctx.lineWidth=10;
     ctx.strokeRect(8,8,240,240);ctx.strokeRect(264,8,752,240);
     ctx.fillStyle='#20354a';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.font='bold 176px sans-serif';ctx.fillText('B',128,135);
     ctx.font='bold 112px sans-serif';ctx.fillText('B-12 L2',640,135);
     const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
     tex.anisotropy=Math.max(1,Math.min(4,renderer.capabilities.getMaxAnisotropy()||1));
     return tex;
   }catch(e){return null}
 }
 const signAtlas=makeStage1BSignAtlas();if(signAtlas)textures.signAtlas=signAtlas;
 // === STAGE 1B END ===
 const concreteMaps={},concreteMaterials=new Set();
 let concreteStatus='loading',concreteDisposed=false;
 function loadConcrete030(){
   const loader=new T.TextureLoader(),files={color:'basecolor.jpg',normal:'normal-gl.jpg',roughness:'roughness.jpg'};
   let remaining=3,failed=false;
   for(const [kind,file] of Object.entries(files)){
     loader.load('./assets/concrete030/'+file,tex=>{
       if(concreteDisposed||failed){tex.dispose();return;}
       tex.colorSpace=kind==='color'?T.SRGBColorSpace:T.NoColorSpace;
       tex.wrapS=tex.wrapT=T.RepeatWrapping;
              // === STAGE 1A-FIX START ===
       // 2: anisotropic filtering at hardware-supported level
       tex.anisotropy=Math.max(1,Math.min(8,renderer.capabilities.getMaxAnisotropy()||1));
       // === STAGE 1A-FIX END ===
       concreteMaps[kind]=tex;
       if(--remaining===0){concreteStatus='ambientcg-concrete030';for(const mat of concreteMaterials)applyConcrete030(mat);}
     },undefined,()=>{
       if(concreteDisposed||failed)return;
       failed=true;concreteStatus='procedural-fallback';
       for(const tex of Object.values(concreteMaps))tex.dispose();
       for(const key of Object.keys(concreteMaps))delete concreteMaps[key];
     });
   }
 }
 loadConcrete030();
 // === STAGE 1A END ===
 let meshCache=new WeakMap(),active=new Set(),assets=[],workerAssets=new Map();
 function decode(str,Type){const raw=atob(str),buf=new ArrayBuffer(raw.length),bytes=new Uint8Array(buf);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Type(buf)}
 for(const part of [...global.WarehouseBlenderModel,...(global.WarehouseBlenderWorkers||[])]){let g=new T.BufferGeometry(),raw=decode(part.vertices,Int16Array),positions=new Float32Array(raw.length/2),normals=new Float32Array(raw.length/2);for(let i=0,j=0;i<raw.length;i+=6,j+=3){for(let k=0;k<3;k++){positions[j+k]=raw[i+k]/10000;normals[j+k]=raw[i+k+3]/10000}}g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setIndex(new T.BufferAttribute(decode(part.indices,Uint16Array),1));g.computeBoundingSphere();const material=new T.MeshStandardMaterial({color:new T.Color().setRGB(...part.color),metalness:part.metalness,roughness:part.roughness,envMapIntensity:part.metalness>.25?.95:.55,side:T.DoubleSide});if(part.part){for(let v=0;v<4;v++){let mat=v?material.clone():material;if(part.name==='Safety vest')mat.color.setRGB(...[[.92,.57,.022],[.95,.19,.04],[.50,.72,.04],[.82,.67,.05]][v]);else if(part.name==='Skin'&&v)mat.color.setRGB(...[[.60,.36,.23],[.32,.15,.08],[.76,.49,.30],[.20,.08,.04]][v]);else if(part.name==='Uniform'&&v)mat.color.setRGB(...[[.045,.12,.19],[.035,.18,.21],[.105,.15,.22],[.10,.11,.12]][v]);const key=part.part+v;if(!workerAssets.has(key))workerAssets.set(key,[]);workerAssets.get(key).push({g,material:mat,cast:true,receive:true,pool:null,capacity:0})}}else assets.push({g,material,cast:true,receive:true,pool:null,capacity:0})}

 // Textured GLB-derived actors, exported offline into core-compatible indexed meshes.
 // No loader add-ons, no network CDN and no gameplay state changes.
 const realForks=new Map(),realWorkers=[],realMonitors=[],realCarry=[];let realSeated=null;let realForkMeta=null,realDisposed=false;
 const modelRoot='assets/real-models/';
 const realTextures=[];
 const getFile=async(name,type)=>{const response=await fetch(modelRoot+name);if(!response.ok)throw Error(name+' '+response.status);return type==='json'?response.json():response.arrayBuffer()};
 const realTexture=async(name,color)=>{const t=await new T.TextureLoader().loadAsync(modelRoot+name);if(realDisposed){t.dispose();throw Error('disposed')}if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()||1);realTextures.push(t);return t};
 async function realMaterial(prefix,ext){const [map,normalMap,mr]=await Promise.all([realTexture(prefix+'-base.jpg',true),realTexture(prefix+'-normal.'+ext,false),realTexture(prefix+'-mr.'+ext,false)]);return new T.MeshStandardMaterial({map,normalMap,metalnessMap:mr,roughnessMap:mr,metalness:1,roughness:1,envMapIntensity:1.05,side:T.FrontSide})}
 function realGeometry(p,n,uv,ix,material,group){const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,x=>x/10000),3));
  geo.setAttribute('normal',new T.BufferAttribute(Float32Array.from(n,x=>x/10000),3));
  geo.setAttribute('uv',new T.BufferAttribute(Float32Array.from(uv,x=>x/65535),2));
  geo.setIndex(new T.BufferAttribute(ix,1));geo.computeBoundingSphere();
  return {g:geo,material,cast:true,receive:true,pool:null,capacity:0,shadowGroup:group};
 }
 async function loadRealFork(){try{const [meta,mat]=await Promise.all([getFile('forklift.json','json'),realMaterial('forklift','jpg')]);
  const parts=await Promise.all(Object.entries(meta).map(async([k,v])=>{const file=await getFile('forklift-'+k+'.bin');const len=v.vertices;return [k,realGeometry(new Int16Array(file,0,len*3),new Int16Array(file,len*6,len*3),new Uint16Array(file,len*12,len*2),new Uint16Array(file,len*16,v.indices),mat,'forklift')]}));
  if(realDisposed){parts.forEach(([,b])=>b.g.dispose());mat.dispose();return}for(const [k,b] of parts)realForks.set(k,b);realForkMeta=meta;
 }catch(error){console.warn('Detailed forklift fallback:',error.message)}}
 async function loadRealWorker(){try{const [meta,uv,ix,mat]=await Promise.all([getFile('worker.json','json'),getFile('worker-uv.bin'),getFile('worker-indices.bin'),realMaterial('worker','jpg')]);
  const frames=await Promise.all(Array.from({length:meta.frames},async (_,i)=>{const buf=await getFile('worker-pose-'+String(i).padStart(2,'0')+'.bin');return realGeometry(new Int16Array(buf,0,meta.vertices*3),new Int16Array(buf,meta.vertices*6,meta.vertices*3),new Uint16Array(uv),new Uint16Array(ix),mat,'worker')}));
  if(realDisposed){frames.forEach(b=>b.g.dispose());mat.dispose();return}realWorkers.push(...frames);
  const decodeWorker=async(name)=>{const buf=await getFile(name);return realGeometry(new Int16Array(buf,0,meta.vertices*3),new Int16Array(buf,meta.vertices*6,meta.vertices*3),new Uint16Array(uv),new Uint16Array(ix),mat,'worker')};
  const [carry,seated]=await Promise.all([Promise.all(Array.from({length:meta.carryFrames||0},(_,i)=>decodeWorker('worker-carry-'+String(i).padStart(2,'0')+'.bin'))),meta.seated?decodeWorker('worker-seated.bin'):null]);
  if(realDisposed){carry.forEach(b=>b.g.dispose());seated?.g.dispose();return}realCarry.push(...carry);realSeated=seated;
  if(meta.idle){const [idle,carryIdle]=await Promise.all([decodeWorker('worker-idle.bin'),decodeWorker('worker-carry-idle.bin')]);realWorkers.push(idle);realCarry.push(carryIdle)}

  try{const monitorMap=await realTexture('supervisor-base.jpg',true);const monitorMaterial=mat.clone();monitorMaterial.map=monitorMap;for(const b of realWorkers)realMonitors.push({...b,material:monitorMaterial,pool:null,capacity:0})}catch{}
 }catch(error){console.warn('Detailed worker fallback:',error.message)}}
 loadRealFork();loadRealWorker();
 const colorConvert=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
 // === STAGE 1A START ===
 // Task 6: apply concrete maps only to the experimental floor
 function applyConcrete030(mat){
   if(concreteStatus!=='ambientcg-concrete030')return;
   mat.map=concreteMaps.color;
   mat.normalMap=concreteMaps.normal;
   // === STAGE 1A-FIX START ===
   // 2: polished dielectric concrete with subtler normals
   mat.normalScale.set(.10,.10);
   mat.roughnessMap=concreteMaps.roughness;
   // === STAGE 1B START ===
   // 1A follow-up: neutral industrial concrete luminance
   mat.color.setRGB(1.15,1.15,1.15);
   // === STAGE 1B END ===
   mat.roughness=.48;mat.metalness=0;
   mat.envMapIntensity=1.10;mat.needsUpdate=true;
   // === STAGE 1A-FIX END ===
 }
 // === STAGE 1A END ===
 function fromMesh(m){
  let cached=meshCache.get(m);if(cached)return cached;
  const raw=m.data;if(!raw||!raw.length)return null;
  const n=raw.length/9,positions=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Float32Array(n*3),uvs=new Float32Array(n*2);let i=0;
  for(let j=0;j<n;j++,i+=9){let k=j*3;for(let x=0;x<3;x++){positions[k+x]=raw[i+x];normals[k+x]=raw[i+3+x];colors[k+x]=colorConvert(Math.min(1,Math.max(0,raw[i+6+x])))}let nx=Math.abs(raw[i+3]),ny=Math.abs(raw[i+4]),nz=Math.abs(raw[i+5]);if(ny>=nx&&ny>=nz){uvs[j*2]=raw[i]*1.15;uvs[j*2+1]=raw[i+2]*1.15}else if(nx>=nz){uvs[j*2]=raw[i+2]*1.25;uvs[j*2+1]=raw[i+1]*1.25}else{uvs[j*2]=raw[i]*1.25;uvs[j*2+1]=raw[i+1]*1.25}}
  // === STAGE 1A-FIX START ===
  // 2: repeat texture every 4 m; maintain continuity across 8 m chunks
  if(m.look==='concrete030')for(let j=0;j<uvs.length;j++)uvs[j]*=.25/1.15;
  // === STAGE 1A-FIX END ===
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('color',new T.BufferAttribute(colors,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));g.computeBoundingSphere();
  // === STAGE 1B START ===
  // Task 3: exact sign UVs, not world-space tiled UVs
  if(m.stage1bSignUV?.length===n*2)g.setAttribute('uv',new T.BufferAttribute(m.stage1bSignUV,2));
  // === STAGE 1B END ===
  const look=m.look||'generic',alpha=m.transparent||1,glass=alpha<1;
  // Reflection approximation for office glazing without expensive transmission or an extra render pass.
  let mat=new T.MeshStandardMaterial({vertexColors:true,roughness:glass?.13:look==='floor'?.39:look==='steel'?.44:look==='card'?.8:.68,metalness:glass?.12:look==='steel'?.28:look==='floor'?.08:0,envMapIntensity:glass?1.15:look==='floor'?.75:look==='steel'?.8:.32,map:glass?null:look==='floor'?textures.floor:look==='card'?textures.card:textures.generic,side:T.DoubleSide,transparent:glass,opacity:alpha,depthWrite:!glass});
  // === STAGE 1A START ===
  // Task 6: material isolation and LED emissive
  if(look==='concrete030'){
    mat.map=textures.floor;mat.roughness=.58;mat.metalness=0;
    // === STAGE 1A-FIX START ===
    // 2: preserve fallback material without misleading PBR status
    mat.envMapIntensity=.85;
    // === STAGE 1A-FIX END ===
    concreteMaterials.add(mat);applyConcrete030(mat);
  }
  if(look==='paint'){mat.map=null;mat.roughness=.76;mat.metalness=0;}
  if(m.lamp){mat.emissive.setHex(0xffffff);mat.emissiveIntensity=m.stageLED?2.2:.5;}
  if(m.stageLED){mat.map=null;mat.roughness=.5;mat.metalness=0;}
  // === STAGE 1A END ===
  // === STAGE 1B START ===
  // Tasks 3/4: readable sign and self-lit office screens, glass reflection
  if(m.stage1bSignUV||m.stage1bScreen){
    mat.dispose();
    mat=new T.MeshBasicMaterial({vertexColors:!m.stage1bSignUV,color:0xffffff,
      map:m.stage1bSignUV?(textures.signAtlas||null):null,side:T.DoubleSide,toneMapped:false});
  }
  if(m.stage1bGlass){mat.roughness=.18;mat.envMapIntensity=.95;}
// === STAGE 1C START ===
// 13: low-opacity reflective film, separate material from office glass
  if(m.stage1cFilm){
    mat.map=null;mat.roughness=.24;mat.metalness=0;
    mat.envMapIntensity=1.05;mat.side=T.FrontSide;
    mat.depthWrite=false;mat.transparent=true;
  }
// === STAGE 1C END ===
  // === STAGE 1B END ===
    // === STAGE 1A-FIX START ===
  // 3: record policy groups for live diagnostics
  cached={g,material:mat,cast:!m.noShadow&&!m.transparent,receive:!m.transparent,pool:null,capacity:0,shadowGroup:m.shadowGroup||(m.blender?'forklift':null)};
  // === STAGE 1A-FIX END ===
  meshCache.set(m,cached);return cached
 }
 const matrix=new T.Matrix4(),batches=new Map();let currentQuality=-1,currentSize=[0,0],lastCount=0,renderFrame=0,updatedInstances=0,lastShadowEye=null;
 function addBatch(map,b,pose){if(!b)return;let list=map.get(b);if(!list){list=[];map.set(b,list)}list.push(pose)}
 // Apply the shadow policy to registered meshes only. Never blindly enable shadows for glass, floors or roofs.
 function applyShadowPolicy(root){
   root.traverse(object=>{
     if(!object.isMesh)return;
     const policy=object.userData.warehouseShadowPolicy;
     if(!policy)return;
     object.castShadow=policy.cast===true;
     object.receiveShadow=policy.receive===true;
   });
 }
 function updateBatch(b,poses,quality){
  let recreated=false;if(!b.pool||b.capacity<poses.length){if(b.pool){scene.remove(b.pool);b.pool.dispose()}b.capacity=Math.max(4,2**Math.ceil(Math.log2(poses.length)));b.pool=new T.InstancedMesh(b.g,b.material,b.capacity);b.pool.instanceMatrix.setUsage(T.DynamicDrawUsage);b.pool.frustumCulled=false;b.pool.userData.warehouseShadowPolicy={cast:!!b.cast,receive:!!b.receive};applyShadowPolicy(b.pool);scene.add(b.pool);recreated=true}
  let o=b.pool,previous=b.previousCount||0,changed=recreated;const gpu=o.instanceMatrix.array;o.visible=true;o.count=poses.length;
  for(let i=0;i<poses.length;i++){const pose=poses[i],base=i*16;let differs=recreated||i>=previous;for(let j=0;!differs&&j<16;j++)if(gpu[base+j]!==Math.fround(pose[j]))differs=true;if(differs){o.setMatrixAt(i,matrix.fromArray(pose));changed=true;updatedInstances++}}
  if(changed)o.instanceMatrix.needsUpdate=true;b.previousCount=poses.length;active.add(b)
 }
 function render(commands,proj,view,eye,quality,width,height){
   if(currentSize[0]!==width||currentSize[1]!==height){renderer.setSize(width,height,false);currentSize=[width,height]}
   const qualityChanged=quality!==currentQuality;renderFrame++;updatedInstances=0;
   // Keep shadows enabled on every GPU profile; reduce the texture resolution on weaker devices.
      // === STAGE 1A-FIX START ===
   // 3: High remains 2048 when GPU permits; tighten mobile shadow area
   const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(global.navigator?.userAgent||'')||(global.navigator?.maxTouchPoints>1&&global.matchMedia?.('(pointer:coarse)').matches);
   const requestedShadowSize=quality>=2?2048:quality===1?1024:512;
   const shadowSize=Math.min(requestedShadowSize,renderer.capabilities?.maxTextureSize||requestedShadowSize);
   const shadowSpan=quality>=2?(mobile?18:24):quality===1?(mobile?15:19):15;
   // === STAGE 1A-FIX END ===
   if(qualityChanged){renderer.shadowMap.enabled=true;if(sun.shadow.mapSize.x!==shadowSize){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize)}Object.assign(sun.shadow.camera,{left:-shadowSpan,right:shadowSpan,bottom:-shadowSpan,top:shadowSpan});sun.shadow.camera.updateProjectionMatrix();sun.castShadow=true;currentQuality=quality}
   camera.projectionMatrix.fromArray(proj);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.matrixWorldInverse.fromArray(view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.matrix.copy(camera.matrixWorld);camera.position.setFromMatrixPosition(camera.matrixWorld);
   // Follow the viewed region using the camera's forward direction, with texel-grid snapping to reduce shadow shimmer.
   const forwardX=-camera.matrixWorld.elements[8],forwardZ=-camera.matrixWorld.elements[10],lookAhead=8;
   const step=2*shadowSpan/shadowSize,fx=Math.round((eye[0]+forwardX*lookAhead)/step)*step,fz=Math.round((eye[2]+forwardZ*lookAhead)/step)*step;
   const shadowMove=!lastShadowEye||Math.hypot(fx-lastShadowEye[0],fz-lastShadowEye[1])>0.75;
   const cadence=quality>=2?2:quality===1?3:4;
   if(qualityChanged||shadowMove||renderFrame%cadence===0){
      // === STAGE 1A-FIX START ===
      // 3: keep moving light at the same tuned elevation
      sun.position.set(fx-16,24,fz-12);
      // === STAGE 1A-FIX END ===
sun.target.position.set(fx,0,fz);sun.target.updateMatrixWorld();sun.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;lastShadowEye=[fx,fz]}
   for(const b of active){if(b.pool)b.pool.visible=false;const poses=batches.get(b);if(poses)poses.length=0}active.clear();const batch=batches;
   for(const {m,pose} of commands){
          // === STAGE 1A-FIX START ===
     // 3: label existing forklift batches for shadow verification
if(m.realWorkerPose!==undefined&&realWorkers.length&&quality>=1)addBatch(batch,(m.realMonitor&&realMonitors.length?realMonitors:realWorkers)[m.realWorkerPose%realWorkers.length],pose);
     else if(m.realCarryPose!==undefined&&realCarry.length&&quality>=1)addBatch(batch,realCarry[m.realCarryPose%realCarry.length],pose);
     else if(m.realWheel&&realForkMeta&&quality>=1)addBatch(batch,realForks.get(m.realWheel),pose);
     else if(m.realFork&&realForkMeta&&quality>=1)addBatch(batch,realForks.get('fork'),pose);
     else if(m.blender&&quality>=1&&realForkMeta){addBatch(batch,realForks.get('body'),pose);if(m.driver){const driverPose=new T.Matrix4().fromArray(pose).multiply(new T.Matrix4().makeTranslation(0,.09,-.27)).toArray();addBatch(batch,realSeated||fromMesh(m.driver),realSeated?new T.Matrix4().fromArray(pose).multiply(new T.Matrix4().makeTranslation(0,-.035,-.54)).toArray():driverPose)}}
     else if(m.blender&&quality>=1){for(const b of assets){b.shadowGroup='forklift';addBatch(batch,b,pose)}if(m.driver)addBatch(batch,fromMesh(m.driver),pose)}
     // === STAGE 1A-FIX END ===
     else if(m.workerParts&&quality>=1&&workerAssets.size){for(const key of m.workerParts)for(const b of workerAssets.get(key+(m.workerVariant||0))||[])addBatch(batch,b,pose)}
     else addBatch(batch,fromMesh(m),pose)
   }
   for(const [b,poses] of batch)if(poses.length)updateBatch(b,poses,quality);
   renderer.render(scene,camera);lastCount=renderer.info.render.calls;return lastCount
 }
 return {render,dispose(){realDisposed=true;for(const t of realTextures)t.dispose();const geometries=new Set(),materials=new Set();for(const b of [...batches.keys(),...assets,...[...workerAssets.values()].flat(),...realForks.values(),...realWorkers,...realMonitors,...realCarry,...(realSeated?[realSeated]:[])]){if(b.pool){scene.remove(b.pool);b.pool.dispose()}geometries.add(b.g);materials.add(b.material)}for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
  // === STAGE 1A START ===
  // Task 5: dispose locally loaded maps
concreteDisposed=true;for(const t of [...Object.values(textures),...Object.values(concreteMaps)])t.dispose();concreteMaterials.clear();
  // === STAGE 1A END ===
pmrem?.dispose();renderer.dispose();batches.clear();active.clear()},get realCarryReady(){return realCarry.length>=8},get realSeatedReady(){return !!realSeated},get realMonitorReady(){return realMonitors.length>=12},get realWorkerReady(){return realWorkers.length>=12},get realForkReady(){return !!realForkMeta},get realForkMeta(){return realForkMeta},get info(){return renderer.info},get calls(){return lastCount},get updatedInstances(){return updatedInstances},get environmentStatus(){return environmentStatus},
  // === STAGE 1A START ===
  // Task 5: concrete texture status getter
  get concreteStatus(){return concreteStatus},
  // === STAGE 1A-FIX START ===
  // 3: runtime checks of textures, rendered shadow map and batches
  get pbrStatus(){
    const loadedMaps=['color','normal','roughness'].filter(k=>!!concreteMaps[k]?.image).length;
    const material=[...concreteMaterials].find(m=>m.map===concreteMaps.color);
    const appliedMaps=material?Number(material.map===concreteMaps.color)+Number(material.normalMap===concreteMaps.normal)+Number(material.roughnessMap===concreteMaps.roughness):0;
    const visible=group=>[...active].filter(b=>b.shadowGroup===group&&b.pool?.visible);
    const receives=group=>{const items=visible(group);return items.length?items.every(b=>b.pool.receiveShadow):null;};
    const casts=group=>{const items=visible(group);return items.length?items.every(b=>b.pool.castShadow):null;};
    return {loadedMaps,appliedMaps,anisotropy:concreteMaps.color?.anisotropy||0,
      shadowEnabled:renderer.shadowMap.enabled&&sun.castShadow,
      shadowSize:sun.shadow.map?.width||0,configuredShadowSize:sun.shadow.mapSize.x,
      floorReceives:receives('floor'),rackReceives:receives('rack'),rackCasts:casts('rack'),
      forkliftReceives:receives('forklift'),forkliftCasts:casts('forklift')};
  }
  // === STAGE 1A-FIX END ===
  // === STAGE 1A END ===
};
};
})(window);
