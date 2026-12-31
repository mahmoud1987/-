'use strict';
const {Sim,levels,barriers,dist,bounds,rackCenters,rackX,guards,receivingRacks,slots,shelfHeights,storageRacks,zoneCenters,rackRows}=WarehouseSim,sim=new Sim(),$=id=>document.getElementById(id),canvas=$('scene'),input={};
function chooseGraphicsContext(){const options={alpha:false,antialias:true,powerPreference:'high-performance'};try{const g2=canvas.getContext('webgl2',options);if(g2)return g2}catch{}try{return canvas.getContext('webgl',options)||canvas.getContext('experimental-webgl',options)}catch{return null}}
const gl=chooseGraphicsContext();
let selectedRole='driver',quality=gl?3:0;
if(!gl)quality=0;
const qualityConfig=[{scale:.76,detail:12,view:38},{scale:1,detail:18,view:48},{scale:1.35,detail:25,view:65},{scale:1.75,detail:32,view:72}];
let resolutionFactor=1,perfSamples=0,perfSum=0,perfLast=0,contextLost=false,rawGeneration=0,rawReady=false,graphicsName=gl?'initializing':'canvas2d';
function resetGraphicsSampling(){resolutionFactor=1;perfSamples=perfSum=perfLast=0}
function adaptiveRenderScale(now,playing){if(!gl||!playing){perfSamples=perfSum=perfLast=0;return resolutionFactor}if(perfLast){const dt=now-perfLast;if(dt>0&&dt<250){perfSum+=dt;perfSamples++}}perfLast=now;if(perfSamples>=45){const avg=perfSum/perfSamples,target=quality>=2?29:32;if(avg>target*1.17)resolutionFactor=Math.max(.62,resolutionFactor*.9);else if(avg<target*.76)resolutionFactor=Math.min(1,resolutionFactor*1.05);perfSamples=perfSum=0}return resolutionFactor}
function isMobileGraphicsDevice(){
  if(navigator.userAgentData?.mobile===true)return true;
  if(/Android|iPhone|iPad|iPod|Mobile|IEMobile/i.test(navigator.userAgent||''))return true;
  const touch=navigator.maxTouchPoints||0,coarse=typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches;
  return touch>1&&(coarse||/Mac/i.test(navigator.platform||''));
}
function renderDimensions(now){
  const w=Math.max(1,canvas.clientWidth||1),h=Math.max(1,canvas.clientHeight||1);
  const isMobile=isMobileGraphicsDevice();
  const pixelRatio=Math.min(Math.max(0.5,Number(window.devicePixelRatio)||1),isMobile?1.25:1.75);
  const base=Math.min(pixelRatio,gl?qualityConfig[quality].scale:.9);
  const factor=adaptiveRenderScale(now,sim.mode==='playing');
  const pixelCap=gl?(quality===3?2600000:quality===2?1900000:1350000):800000;
  const scale=Math.min(base*factor,Math.sqrt(pixelCap/(w*h)));
  // Physical pixel dimensions. The Three renderer uses DPR=1 to avoid multiplying again.
  return {aspect:w/h,width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),pixelRatio};
}
Object.defineProperty(window,'warehouseGraphicsStatus',{configurable:true,get:()=>({renderer:graphicsName,quality,resolutionFactor,contextLost,pixelRatioCap:isMobileGraphicsDevice()?1.25:1.75,environment:threeEngine?.environmentStatus||'unavailable',realCarry:!!threeEngine?.realCarryReady,realSeated:!!threeEngine?.realSeatedReady,realMonitor:!!threeEngine?.realMonitorReady,realWorker:!!threeEngine?.realWorkerReady,realForklift:!!threeEngine?.realForkReady,concrete:threeEngine?.concreteStatus||'unavailable',pbr:threeEngine?.pbrStatus||null,drawCalls:threeEngine?.calls||0,updatedInstances:threeEngine?.updatedInstances||0})});

let steeringPreference='auto';try{steeringPreference=localStorage.getItem('warehouse-steering')||'auto'}catch{}
let lang='ar',cameraMode=0,cabYaw=0,cabPitch=-.10,wheelAngle=0,wheelVisual=0,wheelPointer=null,wheelPrev=0,muted=false,soundCtx,motor,gain,last=0,navState='intro',toastTimer,scoreCarry=0;try{lang=localStorage.getItem('warehouse-lang')||'ar';muted=localStorage.getItem('warehouse-muted')==='1'}catch{}
const tr={
 ar:{walkControls:['أمام','يسار','خلف','يمين'],cancelReturn:'إلغاء العودة',returnCanceled:'تم إلغاء العودة',returning:'جاري العودة الآلية…',autoReturn:'عودة آلية',returned:'تمت العودة إلى مكان آمن',returnFailed:'لا يوجد مكان آمن قريب',chooseRole:'اختر دورك',driverRole:'سائق الرافعة',workerRole:'عامل مستودع',supervisorWatching:'المراقب يتابع',supervisorChecked:'مهام تمت متابعتها',monitorRole:'مدير المراقبة',crateApproach:'اتجه إلى الكرتون المحدد على الأرض',crateReady:'اقتربت؛ اضغط لالتقاط الكرتون',crateDeliverApproach:'انقل الكرتونتين إلى المكان المحدد',crateDeliverReady:'وصلت؛ سلّم الكرتونتين',cratePicked:'تم التقاط الكرتون',crateDropped:'تم وضع الكرتون على الأرض',cratesDelivered:'تم تسليم الكرتونتين',pickCrate:'التقاط كرتون',deliverCrates:'تسليم الكرتونتين',dropCrate:'وضع كرتون',carriedCrates:'كراتين محمولة',workerApproach:'اتجه إلى علامة الفحص الصفراء',workerReady:'وصلت؛ اضغط فحص',workerChecked:'تم فحص الموقع بنجاح',inspect:'فحص الموقع',monitorInfo:'مراقبة افتراضية لحركة المستودع',deskReady:'أنت قرب الكرسي؛ اضغط للجلوس',deskApproach:'اذهب إلى كرسي المكتب لفتح الكاميرات',deskSit:'جلست في المكتب',deskStand:'قمت من المكتب',sitDesk:'الجلوس على المكتب',standDesk:'القيام من المكتب',office:'مكتب المدير',cameraZone:'كاميرا المنطقة',people:'عمال',vehicles:'رافعات',live:'بث افتراضي مباشر',help:'طلب مساعدة',helperAssigned:'تم تكليف سائق من الفريق',helperUnavailable:'لا توجد رافعة متاحة أو طريق مفتوح الآن',helperWorking:'الفريق ينقل الحمولة',helperDelivered:'الفريق سلّم الحمولة للرف المطلوب',teamDone:'تسليمات الفريق',quality:'جودة الرسوم',qualityNames:['منخفضة','متوسطة','عالية','فائقة'],score:'النقاط',speed:'السرعة',health:'السلامة',map:'خريطة المستودع',openMap:'فتح الخريطة',closeMap:'إغلاق الخريطة',fullMap:'المستودع بالكامل',nearMap:'تكبير المنطقة',walkOut:'نزلت من الرافعة',boarded:'ركبت الرافعة',walkBoard:'اقتربت من الرافعة؛ اضغط للركوب',walkExplore:'تجوّل بحرية؛ الرافعة باللون الأصفر على الخريطة',walkBack:'اقترب من الرافعة أولًا',stopToWalk:'توقف قبل النزول',noExit:'لا يوجد مكان للنزول هنا',walk:'تجول سيرًا',board:'ركوب الرافعة',exitVehicle:'النزول من الرافعة',truckMarker:'الرافعة',run:'جري',distance:'المسافة',regions:{north:'الشمال',middle:'الوسط',south:'الجنوب'},mapPlayer:'موقعك',mapPickup:'حمولة',mapDelivery:'الرف المطلوب',brake:'فرامل',raise:'رفع',lower:'خفض',action:'التقاط / تسليم',welcome:'مهارتك تبدأ من هنا',intro:'التقط البالتة من الأرض، وارفعها ثم انقلها إلى خانة الرف الخضراء. طابق ارتفاع الشوك وافتح التحرير بعد إدخالها. اسحب الشاشة للنظر حولك.',levels:'6 مراحل',mobile:'جوال + كمبيوتر',play:'ابدأ اللعب',free:'لعب حر',disclaimer:'لعبة ترفيهية وليست تدريبًا تشغيليًا معتمدًا.',resume:'متابعة',restart:'إعادة المرحلة',home:'القائمة الرئيسية',next:'المرحلة التالية',finish:'العودة للقائمة',pause:'إيقاف مؤقت',mission:'المهمة',freeplay:'لعب حر',pickup:'التقط الحمولة',deliver:'انقل الحمولة',approach:'اتبع العلامة الصفراء والخريطة',drop:'اتجه نحو الرف الأخضر المطلوب',raiseShelf:'ارفع الشوك إلى الارتفاع المطلوب',lowerShelf:'اخفض الشوك إلى مستوى الرف',alignShelf:'حاذِ الحمولة مع الخانة الخضراء وأدخلها ببطء',releaseShelf:'الحمولة داخل الرف؛ اضغط تحرير',targetShelf:'ارتفاع الشوك المطلوب',floorNames:['الدور الأول','الدور الثاني','الدور الثالث'],readyPick:'الشوك بمحاذاة البالتة؛ اضغط تثبيت',alignFork:'وجّه الشوك تحت البالتة الصفراء وتوقف',lowerFork:'اخفض الشوك إلى مستوى البالتة',raiseLoad:'الحمولة مثبتة؛ اضغط ↑ لرفعها',raiseMove:'ارفع الحمولة قليلًا قبل القيادة',lowerLoad:'داخل منطقة التسليم؛ اخفض الحمولة ↓',releaseLoad:'الحمولة على الأرض؛ اضغط تحرير',engaged:'تم إدخال الشوك؛ ارفع الحمولة',disengaged:'تم سحب الشوك',secureBtn:'تثبيت الحمولة',releaseBtn:'تحرير الحمولة',raiseBtn:'ارفع الشوك ↑',readyDrop:'جاهز! اضغط تسليم',near:'اقترب أكثر بالجزء الأمامي للرافعة وتوقف',picked:'تم التقاط الحمولة!',delivered:'تم التسليم! +100 نقطة ومكافأة',collision:'انتبه! اصطدام',wallhit:'⚠ اصطدام بالحائط',rackhit:'⚠ اصطدام بالرفوف',cartonhit:'📦 اصطدام بالكرتونة! تحركت الحمولة',cartonblocked:'📦 اصطدام بالكرتونة!',timeup:'انتهى الوقت',damage:'انتهت نقاط السلامة',won:'أحسنت! اكتملت المرحلة',lost:'حاول مرة أخرى',best:'أفضل نتيجة',points:'نقطة',total:'النتيجة الإجمالية',complete:'أكملت جميع المراحل!',go:'ابدأ من جديد',guide:'التقط من الأرض، ارفع للارتفاع المحدد، وأدخل الحمولة في الرف الأخضر ثم حرّرها.',paused:'توقف الوقت والحركة أثناء الإيقاف.',cab:'وضع السائق',liftLevel:'ارتفاع الشوك',gear:'الحركة',recenter:'توسيط الرؤية',turnWheel:'لف الدركسيون',horn:'زمارة',wheelMode:'دركسيون',arrowMode:'أسهم',switchControl:'تبديل طريقة التحكم',walkCam:['من الخلف','من الجانب','من الأعلى','من منظور الشخصية','من الأمام'],cam:['كاميرا خلفية','كاميرا جانبية','كاميرا علوية','كاميرا داخلية']},
 en:{walkControls:['Forward','Left','Back','Right'],cancelReturn:'Cancel return',returnCanceled:'Return canceled',returning:'Returning automatically…',autoReturn:'Auto return',returned:'Returned to a safe location',returnFailed:'No safe nearby location',chooseRole:'Choose your role',driverRole:'Forklift driver',workerRole:'Warehouse worker',supervisorWatching:'Supervisor watching',supervisorChecked:'Tasks observed',monitorRole:'Control room manager',crateApproach:'Walk to the marked carton on the floor',crateReady:'Close to carton; press Pick up',crateDeliverApproach:'Carry both cartons to the marked destination',crateDeliverReady:'Arrived; deliver both cartons',cratePicked:'Carton picked up',crateDropped:'Carton placed on floor',cratesDelivered:'Both cartons delivered',pickCrate:'Pick up carton',deliverCrates:'Deliver cartons',dropCrate:'Put carton down',carriedCrates:'Carried cartons',workerApproach:'Walk to the yellow inspection marker',workerReady:'Arrived; press Inspect',workerChecked:'Inspection complete',inspect:'Inspect location',monitorInfo:'Virtual live warehouse surveillance',deskReady:'Near the chair; press Sit',deskApproach:'Walk to the office chair to open the cameras',deskSit:'Seated at the desk',deskStand:'Left the desk',sitDesk:'Sit at desk',standDesk:'Stand up',office:'Manager office',cameraZone:'Zone camera',people:'Workers',vehicles:'Forklifts',live:'VIRTUAL LIVE',help:'Request help',helperAssigned:'A team driver has been assigned',helperUnavailable:'No available forklift or clear route right now',helperWorking:'Team driver is moving the load',helperDelivered:'Team delivered the load to its shelf',teamDone:'Team deliveries',quality:'Graphics quality',qualityNames:['Low','Medium','High','Ultra'],score:'Score',speed:'Speed',health:'Safety',map:'Warehouse map',openMap:'Open map',closeMap:'Close map',fullMap:'Entire warehouse',nearMap:'Zoom to area',walkOut:'You exited the forklift',boarded:'You boarded the forklift',walkBoard:'Close to forklift; press Board',walkExplore:'Walk freely; the forklift is yellow on the map',walkBack:'Approach the forklift first',stopToWalk:'Stop before exiting',noExit:'No room to exit here',walk:'On foot',board:'Board forklift',exitVehicle:'Exit forklift',truckMarker:'Forklift',run:'Run',distance:'Distance',regions:{north:'North',middle:'Center',south:'South'},mapPlayer:'You',mapPickup:'Pickup',mapDelivery:'Target rack',brake:'Brake',raise:'Raise',lower:'Lower',action:'Pick / deliver',welcome:'Your shift starts here',intro:'Pick up the pallet from the floor. Carry it to the green rack slot, match the fork height, enter it and release. Drag the screen to look around.',levels:'6 levels',mobile:'Mobile + PC',play:'Start game',free:'Free play',disclaimer:'Entertainment simulation; not certified operational training.',resume:'Resume',restart:'Restart level',home:'Main menu',next:'Next level',finish:'Back to menu',pause:'Paused',mission:'MISSION',freeplay:'FREE PLAY',pickup:'Pick up pallet',deliver:'Deliver pallet',approach:'Follow the yellow marker and map',drop:'Drive to the highlighted green rack',raiseShelf:'Raise forks to the required shelf height',lowerShelf:'Lower forks to the shelf height',alignShelf:'Align the load and enter the green shelf slowly',releaseShelf:'Load inside shelf; press Release',targetShelf:'Required fork height',floorNames:['Level 1','Level 2','Level 3'],readyPick:'Forks aligned; press Engage',alignFork:'Align forks under the yellow pallet and stop',lowerFork:'Lower the forks to pallet level',raiseLoad:'Engaged; press ↑ to lift the load',raiseMove:'Raise the load slightly before driving',lowerLoad:'In delivery bay; lower the load ↓',releaseLoad:'Load on floor; press Release',engaged:'Forks engaged; raise the load',disengaged:'Forks withdrawn',secureBtn:'Engage pallet',releaseBtn:'Release pallet',raiseBtn:'Raise forks ↑',readyDrop:'Ready! Press Deliver',near:'Bring the forks closer and stop',picked:'Pallet picked up!',delivered:'Delivered! +100 points and bonus',collision:'Watch out! Collision',wallhit:'⚠ Wall collision',rackhit:'⚠ Rack collision',cartonhit:'📦 Cargo collision! Load shifted',cartonblocked:'📦 Cargo collision!',timeup:'Time expired',damage:'Safety points depleted',won:'Great work! Level complete',lost:'Try again',best:'Best score',points:'points',total:'Total score',complete:'All levels complete!',go:'Play again',guide:'Engage on the floor, lift to the required height and release within the green shelf.',paused:'Time and motion stop while paused.',cab:'CAB VIEW',liftLevel:'Fork height',gear:'Gear',recenter:'Center view',turnWheel:'Turn steering wheel',horn:'Horn',wheelMode:'Wheel',arrowMode:'Arrows',switchControl:'Switch steering control',walkCam:['Behind','Side','Overhead','First person','Front'],cam:['Follow camera','Side camera','Overhead camera','Cab camera']}
};const T=k=>tr[lang][k]||k;function store(k,v){try{localStorage.setItem(k,v)}catch{}}function best(){try{return Number(localStorage.getItem('warehouse-best')||0)}catch{return 0}}function record(){if(scoreCarry+sim.score>best())store('warehouse-best',String(scoreCarry+sim.score))}
function setQuality(){quality=gl?3:0;resetGraphicsSampling();paintQuality()}function paintQuality(){const title=T('quality')+': '+tr[lang].qualityNames[quality];$('qualityIntro').textContent=title;$('qualityPause').textContent=title} $('qualityIntro').onclick=$('qualityPause').onclick=()=>setQuality((quality+1)%4);
function translate(){paintQuality();document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.querySelectorAll('[data-t]').forEach(e=>e.textContent=T(e.dataset.t));$('lang').textContent=lang==='ar'?'EN':'ع';$('best').textContent=T('best')+' : '+best()+' '+T('points');updateHUD();if(sim.mode==='paused')showMenu('paused');else if(sim.mode==='won'||sim.mode==='lost')showMenu(sim.mode)}
$('lang').onclick=()=>{lang=lang==='ar'?'en':'ar';store('warehouse-lang',lang);translate()};
function initAudio(){if(!soundCtx){try{soundCtx=new (window.AudioContext||window.webkitAudioContext)();motor=soundCtx.createOscillator();motor.type='triangle';gain=soundCtx.createGain();gain.gain.value=0;motor.connect(gain).connect(soundCtx.destination);motor.start()}catch{}}if(soundCtx?.state==='suspended')soundCtx.resume().catch(()=>{})}
function beep(freq=550,len=.12,vol=.08){if(muted||!soundCtx)return;try{let o=soundCtx.createOscillator(),g=soundCtx.createGain(),n=soundCtx.currentTime;o.frequency.value=freq;o.type='sine';g.gain.setValueAtTime(vol,n);g.gain.exponentialRampToValueAtTime(.0001,n+len);o.connect(g).connect(soundCtx.destination);o.start(n);o.stop(n+len)}catch{}}
function horn(){if(sim.mode!=='playing'||sim.role!=='driver'||sim.onFoot||muted)return;initAudio();if(!soundCtx)return;try{const t=soundCtx.currentTime,amp=soundCtx.createGain(),filter=soundCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1450;filter.Q.value=.8;amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.065,t+.022);amp.gain.setValueAtTime(.065,t+.31);amp.gain.exponentialRampToValueAtTime(.0001,t+.40);filter.connect(amp).connect(soundCtx.destination);for(const f of [365,460]){const o=soundCtx.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.98,t+.4);o.connect(filter);o.start(t);o.stop(t+.41)}}catch{}}
$('horn').onclick=horn;
function celebrate(){beep(440,.16);setTimeout(()=>beep(659,.18),130);setTimeout(()=>beep(880,.24),260)}
function setSound(){ $('sound').textContent=muted?'🔇':'🔊';store('warehouse-muted',muted?'1':'0');if(muted&&gain)gain.gain.value=0}
$('sound').onclick=()=>{muted=!muted;initAudio();setSound()};
function notify(key){$('notification').textContent=T(key);$('notification').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notification').classList.remove('visible'),1500)}
function release(){for(const k in input)input[k]=false;document.querySelectorAll('.control.active').forEach(x=>x.classList.remove('active'));sim.v=0;wheelPointer=null;wheelAngle=0;input.steer=0;}
function start(l=0,free=false,carry=0){initAudio();scoreCarry=carry;sim.startRole(selectedRole,l,free);boardingAnim=null;returnAnim=null;cameraMode=0;release();navState='playing';$('start').classList.add('hidden');$('menu').classList.add('hidden');updateHUD();camPos=null;notify('guide')}
$('startBtn').onclick=()=>start();$('freeBtn').onclick=()=>start(0,true);
function selectRole(role){selectedRole=role;for(const r of ['driver','worker','monitor']){$('role-'+r).classList.toggle('selected',r===role);$('role-'+r).setAttribute('aria-pressed',String(r===role))}$('freeBtn').classList.toggle('hidden',role==='monitor')}
for(const r of ['driver','worker','monitor'])$('role-'+r).onclick=()=>selectRole(r);
function setMonitorZone(i){if(sim.role!=='monitor'||!sim.monitorSeated)return;sim.monitorZone=i;camPos=null;cabYaw=0;cabPitch=-.10;for(let k=-1;k<4;k++)$('cctv-'+(k+1)).classList.toggle('selected',k===i);updateHUD()}
for(let k=-1;k<4;k++)$('cctv-'+(k+1)).onclick=()=>setMonitorZone(k);

function showMenu(mode){release();$('menu').classList.remove('hidden');let won=mode==='won',lost=mode==='lost';$('menuTitle').textContent=won?T(sim.level===levels.length-1?'complete':'won'):lost?T('lost'):T('pause');
 $('menuBody').textContent=won||lost?T('total')+': '+(scoreCarry+sim.score)+' '+T('points')+' · '+T('health')+' '+sim.health+'%':T('paused');
 $('resume').textContent=won?T(sim.level===levels.length-1?'finish':'next'):lost?T('go'):T('resume');$('restart').classList.toggle('hidden',!!sim.onlineMode||won&&sim.level===levels.length-1);if(won||lost)record();}
function pause(){if(sim.mode==='playing'){sim.mode='paused';showMenu('paused')}else if(sim.mode==='paused'){sim.mode='playing';$('menu').classList.add('hidden')}}
$('pause').onclick=pause;$('camera').onclick=()=>{if(boardingAnim)return;if(sim.role==='monitor'&&sim.monitorSeated){setMonitorZone(sim.monitorZone===3?-1:sim.monitorZone+1);return;}if(sim.onFoot){const seq=[0,4,1,2,3];cameraMode=seq[(seq.indexOf(cameraMode)+1)%seq.length]}else cameraMode=(cameraMode+1)%4;camPos=null;cabYaw=0;cabPitch=-.10;wheelPointer=null;wheelAngle=0;input.steer=0;$('notification').textContent=(sim.onFoot?tr[lang].walkCam:tr[lang].cam)[cameraMode];$('notification').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notification').classList.remove('visible'),1300)};
$('resume').onclick=()=>{if(sim.mode==='won'){if(sim.level===levels.length-1)return home();start(sim.level+1,false,scoreCarry+sim.score)}else if(sim.mode==='lost'){start(sim.level,sim.free,scoreCarry)}else pause()};
$('restart').onclick=()=>{if(sim.onlineMode)return;start(sim.level,sim.free,scoreCarry)};function home(){window.WarehouseOnline?.disconnect();release();returnAnim=null;boardingAnim=null;sim.mode='intro';$('menu').classList.add('hidden');$('start').classList.remove('hidden');translate()}$('home').onclick=home;
const keyMap={w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',arrowleft:'left',d:'right',arrowright:'right',q:'up',e:'down',shift:'brake'};
function mark(c,on){input[c]=on;document.querySelector('[data-control="'+c+'"]')?.classList.toggle('active',on)}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(keyMap[k]){e.preventDefault();if(sim.mode==='playing')mark(keyMap[k],true)}if(k===' '&&sim.mode==='playing'){e.preventDefault();if(!e.repeat)pressAction()}if(k==='escape'&&!e.repeat)pause();if(k==='c'&&!e.repeat)$('camera').click();if(k==='h'&&!e.repeat)horn();if(k==='f'&&!e.repeat)toggleWalk()});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(keyMap[k])mark(keyMap[k],false)});
document.querySelectorAll('[data-control]').forEach(b=>{let ps=new Set();const c=b.dataset.control;b.addEventListener('pointerdown',e=>{e.preventDefault();if(sim.mode!=='playing')return;initAudio();ps.add(e.pointerId);b.setPointerCapture(e.pointerId);mark(c,true)});const end=e=>{ps.delete(e.pointerId);if(!ps.size)mark(c,false)};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end)});
let savedDriveCamera=0,boardingAnim=null,returnAnim=null;
function animationPose(){if(!boardingAnim)return null;const a=boardingAnim,u=Math.min(1,a.t/.85),e=u*u*(3-2*u);return {x:a.from[0]+(a.to[0]-a.from[0])*e,y:a.from[1]+(a.to[1]-a.from[1])*e,z:a.from[2]+(a.to[2]-a.from[2])*e,scale:1-.24*(a.into?e:1-e),swing:Math.sin(u*Math.PI*2)*.45}}
function toggleWalk(){if(boardingAnim||returnAnim)return false;const was=sim.onFoot,old=[sim.walkX,0,sim.walkZ],seat=[sim.x-Math.sin(sim.angle)*.12,.65,sim.z-Math.cos(sim.angle)*.12];if(!sim.toggleWalk())return false;release();if(!was)savedDriveCamera=cameraMode;cameraMode=0;const side=Math.sign((sim.walkX-sim.x)*Math.cos(sim.angle)-(sim.walkZ-sim.z)*Math.sin(sim.angle))||1;boardingAnim={from:was?old:seat,to:was?seat:[sim.walkX,0,sim.walkZ],into:was,t:0,side};camPos=null;cabYaw=0;cabPitch=-.10;updateHUD();return true}
function pressAction(){if(returnAnim)return false;if(sim.role==='monitor'){if(!sim.action())return false;release();cameraMode=0;camPos=null;updateHUD();return true}if(sim.role==='worker'){const ok=sim.action();updateHUD();return ok;}if(sim.onFoot)return toggleWalk();return sim.action()}
$('workerDrop').onclick=()=>{if(!returnAnim&&sim.dropWorkerCrate())updateHUD()};$('monitorStand').onclick=()=>pressAction();$('monitorCenter').onclick=()=>{cabYaw=0;cabPitch=-.10;camPos=null};$('exitVehicle').onclick=()=>{initAudio();toggleWalk()};$('action').onclick=()=>{initAudio();pressAction()};
addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(sim.mode==='playing')pause()}});
let lookPointer=null,lookX=0,lookY=0;
canvas.addEventListener('pointerdown',e=>{if(sim.mode!=='playing')return;lookPointer=e.pointerId;lookX=e.clientX;lookY=e.clientY;canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lookX,dy=e.clientY-lookY;lookX=e.clientX;lookY=e.clientY;if(sim.role==='monitor'&&sim.monitorSeated){cabYaw=Math.max(-1.45,Math.min(1.45,cabYaw-dx*.006));cabPitch=Math.max(-.55,Math.min(.55,cabPitch+dy*.004));return}if(sim.onFoot&&cameraMode===3){sim.walkAngle-=dx*.006;cabYaw=0;cabPitch=Math.max(-.45,Math.min(.45,cabPitch+dy*.004));return}cabYaw=cameraMode===3?Math.max(-1.22,Math.min(1.22,cabYaw-dx*.006)):((cabYaw-dx*.007+Math.PI*3)%(Math.PI*2)-Math.PI);cabPitch=Math.max(-.45,Math.min(.45,cabPitch+dy*.004))});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===lookPointer)lookPointer=null});
$('centerLook').onclick=()=>{cabYaw=0;cabPitch=-.10;lookPointer=null};
canvas.addEventListener('dblclick',()=>{cabYaw=0;cabPitch=-.10;camPos=null});
const steering=$('steeringWheel'),wheelRotor=$('wheelRotor');
function useWheel(){return sim.role==='driver'&&!sim.onFoot}
$('steeringMode').onclick=()=>{steeringPreference=useWheel()?'arrows':'wheel';store('warehouse-steering',steeringPreference);wheelPointer=null;wheelAngle=0;input.steer=0;mark('left',false);mark('right',false);updateHUD()};
function updateSteering(){$('camera').title=(sim.onFoot?tr[lang].walkCam:tr[lang].cam)[cameraMode]||'';$('exitVehicle').setAttribute('aria-label',T(sim.onFoot?'board':'exitVehicle'));$('exitVehicle').title=T(sim.onFoot?'board':'exitVehicle')+' (F)';$('exitVehicle').classList.toggle('on-foot',sim.onFoot);$('exitVehicle').disabled=!!boardingAnim||sim.role!=='driver';$('horn').title=T('horn')+' (H)';$('horn').setAttribute('aria-label',T('horn'));const wheel=useWheel(),button=$('steeringMode');$('cabSteering').classList.toggle('hidden',!wheel||sim.mode!=='playing');$('app').classList.toggle('wheel-mode',wheel&&sim.mode==='playing');const icon=wheel?'◉':'◀▶';if(button.textContent!==icon)button.textContent=icon;button.setAttribute('aria-label',T('switchControl')+': '+T(wheel?'wheelMode':'arrowMode'));button.title=T('switchControl')+' · '+T(wheel?'wheelMode':'arrowMode');button.setAttribute('aria-pressed',String(wheel));button.disabled=sim.onFoot||sim.role!=='driver';$('horn').disabled=sim.onFoot||sim.role!=='driver';}
function pointerAngle(e){const b=steering.getBoundingClientRect();return Math.atan2(e.clientY-(b.top+b.height/2),e.clientX-(b.left+b.width/2))}
steering.addEventListener('pointerdown',e=>{if(sim.mode!=='playing'||!useWheel())return;e.preventDefault();e.stopPropagation();initAudio();wheelPointer=e.pointerId;wheelPrev=pointerAngle(e);wheelAngle=wheelVisual;steering.setPointerCapture(e.pointerId);input.steer=-wheelAngle/135});
steering.addEventListener('pointermove',e=>{if(e.pointerId!==wheelPointer)return;e.preventDefault();e.stopPropagation();const a=pointerAngle(e),d=Math.atan2(Math.sin(a-wheelPrev),Math.cos(a-wheelPrev));wheelPrev=a;wheelAngle=Math.max(-135,Math.min(135,wheelAngle+d*180/Math.PI));input.steer=-wheelAngle/135});
function endWheel(e){if(e.pointerId!==wheelPointer)return;wheelPointer=null;wheelAngle=0;input.steer=0}
for(const type of ['pointerup','pointercancel','lostpointercapture'])steering.addEventListener(type,endWheel);
function animateWheel(dt){let buttons=(input.right?1:0)-(input.left?1:0),target=sim.mode==='playing'?(buttons?buttons*135:wheelPointer!==null?wheelAngle:0):0;wheelVisual+=(target-wheelVisual)*Math.min(1,dt*10);if(Math.abs(target-wheelVisual)<.35)wheelVisual=target;wheelRotor.style.transform='rotate('+wheelVisual.toFixed(1)+'deg)';steering.setAttribute('aria-valuenow',Math.round(wheelVisual));}
const map=$('map'),mc=map.getContext('2d'),bigMap=$('bigMap'),bc=bigMap.getContext('2d');let mapZoom=4,mapOpen=false,mapWasPlaying=false;
function drawWarehouseMap(c,ctx,zoom=1){const w=c.width,h=c.height,zSpan=bounds.z*2/zoom,z0=Math.max(-bounds.z,Math.min(bounds.z-zSpan,sim.viewZ-zSpan/2)),pad=8,sx=(w-2*pad)/(bounds.x*2),sz=(h-2*pad)/zSpan;function xy(x,z){return [pad+(x+bounds.x)*sx,pad+(z-z0)*sz]}ctx.clearRect(0,0,w,h);ctx.fillStyle='#172c3e';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(pad,pad,w-2*pad,h-2*pad);ctx.clip();ctx.fillStyle='#263e4e';ctx.fillRect(pad,pad,w-2*pad,h-2*pad);for(const [i,center] of zoneCenters.entries()){const [,y]=xy(0,center);ctx.fillStyle='#1a3345';ctx.fillRect(pad,y-2,w-2*pad,4);if(w>250){ctx.fillStyle='#91afc3';ctx.font='bold 14px system-ui';ctx.fillText('ZONE '+(i+1),pad+10,y-8)}}for(const [x,z,ww,dd,id] of barriers){if(z<z0-3||z>z0+zSpan+3)continue;let [a,b]=xy(x-ww/2,z-dd/2);ctx.fillStyle=id?'#466f68':'#637585';ctx.fillRect(a,b,Math.max(1,ww*sx),Math.max(1,dd*sz))}for(const j of sim.jobs.slice(sim.index+(sim.carry?1:0))){let [x,z]=xy(...j.p);ctx.fillStyle='#ffc541';ctx.fillRect(x-3,z-3,6,6)}if(sim.goal){let [x,z]=xy(...sim.goal);ctx.strokeStyle=sim.carry?'#49edac':'#ffc541';ctx.lineWidth=w>250?4:2;ctx.beginPath();ctx.arc(x,z,w>250?11:6,0,7);ctx.stroke()}for(const j of sim.completed){let [x,z]=xy(...j.p);ctx.fillStyle='#3c987b';ctx.fillRect(x-3,z-3,6,6)}for(const a of sim.npcs){let [ax,az]=xy(a.x,a.z);ctx.fillStyle=a===sim.helper?.truck?'#4af5c3':a.kind==='truck'?'#f5a657':'#84d6ff';ctx.fillRect(ax-2,az-2,a.kind==='truck'?5:3,a.kind==='truck'?5:3)}if(sim.onFoot&&sim.role==='driver'){const [tx,tz]=xy(sim.x,sim.z);ctx.fillStyle='#ffc541';ctx.fillRect(tx-6,tz-5,12,10);ctx.strokeStyle='#fff2a5';ctx.lineWidth=2;ctx.strokeRect(tx-6,tz-5,12,10)}window.WarehouseOnline?.drawMapPeers(ctx,xy);let [x,z]=xy(sim.viewX,sim.viewZ),k=w>250?1.7:1;ctx.save();ctx.translate(x,z);ctx.rotate(-sim.viewAngle);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,7*k);ctx.lineTo(5*k,-4*k);ctx.lineTo(-5*k,-4*k);ctx.closePath();ctx.fill();ctx.restore();ctx.restore();ctx.strokeStyle='#91afc3';ctx.strokeRect(pad,pad,w-2*pad,h-2*pad)}
function goalDistance(){if(sim.role==='worker')return sim.goal?dist([sim.walkX,sim.walkZ],sim.goal):0;if(sim.role==='monitor')return sim.goal?dist([sim.walkX,sim.walkZ],sim.goal):0;if(sim.onFoot)return sim.boardDistance;return sim.goal?dist([sim.x,sim.z],sim.goal):0}function drawMap(){drawWarehouseMap(map,mc,sim.role==='monitor'||goalDistance()>38?1:4);if(mapOpen)drawWarehouseMap(bigMap,bc,mapZoom)}
function closeMap(){if(!mapOpen)return;$('mapModal').classList.add('hidden');mapOpen=false;if(mapWasPlaying&&sim.mode==='paused')sim.mode='playing';mapWasPlaying=false}
$('mapOpen').onclick=()=>{if(sim.mode!=='playing')return;mapWasPlaying=true;sim.mode='paused';release();mapOpen=true;mapZoom=sim.role==='monitor'||goalDistance()>38?1:4;$('mapModal').classList.remove('hidden');drawMap()};
$('mapClose').onclick=closeMap;
function autoReturn(){
 if(boardingAnim)return;if(returnAnim){returnAnim=null;sim.walkSpeed=0;closeMap();release();notify('returnCanceled');updateHUD();return}closeMap();if(sim.mode!=='playing')return;release();
 if(sim.role==='monitor'&&sim.monitorSeated){if(sim.returnToSafe()){cabYaw=0;cabPitch=-.10;updateHUD()}else notify('returnFailed');return}
 const walking=sim.onFoot,from=[sim.viewX,sim.viewZ],old={x:sim.x,z:sim.z,angle:sim.angle,walkX:sim.walkX,walkZ:sim.walkZ,walkAngle:sim.walkAngle,height:sim.height,secured:sim.secured,offset:sim.offset},msg=sim.messages.length;
 if(!sim.returnToSafe()){notify('returnFailed');return}
 const to=[sim.viewX,sim.viewZ],angle=sim.viewAngle;Object.assign(sim,old);sim.messages.length=msg;const path=sim.planReturnPath(from,to,walking);
 if(!path){notify('returnFailed');return}
 let cum=[0];for(let i=1;i<path.length;i++)cum.push(cum[i-1]+dist(path[i-1],path[i]));let total=cum.at(-1);
 if(!walking&&sim.secured&&!sim.carry){sim.secured=false;sim.offset=null;sim.height=0}
 const speed=walking?1.5:3.3,duration=Math.max(.8,total/speed+.5);returnAnim={walking,path,cum,total,t:0,duration,angle};cabYaw=0;cabPitch=-.10;notify('returning');updateHUD()
}
function advanceReturn(dt){const a=returnAnim;if(!a)return;a.t=Math.min(a.duration,a.t+dt);const u=a.t/a.duration,ramp=Math.min(.5,a.duration/2),t=a.t,area=t<ramp?t*t/(2*ramp):t>a.duration-ramp?a.duration-ramp-(a.duration-t)**2/(2*ramp):t-ramp/2,d=a.total*Math.min(1,area/Math.max(.001,a.duration-ramp));let i=1;while(i<a.cum.length-1&&a.cum[i]<d)i++;const p=a.path[i-1],q=a.path[i],f=(d-a.cum[i-1])/Math.max(.00001,a.cum[i]-a.cum[i-1]),x=p[0]+(q[0]-p[0])*f,z=p[1]+(q[1]-p[1])*f,heading=Math.atan2(q[0]-p[0],q[1]-p[1]);
 if(a.walking){sim.walkPhase+=dist([sim.walkX,sim.walkZ],[x,z])*5.5;sim.walkX=x;sim.walkZ=z;sim.walkAngle=heading;sim.walkSpeed=1.5}else{sim.x=x;sim.z=z;sim.angle=heading;sim.v=0}
 if(u>=1){if(a.walking){sim.walkAngle=a.angle;sim.walkSpeed=0}else sim.angle=a.angle;returnAnim=null;release();notify('returned');updateHUD()}
}
$('mapReturn').onclick=autoReturn;$('walkReturn').onclick=autoReturn;$('helperButton').onclick=()=>{if(returnAnim||boardingAnim)return;if(sim.onlineMode){window.WarehouseOnline?.requestHelp();return}if(!sim.requestHelp()&&!sim.helper)notify('helperUnavailable');updateHUD()};$('mapOverview').onclick=()=>{mapZoom=1;drawMap()};$('mapNear').onclick=()=>{mapZoom=4;drawMap()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&mapOpen){e.stopImmediatePropagation();closeMap()}},true);
let prevHud='';function updateHUD(){let ready=!!sim.ready;const h=sim.hint;$('levelName').textContent=(sim.free?T('freeplay'):T('mission')+' '+levels[sim.level].name)+(sim.job?' · '+tr[lang].regions[sim.job.routeFrom]+' → '+tr[lang].regions[sim.job.routeTo]:'');$('objective').textContent=sim.onFoot?T('walk'):T(sim.carry?'deliver':'pickup')+' · '+(sim.carry?(sim.job?.slot||'R')+' · '+(tr[lang].floorNames[shelfHeights.indexOf(sim.job?.shelf)]||''):'P-'+String(sim.index+1).padStart(2,'0'));$('hint').textContent=T(h)+' · '+T(sim.onFoot?'truckMarker':'distance')+' '+Math.round(goalDistance())+' m';$('shelfTarget').classList.toggle('hidden',!sim.carry||sim.onFoot);$('shelfTarget').classList.toggle('height-ready',!!sim.carry&&sim.shelfHeightOK);$('shelfTarget').textContent=sim.carry&&sim.job?T('liftLevel')+' '+sim.height.toFixed(2)+' / '+sim.targetHeight.toFixed(2)+' m':'';$('todo').textContent=sim.index+' / '+sim.jobs.length;$('progress').style.width=(sim.index/sim.jobs.length*100)+'%';$('time').textContent=sim.free?'∞':Math.floor(sim.time/60).toString().padStart(2,'0')+':'+Math.floor(sim.time%60).toString().padStart(2,'0');$('score').textContent=scoreCarry+sim.score;$('speed').textContent=Math.round(Math.abs(sim.onFoot?sim.walkSpeed:sim.v)*3.6);$('health').textContent=sim.health+'%';$('health').style.color=sim.health<40?'#ff7976':'#ecffff';$('action').classList.toggle('ready',ready);$('actionLabel').textContent=T(sim.onFoot?'board':sim.carry?'releaseBtn':sim.secured?'raiseBtn':'secureBtn');$('action').classList.toggle('waiting',!sim.onFoot&&sim.secured&&!sim.carry);$('cabDash').classList.toggle('hidden',sim.onFoot||cameraMode!==3||sim.mode!=='playing');updateSteering();$('app').classList.toggle('cab-active',!sim.onFoot&&cameraMode===3&&sim.mode==='playing');$('app').classList.toggle('walking',sim.onFoot);$('walkQuick').classList.toggle('hidden',!sim.onFoot||sim.mode!=='playing');$('workerDrop').classList.toggle('hidden',sim.role!=='worker'||!sim.heldCrates.length);$('workerCarryCount').classList.toggle('hidden',sim.role!=='worker');$('workerCarryCount').textContent=T('carriedCrates')+': '+sim.heldCrates.length+' / 2';$('walkReturn').disabled=false;$('mapReturn').disabled=false;$('walkReturn').textContent=T(returnAnim?'cancelReturn':'autoReturn');$('mapReturn').textContent=T(returnAnim?'cancelReturn':'autoReturn');$('app').classList.toggle('returning',!!returnAnim);$('helpQuick').classList.toggle('hidden',sim.role!=='driver'||sim.mode!=='playing');$('helperButton').disabled=!!sim.helper||!!window.WarehouseOnline?.state.helpPending||sim.carry||sim.secured||!!returnAnim;$('helperButton').textContent=T(sim.helper?'helperWorking':'help');$('teamDone').textContent=T('teamDone')+': '+sim.teamDone;$('supervisorStatus').classList.toggle('hidden',sim.role==='monitor'||sim.mode!=='playing');$('supervisorStatus').textContent=T('supervisorWatching')+' · CAM '+String(sim.supervisor.camera+1).padStart(2,'0')+' · '+T('supervisorChecked')+': '+sim.supervisor.checked;if(returnAnim){$('hint').textContent=T('returning')+' '+Math.round(returnAnim.t/returnAnim.duration*100)+'%';}for(const [i,key] of ['forward','left','back','right'].entries()){$('label-'+key).textContent=sim.onFoot?tr[lang].walkControls[i]:['W','A','S','D'][i]}$('truckLegend').classList.toggle('hidden',!sim.onFoot||sim.role!=='driver');$('brakeLabel').textContent=T(sim.onFoot?'run':'brake');$('cabSpeed').textContent=Math.round(Math.abs(sim.v)*3.6);$('cabLift').textContent=sim.height.toFixed(2)+' m';$('cabGear').textContent=sim.v>.05?'F':sim.v<-.05?'R':'N';$('prompt').textContent=T(h);const monitoring=sim.role==='monitor'&&sim.monitorSeated&&sim.mode!=='intro',managerWalk=sim.role==='monitor'&&!sim.monitorSeated,worker=sim.role==='worker';$('app').classList.toggle('monitoring',monitoring);$('app').classList.toggle('manager-walk',managerWalk);$('app').classList.toggle('worker-role',worker);$('monitorPanel').classList.toggle('hidden',!monitoring);if(monitoring){$('levelName').textContent=T('monitorRole');$('objective').textContent=sim.monitorZone<0?T('office'):T('cameraZone')+' '+(sim.monitorZone+1);$('hint').textContent=sim.npcs.filter(a=>a.kind==='worker').length+' '+T('people')+' · '+sim.npcs.filter(a=>a.kind==='truck').length+' '+T('vehicles');$('time').textContent=T('live');$('todo').textContent='CCTV';$('monitorTitle').textContent=sim.monitorZone<0?T('office'):T('cameraZone')+' '+(sim.monitorZone+1);$('progress').style.width='100%';for(let i=-1;i<4;i++)$('cctv-'+(i+1)).classList.toggle('selected',i===sim.monitorZone)}else if(managerWalk){$('levelName').textContent=T('monitorRole');$('objective').textContent=T('office');$('hint').textContent=T(h);$('actionLabel').textContent=T('sitDesk');$('todo').textContent='CCTV';$('progress').style.width='0%'}else if(worker){$('levelName').textContent=T('workerRole');$('objective').textContent=T(sim.collectingCrates?'pickCrate':sim.workerGoal?.type==='crates'?'deliverCrates':'inspect')+' · '+(sim.workerGoal?.label||'');$('hint').textContent=T(h)+' · '+T('distance')+' '+Math.round(goalDistance())+' m';$('actionLabel').textContent=T(sim.collectingCrates?'pickCrate':sim.workerGoal?.type==='crates'?'deliverCrates':'inspect');$('todo').textContent=sim.workerIndex+' / '+sim.workerTasks.length;$('progress').style.width=(sim.workerIndex/sim.workerTasks.length*100)+'%'}if(returnAnim){$('hint').textContent=T('returning')+' '+Math.round(returnAnim.t/returnAnim.duration*100)+'%';$('prompt').textContent=T('returning')}}
let soft=null;if(!gl)try{soft=canvas.getContext('2d')}catch{}if(!gl&&!soft){graphicsName='unavailable';$('error').classList.remove('hidden')}
let softVP,softEye,softFaces=[],softLast=0;
const baselineVS='attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;uniform mat4 uVP;uniform mat4 uModel;uniform vec3 uEye;varying vec3 vCol;varying float vDist;void main(){vec4 world=uModel*vec4(aPos,1.);vec3 n=normalize(mat3(uModel)*aNormal);float d=max(dot(n,normalize(vec3(-.45,.88,-.35))),0.);float fill=max(dot(n,normalize(vec3(.65,.2,.4))),0.);vCol=aColor*(.56+.54*d+.18*fill);vDist=distance(world.xyz,uEye);gl_Position=uVP*world;}';
const baselineFS='precision mediump float;varying vec3 vCol;varying float vDist;void main(){float fog=smoothstep(32.,75.,vDist);gl_FragColor=vec4(mix(vCol,vec3(.37,.42,.46),fog*.60),1.);}';
const vs=`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;
uniform mat4 uVP,uModel,uLightVP;uniform vec3 uEye;
varying vec3 vWorld,vLocal,vNormal,vColor;varying vec4 vShadow;varying float vDist;
void main(){vec4 wp=uModel*vec4(aPos,1.0);vWorld=wp.xyz;vLocal=aPos;vNormal=normalize(mat3(uModel)*aNormal);vColor=aColor;vShadow=uLightVP*wp;vDist=distance(wp.xyz,uEye);gl_Position=uVP*wp;}`;
const fs=`precision highp float;
uniform vec3 uEye;uniform float uQuality,uShadowOn,uShadowTexel,uAlpha;uniform sampler2D uShadowMap;
varying vec3 vWorld,vLocal,vNormal,vColor;varying vec4 vShadow;varying float vDist;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float shadowSample(vec2 uv,float z){vec2 d=texture2D(uShadowMap,uv).rg;float sd=d.x+d.y/255.0;return step(z,sd);}
float shadowFactor(vec3 n){if(uShadowOn<.5)return 1.;vec3 p=vShadow.xyz/vShadow.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z<0.||p.z>1.)return 1.;float z=p.z-(.0016+.002*(1.-max(n.y,0.)));vec2 t=vec2(uShadowTexel);return (shadowSample(p.xy+t*vec2(-.65,-.65),z)+shadowSample(p.xy+t*vec2(.65,-.65),z)+shadowSample(p.xy+t*vec2(-.65,.65),z)+shadowSample(p.xy+t*vec2(.65,.65),z))*.25;}
void main(){vec3 base=vColor,n=normalize(vNormal),view=normalize(uEye-vWorld),light=normalize(vec3(-.43,.88,-.20));float sat=max(max(base.r,base.g),base.b)-min(min(base.r,base.g),base.b);
float floorMat=(1.-step(.075,vWorld.y))*step(.75,n.y)*(1.-smoothstep(.10,.32,sat));float card=step(base.b+.075,base.r)*step(base.r-.32,base.g)*step(base.g-.30,base.b)*step(.34,base.r)*(1.-step(.83,base.r));float rubber=(1.-smoothstep(.10,.31,max(max(base.r,base.g),base.b)))*(1.-floorMat);float metal=clamp((1.-card)*(1.-rubber)*(.45+sat),0.,1.);float rough=0.78;
if(uQuality>.5){vec3 q=mix(vLocal*vec3(2.8,4.6,2.8),vWorld*.9,floorMat);float broad=noise(q),grain=hash(floor(vLocal*105.));base*=.92+.14*broad+.035*grain;
 if(floorMat>.5){float concrete=noise(vWorld*.83)*.07+noise(vWorld*5.7)*.045+hash(floor(vWorld*85.))*.026;float skid=(1.-smoothstep(.024,.10,abs(sin(vWorld.x*2.8+sin(vWorld.z*.09)*.26))))*.045*(.5+noise(vWorld*vec3(.8,1.,.18)));base=vColor*(.90+concrete-skid);rough=.43;}
 else if(card>.5){float fibers=hash(floor(vLocal*vec3(115.,220.,65.)));base*=.94+.08*fibers;rough=.88;}
 else if(rubber>.5){base*=.91+.12*grain;rough=.90;}
 else {rough=.41;float wear=noise(vLocal*17.);base*=.94+.08*wear;}
}
if(uQuality>1.5){float fleck=hash(floor(vLocal*180.));base+=vec3((fleck-.5)*.023)*(1.-floorMat);}
float nd=max(dot(n,light),0.),fill=max(dot(n,normalize(vec3(.65,.28,.61))),0.),sh=shadowFactor(n);
float hemi=.48+.17*max(n.y,0.)+.07*max(-n.y,0.);
float overhead=.95+.05*sin(vWorld.z*.78);
vec3 lit=base*(hemi+.43*nd*mix(.40,1.,sh)*overhead+.15*fill);
if(uQuality>.5){vec3 halfv=normalize(light+view);float spec=pow(max(dot(n,halfv),0.),mix(12.,82.,1.-rough));lit+=vec3(.93,.98,1.)*spec*(metal*.14+floorMat*.11)*sh;}
if(uQuality>1.5&&floorMat>.5){vec3 r=reflect(-view,n);if(r.y>.05){vec3 hit=vWorld+r*((6.0-vWorld.y)/r.y);float lx=abs(mod(hit.x+2.,4.)-2.);float lz=abs(mod(hit.z+4.,8.)-4.);float lm=(1.-smoothstep(.22,.62,lx))*(1.-smoothstep(1.15,1.7,lz));lit+=vec3(.94,.98,1.)*lm*(uQuality>2.5?.18:.10)*(.55+.45*max(1.-r.y,0.));}}
float lum=max(max(base.r,base.g),base.b);if(lum>.9&&sat<.13&&vWorld.y>5.7)lit=mix(lit,vec3(1.),.75);
float fog=smoothstep(25.,66.,vDist);lit=mix(lit,vec3(.37,.42,.47),fog*.95);gl_FragColor=vec4(clamp(lit,0.,1.),uAlpha);}
`;
const shadowVS='attribute vec3 aPos;uniform mat4 uModel,uLightVP;void main(){gl_Position=uLightVP*uModel*vec4(aPos,1.0);}';
const shadowFS='precision highp float;void main(){float d=min(gl_FragCoord.z,0.99999);vec2 p=fract(d*vec2(1.0,255.0));p.x-=p.y/255.0;gl_FragColor=vec4(p,0.0,1.0);}';
function shader(type,src){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(log||'Shader compile error')}return sh}
function program(v,f){let p=gl.createProgram(),a=shader(gl.VERTEX_SHADER,v),b=shader(gl.FRAGMENT_SHADER,f);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const log=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(log||'Shader link error')}return p}
let prog,ap,an,ac,vp,model,eye,lightVP,qualityUniform,shadowOn,shadowTexel,shadowSampler,alpha,shadowProg,sp,sm,sl,advanced=false,shadowBuffer=null,drawQueue=[];
function initRawGL(){if(!gl||contextLost)return false;if(rawReady)return true;advanced=false;shadowProg=null;shadowBuffer=null;try{prog=program(vs,fs);advanced=true}catch(e){console.warn('Detailed rendering unavailable; retaining base graphics.',e.message);prog=program(baselineVS,baselineFS)}
 if(advanced)try{shadowProg=program(shadowVS,shadowFS);sp=gl.getAttribLocation(shadowProg,'aPos');sm=gl.getUniformLocation(shadowProg,'uModel');sl=gl.getUniformLocation(shadowProg,'uLightVP')}catch(e){console.warn('Shadow pass unavailable',e.message)}
 gl.useProgram(prog);ap=gl.getAttribLocation(prog,'aPos');an=gl.getAttribLocation(prog,'aNormal');ac=gl.getAttribLocation(prog,'aColor');vp=gl.getUniformLocation(prog,'uVP');model=gl.getUniformLocation(prog,'uModel');eye=gl.getUniformLocation(prog,'uEye');lightVP=gl.getUniformLocation(prog,'uLightVP');qualityUniform=gl.getUniformLocation(prog,'uQuality');shadowOn=gl.getUniformLocation(prog,'uShadowOn');shadowTexel=gl.getUniformLocation(prog,'uShadowTexel');shadowSampler=gl.getUniformLocation(prog,'uShadowMap');alpha=gl.getUniformLocation(prog,'uAlpha');gl.enable(gl.DEPTH_TEST);gl.clearColor(.37,.42,.47,1);rawReady=true;return true;}
function shadowTarget(size){if(!gl||!shadowProg)return null;if(shadowBuffer?.size===size)return shadowBuffer;if(shadowBuffer){gl.deleteFramebuffer(shadowBuffer.fbo);gl.deleteTexture(shadowBuffer.tex);gl.deleteRenderbuffer(shadowBuffer.depth)}let fbo=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();try{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incomplete');shadowBuffer={size,fbo,tex,depth};return shadowBuffer}catch(e){gl.deleteFramebuffer(fbo);gl.deleteTexture(tex);gl.deleteRenderbuffer(depth);shadowProg=null;shadowBuffer=null;return null}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null)}}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
function flushWebGL(viewProj,camera){if(!initRawGL())return;graphicsName='webgl-fallback';let lightMatrix=ident(),buffer=null;if(advanced&&quality>=2&&shadowProg){let sz=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),quality===3?1536:1024);buffer=shadowTarget(sz);if(buffer){const radius=quality===3?27:21,cx=camera[0],cz=camera[2]+3;lightMatrix=mul(ortho(-radius,radius,-radius,radius,.1,78),look([cx-17,28,cz-9],[cx,0,cz]));gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,buffer.fbo);gl.viewport(0,0,sz,sz);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(shadowProg);gl.uniformMatrix4fv(sl,false,lightMatrix);for(const {m,pose} of drawQueue){if(m.noShadow||m.transparent)continue;gl.bindBuffer(gl.ARRAY_BUFFER,rawBuffer(m));gl.enableVertexAttribArray(sp);gl.vertexAttribPointer(sp,3,gl.FLOAT,false,36,0);gl.uniformMatrix4fv(sm,false,pose);gl.drawArrays(gl.TRIANGLES,0,m.n)}}}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.37,.42,.47,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);gl.uniformMatrix4fv(vp,false,viewProj);gl.uniform3fv(eye,new Float32Array(camera));if(advanced){gl.uniformMatrix4fv(lightVP,false,lightMatrix);gl.uniform1f(qualityUniform,quality);gl.uniform1f(shadowOn,buffer?1:0);gl.uniform1f(shadowTexel,buffer?1/buffer.size:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,buffer?buffer.tex:null);gl.uniform1i(shadowSampler,0)}
 function render(cmd){const {m,pose}=cmd;gl.bindBuffer(gl.ARRAY_BUFFER,rawBuffer(m));for(const [loc,off] of [[ap,0],[an,12],[ac,24]]){if(loc>=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,off)}}gl.uniformMatrix4fv(model,false,pose);if(advanced)gl.uniform1f(alpha,m.transparent||1);gl.drawArrays(gl.TRIANGLES,0,m.n)}
 for(const cmd of drawQueue)if(!cmd.m.transparent)render(cmd);if(advanced){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const translucent=drawQueue.filter(c=>c.m.transparent).sort((a,b)=>dist([b.pose[12],b.pose[14]],[camera[0],camera[2]])-dist([a.pose[12],a.pose[14]],[camera[0],camera[2]]));for(const cmd of translucent)render(cmd);gl.depthMask(true);gl.disable(gl.BLEND)}drawQueue=[]}
const color=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];const pal={floor:color(0x7d8386),wall:color(0xb7bfc0),blue:color(0x245578),orange:color(0xf5852a),yellow:color(0xfcc126),dark:color(0x26313c),rubber:color(0x121c24),metal:color(0x698697),white:color(0xeaf3f3),wood:color(0x95623c),card:[color(0xad8455),color(0xbf9665),color(0x987244)],tape:color(0xd5b780),green:color(0x36db91),red:color(0xfb5451),skin:color(0xc58a60),vest:color(0xd6ed3e),uniform:color(0x234866)};
function ident(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])}
function mul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];return r}
function transform(x,y,z,a=0){let c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1])}
function norm(v){let l=Math.hypot(...v)||1;return v.map(x=>x/l)}function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function look(eye,at){let z=norm(eye.map((v,i)=>v-at[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function projection(aspect,fov){let f=1/Math.tan(fov/2),n=.12,far=75;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,(2*far*n)/(n-far),0])}
function addV(arr,p,n,c){arr.push(...p,...n,...c)}
function tri(a,p,q,r,n,c){addV(a,p,n,c);addV(a,q,n,c);addV(a,r,n,c)}
function quad(a,p,q,r,s,n,c){tri(a,p,q,r,n,c);tri(a,p,r,s,n,c)}
function box(a,x,y,z,w,h,d,c){let X=w/2,Y=h/2,Z=d/2,p=(i,j,k)=>[x+i*X,y+j*Y,z+k*Z];for(const [verts,n] of [[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[1,0,0]],[[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]],[-1,0,0]],[[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[0,1,0]],[[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]],[0,-1,0]],[[[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]],[0,0,1]],[[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]],[0,0,-1]]])quad(a,...verts.map(v=>p(...v)),n,c)}
function cylinder(a,x,y,z,r,len,c,axis='x',sides=20){let pos=(cap,theta)=>axis==='x'?[x+cap*len/2,y+r*Math.cos(theta),z+r*Math.sin(theta)]:[x+r*Math.cos(theta),y+cap*len/2,z+r*Math.sin(theta)];for(let i=0;i<sides;i++){let t=2*Math.PI*i/sides,u=2*Math.PI*(i+1)/sides,m=(t+u)/2,n=axis==='x'?[0,Math.cos(m),Math.sin(m)]:[Math.cos(m),0,Math.sin(m)];quad(a,pos(-1,t),pos(1,t),pos(1,u),pos(-1,u),n,c);for(const k of [-1,1]){let center=axis==='x'?[x+k*len/2,y,z]:[x,y+k*len/2,z],no=axis==='x'?[k,0,0]:[0,k,0];tri(a,center,pos(k,t),pos(k,u),no,c)}}}
function torus(a,x,y,z,r,t,c){const n=32,m=8,point=(i,j)=>{let u=2*Math.PI*i/n,v=2*Math.PI*j/m;return [x+(r+t*Math.cos(v))*Math.cos(u),y+t*Math.sin(v),z+(r+t*Math.cos(v))*Math.sin(u)]};for(let i=0;i<n;i++)for(let j=0;j<m;j++){let u=2*Math.PI*(i+.5)/n,v=2*Math.PI*(j+.5)/m;quad(a,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),[Math.cos(v)*Math.cos(u),Math.sin(v),Math.cos(v)*Math.sin(u)],c)}}
function ell(a,x,y,z,rx,ry,rz,c,rings=10,sides=18){function pt(i,j){const th=Math.PI*i/rings,ph=2*Math.PI*j/sides;return [x+rx*Math.sin(th)*Math.cos(ph),y+ry*Math.cos(th),z+rz*Math.sin(th)*Math.sin(ph)]}for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){let p=pt(i,j),q=pt(i+1,j),r=pt(i+1,j+1),t=pt(i,j+1),m=p.map((v,k)=>(v+q[k]+r[k]+t[k])*.25),n=norm([(m[0]-x)/rx**2,(m[1]-y)/ry**2,(m[2]-z)/rz**2]);quad(a,p,q,r,t,n,c)}}
function mesh(a){const data=new Float32Array(a);return {data,n:a.length/9,buf:null,generation:-1}}
function rawBuffer(m){if(m.generation!==rawGeneration||!m.buf){m.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.bufferData(gl.ARRAY_BUFFER,m.data,gl.STATIC_DRAW);m.generation=rawGeneration}return m.buf}
function draw(m,pose=ident()){if(!gl){if(!m.transparent)softDraw(m,pose);return}drawQueue.push({m,pose})}
function softDraw(m,M){const a=m.data,V=softVP,W=canvas.width,H=canvas.height,ex=softEye[0],ey=softEye[1],ez=softEye[2],P=mul(V,M);for(let i=0;i<a.length;i+=27){
let x=a[i],y=a[i+1],z=a[i+2],wx=M[0]*x+M[4]*y+M[8]*z+M[12],wy=M[1]*x+M[5]*y+M[9]*z+M[13],wz=M[2]*x+M[6]*y+M[10]*z+M[14];
let nx=M[0]*a[i+3]+M[4]*a[i+4]+M[8]*a[i+5],ny=M[1]*a[i+3]+M[5]*a[i+4]+M[9]*a[i+5],nz=M[2]*a[i+3]+M[6]*a[i+4]+M[10]*a[i+5];
if(nx*(ex-wx)+ny*(ey-wy)+nz*(ez-wz)<0)continue;
let raw=[];for(let j=0;j<3;j++){let k=i+j*9,x=a[k],y=a[k+1],z=a[k+2];raw.push([P[0]*x+P[4]*y+P[8]*z+P[12],P[1]*x+P[5]*y+P[9]*z+P[13],P[3]*x+P[7]*y+P[11]*z+P[15]])}
let clipped=[];for(let k=0;k<raw.length;k++){let q=raw[k],r=raw[(k+1)%raw.length],qin=q[2]>.12,rin=r[2]>.12;if(qin)clipped.push(q);if(qin!==rin){let t=(.12-q[2])/(r[2]-q[2]);clipped.push([q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t,.12])}}if(clipped.length<3)continue;
let pts=clipped.map(q=>[(q[0]/q[2]+1)*W*.5,(1-q[1]/q[2])*H*.5]);if(pts.every(q=>q[0]<0)||pts.every(q=>q[0]>W)||pts.every(q=>q[1]<0)||pts.every(q=>q[1]>H))continue;
let depth=clipped.reduce((t,q)=>t+q[2],0)/clipped.length,light=.58+.44*Math.max(0,-.43*nx+.88*ny-.20*nz)+.18*Math.max(0,.65*nx+.28*ny+.61*nz),fog=Math.max(0,Math.min(.48,(depth-34)/44*.48)),mix=(v,b)=>Math.round(Math.max(0,Math.min(1,v*light*(1-fog)+b*fog))*255);
softFaces.push({pts,depth,col:'rgb('+mix(a[i+6],.43)+','+mix(a[i+7],.48)+','+mix(a[i+8],.52)+')'})}}
function softFlush(){soft.fillStyle='#66727b';soft.fillRect(0,0,canvas.width,canvas.height);softFaces.sort((a,b)=>b.depth-a.depth);for(const o of softFaces){soft.fillStyle=o.col;soft.beginPath();soft.moveTo(...o.pts[0]);for(let i=1;i<o.pts.length;i++)soft.lineTo(...o.pts[i]);soft.closePath();soft.fill();soft.strokeStyle=o.col;soft.lineWidth=.55;soft.stroke()}softFaces=[]}

let seed=19;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function brace(a,p,q,w,d,c){const v=q.map((x,i)=>x-p[i]),l=Math.hypot(...v),u=norm(v),r=norm(cross(Math.abs(u[0])>.95?[0,0,1]:[1,0,0],u)),t=cross(r,u),g=[];box(g,0,0,0,w,l,d,c);for(let i=0;i<g.length;i+=9){for(let k=0;k<3;k++){a.push((p[k]+q[k])/2+r[k]*g[i]+u[k]*g[i+1]+t[k]*g[i+2])}for(let k=0;k<3;k++)a.push(r[k]*g[i+3]+u[k]*g[i+4]+t[k]*g[i+5]);a.push(g[i+6],g[i+7],g[i+8])}}
// === STAGE 1B START ===
// Task 2: improve cardboard face shading, folded seams, tape and barcodes
function carton(a,x,y,z,w,h,d,ci=0){
  const base=pal.card[ci%3],begin=a.length;
  box(a,x,y,z,w,h,d,base);
  for(let i=begin;i<a.length;i+=9){
    const shade=.94+.09*(a[i+1]-y+h/2)/h+.025*Math.max(0,a[i+4]);
    for(let k=6;k<9;k++)a[i+k]=Math.min(1,a[i+k]*shade);
  }
  const Z=(cx,cy,ww,hh,col,off=.006)=>{let zz=z+d/2+off;quad(a,[cx+ww/2,cy-hh/2,zz],[cx+ww/2,cy+hh/2,zz],[cx-ww/2,cy+hh/2,zz],[cx-ww/2,cy-hh/2,zz],[0,0,1],col);};
  const X=(cz,cy,dd,hh,col,off=.006)=>{let xx=x+w/2+off;quad(a,[xx,cy-hh/2,cz-dd/2],[xx,cy+hh/2,cz-dd/2],[xx,cy+hh/2,cz+dd/2],[xx,cy-hh/2,cz+dd/2],[1,0,0],col);};
  const top=y+h/2+.004,tapeWidth=Math.min(.07,w*.16);
  quad(a,[x-tapeWidth/2,top,z-d/2],[x-tapeWidth/2,top,z+d/2],[x+tapeWidth/2,top,z+d/2],[x+tapeWidth/2,top,z-d/2],[0,1,0],pal.tape);
  const seam=base.map(v=>v*.72),labelY=y+Math.min(.035,h*.06);
  Z(x,y+h*.43,w*.94,.009,seam);Z(x,y-h*.43,w*.94,.008,seam);
  Z(x,labelY,w*.22,Math.min(.12,h*.34),pal.white);
  for(let j=0;j<8;j++)Z(x-w*.087+j*w*.024,labelY,w*(j%3===0?.012:.008),Math.min(.065,h*.19),pal.dark,.011);
  X(z,labelY,Math.min(d*.52,.20),Math.min(.11,h*.33),pal.white);
  for(let j=0;j<6;j++)X(z-d*.18+j*d*.06,labelY,Math.min(.008,d*.022),Math.min(.064,h*.19),pal.dark,.011);
  Z(x,y,w*.025,h*.84,pal.tape,.008);
}
// === STAGE 1B END ===
let geo=[],sections=[],rackModels=[];
function rect(a,x,z,w,d,c,y=.027){box(a,x-w/2,y,z,.075,.02,d,c);box(a,x+w/2,y,z,.075,.02,d,c);box(a,x,y,z-d/2,w,.02,.075,c);box(a,x,y,z+d/2,w,.02,.075,c)}
// Reuse meshes across sections and racks; only nearby geometry is drawn.
let floorChunk=[],wallChunk=[],roofChunk=[];
for(let z=-3;z<=3;z+=2){for(let x=-20;x<=20;x+=2){box(floorChunk,x,-.105,z,2.005,.20,2.005,pal.floor.map(v=>v*(.94+.06*Math.sin(x*2.1+z*3.1)**2)));if(x<20)box(floorChunk,x+1,.001,z,.014,.008,2.0,color(0x45515a));box(floorChunk,x,.004,z+1,2.0,.008,.014,color(0x45515a))}for(const x of [-18.1,-10.75,-7.62,7.62,10.75,18.1])box(floorChunk,x,.014,z,.09,.012,2,pal.yellow);if(Math.abs(z%4)<2)box(floorChunk,0,.016,z,.06,.014,.94,pal.white)}
for(const x of [-21,21]){box(wallChunk,x,3.65,0,.14,5.85,8,color(0x747f87));box(wallChunk,x,.35,0,.2,.7,8,pal.wall);for(let dz=-3;dz<=3;dz+=1.3)box(wallChunk,x+(x<0?.1:-.1),3.65,dz,.05,5.7,.05,pal.metal);box(wallChunk,x+(x<0?.12:-.12),5.4,0,.05,.43,6,color(0xc2d9dd))}
for(let x=-18;x<=18;x+=4){box(roofChunk,x,6.47,0,4.02,.15,8.03,color(0x717d86));box(roofChunk,x,6.15,0,.18,.18,8,pal.metal);box(roofChunk,x,5.98,0,.55,.07,2.7,pal.white)}
// Roof trusses and light housings; these are not shadow casters for the simulated interior light.
for(const z of [-3.8,3.8]){box(roofChunk,0,6.03,z,41,.24,.18,pal.metal);for(let x=-19;x<=19;x+=3.8){box(roofChunk,x,5.79,z,.13,.35,.13,pal.dark)}}
// === STAGE 1A START ===
// Task 4: separate emissive LED strips
let stage1aLED=[];
for(let x=-18;x<=18;x+=4){
  box(stage1aLED,x,5.935,0,.44,.018,2.60,pal.white);
}
const stage1aLEDM=mesh(stage1aLED);
stage1aLEDM.noShadow=true;stage1aLEDM.lamp=true;stage1aLEDM.stageLED=true;
// === STAGE 1A END ===
// === STAGE 1A START ===
// Task 7: independent concrete and paint meshes
// === STAGE 1A-FIX START ===
// 2: one continuous slab per 8 m instead of 2 m tiles
let stage1aFloor=[],stage1aPaint=[];
box(stage1aFloor,0,-.105,0,42.005,.20,8.005,color(0xf5f5f5));
box(stage1aPaint,0,.004,3.995,42,.008,.012,color(0x9da3a7));
for(let z=-3;z<=3;z+=2)
  for(const x of [-18.1,-10.75,-7.62,7.62,10.75,18.1])box(stage1aPaint,x,.014,z,.09,.012,2,pal.yellow);
// === STAGE 1A-FIX END ===
box(stage1aPaint,0,.016,-.7,.16,.012,1.7,pal.white);
tri(stage1aPaint,[-.42,.025,.05],[0,.025,.77],[.42,.025,.05],[0,1,0],pal.white);
for(let x=-6.6;x<=-3.6;x+=.55)box(stage1aPaint,x,.024,2.7,.28,.012,1.15,pal.white);
const stage1aFloorM=mesh(stage1aFloor),stage1aPaintM=mesh(stage1aPaint);
stage1aFloorM.noShadow=stage1aPaintM.noShadow=true;
stage1aFloorM.look='concrete030';stage1aPaintM.look='paint';
// === STAGE 1A-FIX START ===
// 3: diagnostic tag only
stage1aFloorM.shadowGroup='floor';
// === STAGE 1A-FIX END ===
// === STAGE 1A END ===
const fm=mesh(floorChunk),wm=mesh(wallChunk),rm=mesh(roofChunk);fm.noShadow=wm.noShadow=rm.noShadow=true;fm.look="floor";rm.look="steel";for(let z=-170;z<=174;z+=8)sections.push({z,pose:transform(0,0,z)});
// End walls and loading doors.
for(const z of [-174,174]){box(geo,0,.35,z,42,.7,.2,pal.wall);box(geo,0,3.4,z,42,5.4,.16,pal.wall);for(let x=-18;x<=18;x+=6){box(geo,x,2.15,z-Math.sign(z)*.12,3.8,4.3,.12,pal.dark);for(let y=.2;y<4.25;y+=.24)box(geo,x,y,z-Math.sign(z)*.20,3.7,.035,.055,pal.metal)}}
// === STAGE 1B START ===
// Task 3: yellow guard bands and real north-end loading shutter (same positions)
for(const [x,z] of guards){
  box(geo,x,.25,z,1.10,.50,1.30,color(0xf4b900));
  box(geo,x,.68,z,1.10,.36,1.30,color(0xffce28));
  for(const sign of [-1,1]){
    for(const y of [.23,.59])box(geo,x,y,z+sign*.650,1.09,.09,.008,color(0x252e34));
    for(const y of [.23,.59])box(geo,x+sign*.550,y,z,.008,.09,1.29,color(0x252e34));
  }
}
const dockZ=-173.70;
for(const x of [-1.96,1.96])box(geo,x,2.18,dockZ,.18,4.36,.08,color(0x6d7e88));
box(geo,0,4.35,dockZ,4.06,.25,.08,color(0xe3e8e9));
for(let y=.14;y<4.25;y+=.22)box(geo,0,y,dockZ+.012,3.76,.17,.025,color(0xb2bdc4));
for(const x of [-1.99,1.99])box(geo,x,.46,dockZ+.055,.19,.92,.10,color(0xffc52e));
// === STAGE 1B END ===
// === STAGE 1B START ===
// Task 4a: white office frame, same exact location and entrance
const officeFrame=color(0xe3e9eb),officeLower=color(0xaab5ba);
let officeGeo=[],screenGeo=[],glassGeo=[];
box(officeGeo,5.7,.055,-168,5,.1,6,color(0x283946));
for(const x of [3.2,8.2]){
  box(officeGeo,x,.60,-168,.12,1.0,6,officeLower);
  for(const z of [-170.8,-168,-165.2])box(officeGeo,x,1.62,z,.12,2.5,.12,officeFrame);
  for(const y of [1.08,2.65])box(officeGeo,x,y,-168,.12,.10,6,officeFrame);
}
box(officeGeo,5.7,.58,-171,5,.95,.12,officeLower);
for(const y of [1.08,2.65])box(officeGeo,5.7,y,-171,5,.10,.12,officeFrame);
for(const x of [4.1,7.4]){
  const w=x===4.1?1.8:1.6;
  box(officeGeo,x,.6,-165,w,1.0,.12,officeLower);
  for(const y of [1.08,2.65])box(officeGeo,x,y,-165,w,.10,.12,officeFrame);
}
for(const x of [5,6.6])box(officeGeo,x,1.47,-165,.10,2.7,.10,officeFrame);
box(officeGeo,5.8,2.68,-165,1.6,.12,.12,officeFrame);
box(officeGeo,7.6,.55,-169.6,.7,1.0,1.0,pal.wood);
box(officeGeo,7.6,1.06,-169.6,.64,.04,.92,pal.white);
box(officeGeo,5.7,.78,-168,2.4,.12,1.2,pal.wood);
for(const x of [4.7,6.7])box(officeGeo,x,.39,-168,.12,.78,1.1,pal.dark);
// === STAGE 1B END ===
// === STAGE 1B START ===
// Task 4b: separate self-lit screens and semi-transparent glazing
for(let i=0;i<4;i++){
  const x=4.8+i*.60;
  box(officeGeo,x,1.17,-168.35,.55,.52,.10,pal.dark);
  box(screenGeo,x,1.17,-168.285,.47,.42,.016,color(0x183b54));
  for(let k=0;k<3;k++)box(screenGeo,x,1.04+k*.12,-168.27,.38,.018,.012,color(k===2?0x6cf0c7:0x5aa8d8));
  box(officeGeo,x,.91,-168.35,.10,.24,.08,pal.metal);
  box(officeGeo,x,.855,-167.82,.40,.028,.18,pal.dark);
  for(let k=0;k<3;k++)box(officeGeo,x,.872,-167.89+k*.055,.34,.012,.027,pal.metal);
}
box(officeGeo,5.7,.46,-166.9,.5,.15,.5,pal.dark);
box(officeGeo,5.7,.78,-166.65,.5,.57,.10,pal.dark);
cylinder(officeGeo,5.7,.24,-166.9,.065,.45,pal.metal,'y');
const officeMesh=mesh(officeGeo),officeScreens=mesh(screenGeo);
officeScreens.stage1bScreen=true;officeScreens.noShadow=true;
const glassColor=color(0xd8e9ed);
for(const x of [3.2,8.2])box(glassGeo,x,1.82,-168,.035,1.45,5.78,glassColor);
box(glassGeo,5.7,1.82,-171,4.9,1.45,.035,glassColor);
for(const x of [4.1,7.4])box(glassGeo,x,1.82,-165,x===4.1?1.72:1.52,1.45,.035,glassColor);
const officeGlass=mesh(glassGeo);officeGlass.transparent=.23;officeGlass.noShadow=true;officeGlass.stage1bGlass=true;
// === STAGE 1B END ===
let supervisorBody=[],supervisorHead=[],officeLight=[];const shirt=color(0x435e7a),pants=color(0x2d3645);
ell(supervisorBody,0,.93,0,.215,.27,.155,shirt,10,16);box(supervisorBody,0,.63,.03,.34,.18,.25,pants);for(const x of [-.105,.105]){box(supervisorBody,x,.51,.22,.16,.15,.47,pants);box(supervisorBody,x,.26,.40,.15,.43,.16,pants);box(supervisorBody,x,.07,.45,.18,.13,.25,pal.dark);ell(supervisorBody,x*2.3,1.02,.07,.078,.09,.20,shirt);ell(supervisorBody,x*2.3,.91,.31,.070,.070,.14,shirt);ell(supervisorBody,x*2.3,.90,.43,.06,.05,.07,pal.skin)}
box(supervisorBody,0,1.06,.148,.045,.18,.022,pal.white);ell(supervisorBody,0,1.19,0,.074,.085,.075,pal.skin);
ell(supervisorHead,0,.145,0,.122,.155,.126,pal.skin,12,24);ell(supervisorHead,0,.245,-.02,.127,.068,.125,color(0x31261f),8,16);for(const x of [-.116,.116])ell(supervisorHead,x,.145,0,.025,.040,.029,pal.skin,7,10);for(const x of [-.045,.045]){ell(supervisorHead,x,.176,.113,.025,.014,.010,pal.white,7,12);ell(supervisorHead,x,.176,.124,.011,.012,.007,color(0x24323b),6,10)}ell(supervisorHead,0,.139,.134,.022,.03,.026,pal.skin);box(supervisorHead,0,.099,.119,.060,.011,.009,color(0x7a4634));box(officeLight,0,0,0,.40,.045,.025,color(0x5dffb4));
const supervisorBodyMesh=mesh(supervisorBody),supervisorHeadMesh=mesh(supervisorHead),officeLightMesh=mesh(officeLight);
function drawSupervisor(){if(sim.role==='monitor'||[...(window.WarehouseOnline?.state.peers.values()||[])].some(p=>p.role==='monitor'&&p.monitorSeated))return;const pose=transform(5.7,0,-166.9,Math.PI),head=mul(pose,transform(0,1.18,0,(sim.supervisor.camera-1.5)*.20));draw(supervisorBodyMesh,pose);draw(supervisorHeadMesh,head);draw(officeLightMesh,transform(4.8+sim.supervisor.camera*.6,1.41,-168.24))}

// === STAGE 1B START ===
// Task 3: B left / B-12 L2 right, decorative signs on existing rack faces
let stage1bSigns=[],stage1bSignsUV=[];
function addStage1BSign(x,y,z,w,h,u0,u1){
  box(geo,x,y,z+.035,w+.05,h+.05,.06,color(0x344657));
  const p=[x+w/2,y-h/2,z],q=[x+w/2,y+h/2,z],r=[x-w/2,y+h/2,z],s=[x-w/2,y-h/2,z];
  quad(stage1bSigns,p,q,r,s,[0,0,-1],pal.white);
  stage1bSignsUV.push(u0,0,u0,1,u1,1,u0,0,u1,1,u1,0);
}
addStage1BSign(9.15,4.45,-162.48,.88,.88,0,.25);
addStage1BSign(-9.15,4.45,-158.77,2.04,.68,.25,1);
const stage1bSignsMesh=mesh(stage1bSigns);
stage1bSignsMesh.stage1bSignUV=new Float32Array(stage1bSignsUV);
stage1bSignsMesh.noShadow=true;
// === STAGE 1B END ===
const warehouse=mesh(geo);warehouse.noShadow=true;
// === STAGE 1B START ===
// Task 1: same three reusable near/far rack templates, colored beams and zinc joints
const rackBlue=color(0x1a5e96),rackOrange=color(0xf58827),rackZinc=color(0x9eabb3);
function storageTemplate(){
  let g=[],far=[];
  for(const xx of [-1.14,1.14])for(const zz of [-1.27,1.27]){
    box(g,xx,2.2,zz,.11,4.4,.11,rackBlue);box(g,xx,.19,zz,.23,.38,.22,pal.yellow);
    box(far,xx,2.2,zz,.11,4.4,.11,rackBlue);
  }
  for(const z of [-1.27,1.27])for(let y=.5;y<4;y+=1.43){
    brace(g,[-1.10,y,z],[1.10,y+1.15,z],.045,.055,rackBlue);brace(g,[1.10,y,z],[-1.10,y+1.15,z],.035,.05,rackBlue);
  }
  for(const x of [-1.14,1.14])for(const z of [-1.27,1.27])for(let y=.65;y<4.3;y+=.25){
    const xx=x+Math.sign(x)*.059;
    quad(g,[xx,y-.016,z-.020],[xx,y+.016,z-.020],[xx,y+.016,z+.020],[xx,y-.016,z+.020],[Math.sign(x),0,0],pal.dark);
  }
  for(let level=0;level<3;level++){
    let y=.2+level*1.43;
    for(const xx of [-1.12,1.12]){
      box(g,xx,y,0,.13,.14,2.55,rackOrange);box(far,xx,y,0,.13,.14,2.55,rackOrange);
      for(const z of [-1.20,1.20])box(g,xx+Math.sign(xx)*.064,y,z,.012,.18,.16,rackZinc);
    }
    box(g,0,y+.08,0,2.13,.065,2.50,rackZinc);
    for(const x of [-1.195,1.195])for(const z of [-.85,0,.85])box(g,x,y,z,.012,.065,.19,pal.white);
    for(let i=0;i<3;i++){let h=.59+rnd()*.37;carton(g,0,y+.11+h/2,-.77+i*.77,1.92,h,.70,Math.floor(rnd()*3));if(h<.72&&rnd()<.4)carton(g,0,y+.12+h+.24,-.87+i*.87,1.8,.45,.65,2)}
    box(far,0,y+.52,0,1.92,.78,2.30,pal.card[level%3]);
  }
  return {m:mesh(g),far:mesh(far)};
}
// === STAGE 1B END ===
const templates=[storageTemplate(),storageTemplate(),storageTemplate()];
// === STAGE 1A-FIX START ===
// 3: diagnostic tags only, no rack geometry change
for(const t of templates){t.m.shadowGroup='rack';t.far.shadowGroup='rack';}
// === STAGE 1A-FIX END ===
for(const [i,r] of storageRacks.entries()){rackModels.push({...r,...templates[i%3],pose:transform(r.x,0,r.z)})}
// === STAGE 1B START ===
// Task 1: use matching paint on receiving racks without changing geometry
let rg=[];for(const x of [-1.12,1.12])for(const z of [-1.25,1.25]){box(rg,x,2.45,z,.11,4.90,.11,rackBlue);box(rg,x,.18,z,.23,.36,.23,pal.yellow)}for(const h of shelfHeights){box(rg,0,h-.05,0,2.15,.10,2.50,rackZinc);for(const x of [-1.13,1.13])box(rg,x,h-.09,0,.12,.16,2.52,rackOrange)}for(const x of [-1.1,1.1])box(rg,x,4.8,0,.12,.13,2.55,rackBlue);
// === STAGE 1B END ===
const receivingMesh=mesh(rg);receivingMesh.look="steel";
// === STAGE 1A-FIX START ===
// 3: receiving rack shadow diagnostic
receivingMesh.shadowGroup='rack';
// === STAGE 1A-FIX END ===
const receivingModels=receivingRacks.map(r=>({...r,pose:transform(r.x,0,r.z)}));
let body=[];box(body,0,.39,-.17,1.18,.31,2.03,pal.dark);box(body,0,.68,-.65,1.08,.65,1.00,pal.yellow);ell(body,0,.78,-.82,.58,.35,.33,pal.yellow,10,24);box(body,0,.55,.51,1.12,.46,.67,pal.yellow);box(body,0,.43,-1.16,1.13,.22,.12,pal.rubber);
let wheelSets=[];for(const [z,r] of [[-.67,.30],[.57,.38]])for(const x of [-.62,.62]){const g=[];cylinder(g,0,0,0,r,.25,pal.rubber,'x',28);cylinder(g,Math.sign(x)*.13,0,0,r*.62,.028,pal.metal,'x',24);cylinder(g,Math.sign(x)*.151,0,0,r*.22,.03,pal.dark,'x',18);for(let j=0;j<18;j++){const t=j*Math.PI/9,base=[];box(base,0,r-.008,0,.225,.028,.071,pal.dark);for(let i=0;i<base.length;i+=9){let c=Math.cos(t),ss=Math.sin(t);g.push(base[i],c*base[i+1]-ss*base[i+2],ss*base[i+1]+c*base[i+2],base[i+3],c*base[i+4]-ss*base[i+5],ss*base[i+4]+c*base[i+5],...base.slice(i+6,i+9))}if(j%3===0)cylinder(g,Math.sign(x)*.17,Math.cos(t)*r*.42,Math.sin(t)*r*.42,.018,.014,pal.dark,'x',8)}wheelSets.push({x,y:r,z,m:mesh(g)})}
let playerWheelPhase=0;function drawVehicleWheels(root,phase){
 const p=threeEngine?.realForkMeta;
 if(p&&quality>=1){for(const key of ['rearL','rearR','frontL','frontR']){const [x,y,z]=p[key].pivot;draw(realWheelMarkers[key],mul(root,pitchTransform(x,y,z,phase/Math.max(.25,y))))}return}
 for(const w of wheelSets)draw(w.m,mul(root,pitchTransform(w.x,w.y,w.z,phase/w.y)))}
const realWheelMarkers=Object.fromEntries(['rearL','rearR','frontL','frontR'].map((k,i)=>[k,{...wheelSets[i].m,realWheel:k}]));

for(const x of [-.582,.582]){box(body,x,.70,-.66,.035,.42,.78,pal.yellow);for(let k=0;k<7;k++)box(body,x+Math.sign(x)*.02,.78,-.98+k*.10,.025,.15,.045,pal.dark);box(body,x,.42,.05,.16,.08,.34,pal.metal);for(let k=0;k<5;k++)box(body,x,.47,-.10+k*.06,.17,.018,.032,pal.dark)}
box(body,0,.78,-1.19,.62,.29,.025,pal.dark);for(let k=0;k<6;k++)box(body,0,.67+k*.043,-1.21,.58,.018,.025,pal.metal);box(body,0,.97,-1.22,.35,.09,.025,pal.white);
for(const x of [-.39,.39]){cylinder(body,x,1.14,.94,.056,1.42,pal.metal,'y',16);cylinder(body,x,1.84,.94,.033,.79,pal.dark,'y',14)}
for(const z of [-.83,.38])for(const x of [-.47,.47])box(body,x,1.62,z,.075,1.64,.075,pal.dark);
box(body,0,2.45,-.22,1.17,.12,1.48,pal.yellow);for(let x=-.4;x<=.41;x+=.2)box(body,x,2.39,-.22,.035,.035,1.3,pal.dark);
box(body,0,.98,-.28,.49,.46,.43,pal.dark);box(body,0,1.15,-.29,.48,.13,.47,pal.rubber);box(body,0,1.41,-.56,.49,.51,.13,pal.rubber);box(body,0,1.10,.31,.80,.26,.33,pal.dark);
cylinder(body,0,1.36,.16,.035,.45,pal.metal,'y');
const driverBegin=body.length;
// Driver: sculpted head plus eyes, eyebrows, ears, nose, mouth and high-visibility workwear.
const hair=color(0x362a20),iris=color(0x252f39),mouth=color(0x753c32),hiVis=color(0xf4f2dc);
ell(body,0,1.48,-.26,.21,.27,.18,pal.uniform);ell(body,0,1.50,-.23,.19,.25,.17,pal.vest);
for(const x of [-.13,.13])box(body,x,1.49,-.065,.033,.39,.024,hiVis);box(body,0,1.42,-.06,.30,.035,.027,hiVis);
ell(body,0,1.745,-.23,.075,.115,.075,pal.skin);ell(body,0,1.89,-.21,.123,.154,.127,pal.skin,12,24);
ell(body,-.123,1.88,-.21,.03,.050,.028,pal.skin);ell(body,.123,1.88,-.21,.03,.050,.028,pal.skin);
for(const x of [-.048,.048]){ell(body,x,1.922,-.098,.030,.017,.012,pal.white,7,12);ell(body,x,1.920,-.086,.013,.015,.006,iris,6,12);box(body,x,1.950,-.104,.053,.010,.013,hair)}
ell(body,0,1.886,-.074,.025,.032,.036,pal.skin,8,14);box(body,0,1.839,-.097,.062,.013,.012,mouth);ell(body,0,1.816,-.126,.066,.028,.026,pal.skin,7,12);
ell(body,0,1.995,-.228,.134,.068,.130,hair);ell(body,0,2.043,-.235,.164,.08,.15,pal.yellow,10,24);cylinder(body,0,2.005,-.217,.175,.032,pal.yellow,'y',24);box(body,0,2.005,-.058,.28,.025,.12,pal.yellow);
for(const x of [-.145,.145]){ell(body,x,1.48,-.02,.064,.077,.185,pal.uniform);ell(body,x,.999,.19,.064,.175,.085,pal.uniform);ell(body,x,1.16,.037,.073,.099,.21,pal.uniform);ell(body,x,1.495,.155,.054,.044,.063,pal.skin);box(body,x,.817,.24,.13,.11,.21,pal.rubber)}
const driverEnd=body.length;
for(const x of [-.35,.35]){box(body,x,1.46,.91,.13,2.54,.15,pal.dark);box(body,x,1.5,1.03,.07,2.43,.075,pal.metal)}
box(body,0,2.72,.95,.85,.12,.20,pal.dark);for(const x of [-.43,.43]){box(body,x,.82,-1.19,.18,.11,.04,pal.red);box(body,x,2.23,.47,.14,.12,.075,pal.white)}cylinder(body,-.4,2.56,-.68,.09,.15,pal.orange,'y');let truck=mesh(body),emptyTruck=mesh(body.slice(0,driverBegin).concat(body.slice(driverEnd)));truck.blender=emptyTruck.blender=true;truck.driver=mesh(body.slice(driverBegin,driverEnd));
let person=[];
ell(person,0,1.31,0,.23,.32,.16,pal.vest);ell(person,0,1.03,0,.20,.16,.15,pal.uniform);box(person,0,1.10,0,.35,.23,.24,pal.uniform);for(const x of [-.105,.105])ell(person,x,.94,0,.11,.13,.12,pal.uniform);for(const x of [-.24,.24])ell(person,x,1.49,0,.105,.13,.11,pal.uniform);
for(const x of [-.13,.13]){box(person,x,1.35,.143,.035,.43,.018,hiVis);box(person,x,1.35,-.143,.035,.43,.018,hiVis)}box(person,0,1.18,.151,.37,.04,.02,hiVis);box(person,0,1.18,-.151,.37,.04,.02,hiVis);
ell(person,0,1.62,0,.07,.10,.07,pal.skin);const personBodyEnd=person.length;ell(person,0,1.76,0,.12,.15,.12,pal.skin,12,24);ell(person,0,1.88,-.01,.163,.075,.15,pal.yellow,10,24);cylinder(person,0,1.845,0,.175,.026,pal.yellow,'y',24);box(person,0,1.845,.135,.28,.025,.10,pal.yellow);
for(const x of [-.046,.046]){ell(person,x,1.783,.108,.025,.015,.012,pal.white,7,12);ell(person,x,1.783,.119,.01,.012,.007,iris,6,12)}ell(person,0,1.75,.126,.025,.032,.026,pal.skin);box(person,0,1.706,.113,.060,.011,.012,mouth);
for(const x of [-.112,.112])ell(person,x,1.76,0,.026,.041,.03,pal.skin,8,12);for(const x of [-.046,.046])box(person,x,1.805,.112,.047,.010,.012,hair);const personMesh=mesh(person),personBodyMesh=mesh(person.slice(0,personBodyEnd));let leg=[],arm=[];ell(leg,0,-.02,0,.10,.105,.11,pal.uniform);box(leg,0,-.24,0,.18,.48,.19,pal.uniform);ell(leg,0,-.46,0,.095,.11,.105,pal.uniform);box(leg,0,-.66,0,.15,.40,.16,pal.uniform);box(leg,0,-.88,.06,.19,.15,.29,pal.dark);ell(arm,0,-.03,0,.085,.10,.085,pal.uniform);box(arm,0,-.18,0,.13,.31,.14,pal.uniform);ell(arm,0,-.32,0,.067,.08,.071,pal.uniform);box(arm,0,-.43,0,.12,.25,.13,pal.uniform);ell(arm,0,-.57,0,.069,.086,.069,pal.skin);let legMesh=mesh(leg),armMesh=mesh(arm);
function tintMesh(data,variant){if(!variant)return mesh(data);let a=data.slice(),skin=[pal.skin,color(0x9e6549),color(0xd9a67c),color(0x75452f)][variant],vest=[pal.vest,color(0xff9e36),color(0xa9d957),color(0xf8cf42)][variant],uniform=[pal.uniform,color(0x325c6b),color(0x506579),color(0x4e545c)][variant];for(let i=0;i<a.length;i+=9){const c=[a[i+6],a[i+7],a[i+8]];for(const [from,to] of [[pal.skin,skin],[pal.vest,vest],[pal.uniform,uniform]])if(c.every((v,k)=>Math.abs(v-from[k])<.002)){a[i+6]=to[0];a[i+7]=to[1];a[i+8]=to[2];break}}return mesh(a)}
let farPerson=[];box(farPerson,0,1.28,0,.36,.55,.23,pal.vest);box(farPerson,0,.99,0,.32,.19,.22,pal.uniform);box(farPerson,0,1.74,0,.20,.23,.20,pal.skin);box(farPerson,0,1.88,0,.29,.09,.28,pal.yellow);for(const x of [-.105,.105]){box(farPerson,x,.48,0,.14,.86,.17,pal.uniform);box(farPerson,x,.08,.04,.17,.13,.23,pal.dark)}for(const x of [-.24,.24])box(farPerson,x,1.25,0,.12,.45,.13,pal.uniform);box(farPerson,0,1.23,.123,.34,.04,.012,hiVis);const farPersonVariants=[0,1,2,3].map(v=>tintMesh(farPerson,v));
const realWorkerMarkers=Array.from({length:13},(_,i)=>({...personMesh,realWorkerPose:i}));
const realCarryMarkers=Array.from({length:9},(_,i)=>({...personMesh,realCarryPose:i}));function carryPose(phase,blend){return blend>.08?((Math.floor((phase||0)*8/(Math.PI*2))%8)+8)%8:8}
const realMonitorMarkers=realWorkerMarkers.map(m=>({...m,realMonitor:true}));
function supervisorUniform(data){let a=data.slice();for(let i=6;i<a.length;i+=9){const c=a.slice(i,i+3);for(const [from,to] of [[pal.vest,color(0x284e8c)],[pal.uniform,color(0x263447)],[pal.yellow,color(0xf2f5f7)]])if(c.every((v,k)=>Math.abs(v-from[k])<.002)){a.splice(i,3,...to);break}}return mesh(a)}
const monitorPersonMesh=supervisorUniform(person),monitorBodyMesh=supervisorUniform(person.slice(0,personBodyEnd)),monitorLegMesh=supervisorUniform(leg),monitorArmMesh=supervisorUniform(arm);
function realWalkPose(phase,blend){return blend>.08?((Math.floor((phase||0)*12/(Math.PI*2))%12)+12)%12:12;}
const npcPersonVariants=[personMesh,...[1,2,3].map(v=>tintMesh(person,v))],npcLegVariants=[legMesh,...[1,2,3].map(v=>tintMesh(leg,v))],npcArmVariants=[armMesh,...[1,2,3].map(v=>tintMesh(arm,v))];personBodyMesh.workerParts=['workerBody'];for(let v=0;v<4;v++){npcPersonVariants[v].workerParts=['workerBody','workerHead'];npcPersonVariants[v].workerVariant=v;npcLegVariants[v].workerParts=['workerLeg'];npcLegVariants[v].workerVariant=v;npcArmVariants[v].workerParts=['workerArm'];npcArmVariants[v].workerVariant=v;}
function pitchTransform(x,y,z,a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,x,y,z,1])}
let npcParcelGeo=[],workerBoxGeo=[];carton(npcParcelGeo,0,1.10,.38,.43,.32,.32,1);carton(workerBoxGeo,0,.22,0,.43,.42,.41,0);const npcParcel=mesh(npcParcelGeo),workerBoxMesh=mesh(workerBoxGeo);
let farTruckGeo=[],farCargoGeo=[];box(farTruckGeo,0,.45,-.2,1.13,.52,2.0,pal.yellow);box(farTruckGeo,0,.94,-.65,1.16,.45,.85,pal.yellow);for(const x of [-.47,.47]){for(const z of [-.72,.58])cylinder(farTruckGeo,x,.36,z,.32,.22,pal.dark,'x',10);for(const z of [-.75,.34])box(farTruckGeo,x,1.60,z,.075,1.75,.075,pal.dark);box(farTruckGeo,x,1.44,1.0,.12,2.5,.12,pal.dark)}box(farTruckGeo,0,2.46,-.22,1.12,.12,1.4,pal.yellow);box(farTruckGeo,0,1.43,-.18,.35,.45,.30,pal.vest);ell(farTruckGeo,0,1.86,-.17,.12,.15,.12,pal.skin,6,8);ell(farTruckGeo,0,1.98,-.17,.15,.07,.14,pal.yellow,6,8);box(farCargoGeo,0,.10,0,1.2,.15,1.15,pal.wood);box(farCargoGeo,0,.62,0,1.1,.9,1.0,pal.card[0]);const farTruckMesh=mesh(farTruckGeo),farCargoMesh=mesh(farCargoGeo);
function drawNPC(a){let root=transform(a.x,0,a.z,a.a),swing=Math.sin(a.walkPhase||0)*.42*(a.walkBlend||0);
 if(a.kind==='truck'){const h=a===sim.helper?.truck?sim.helper:null,height=h?h.height:a.lift??.38,far=camPos&&Math.hypot(a.x-camPos[0],a.z-camPos[2])>(gl?qualityConfig[quality].detail:10);draw(far?farTruckMesh:truck,root);if(!far)drawVehicleWheels(root,a.phase*a.speed);if(height>1.35)draw(mastExtend,transform(a.x,height-1.35,a.z,a.a));draw(far?oldForks:forks,transform(a.x,height,a.z,a.a));if(h?h.held:a.loaded){const pose=mul(root,transform(0,Math.max(0,height-.16),1.64));if(far)draw(farCargoMesh,pose);else drawStage1CPallet(pose);}return}
 root=mul(root,new Float32Array([1,0,0,0,0,a.scale,0,0,0,0,1,0,0,0,0,1]));const v=a.variant||0;if(camPos&&Math.hypot(a.x-camPos[0],a.z-camPos[2])>(gl?qualityConfig[quality].detail*1.35:9)){draw(farPersonVariants[v],root);return}const holding=a.loaded;if(threeEngine?.realWorkerReady&&quality>=1&&(!holding||threeEngine.realCarryReady)){draw(holding?realCarryMarkers[carryPose(a.walkPhase,a.walkBlend)]:realWorkerMarkers[realWalkPose(a.walkPhase,a.walkBlend)],root);if(holding)draw(npcParcel,root);return}draw(npcPersonVariants[v],root);if(holding)draw(npcParcel,root);for(const sign of [-1,1]){draw(npcLegVariants[v],mul(root,pitchTransform(sign*.105,.96,0,sign*swing)));draw(npcArmVariants[v],mul(root,pitchTransform(sign*.24,1.49,0,holding?-.88:-sign*swing*.8)))}}
function drawWalker(firstPerson=false){const a=animationPose(),sc=a?a.scale:1,root=mul(transform(a?a.x:sim.walkX,a?a.y:0,a?a.z:sim.walkZ,boardingAnim?sim.angle:sim.walkAngle),new Float32Array([1,0,0,0,0,sc,0,0,0,0,1,0,0,0,0,1])),swing=a?a.swing:sim.walkSpeed>.05?Math.sin(sim.walkPhase)*.42:0;const held=sim.role==='worker'?sim.heldCrates.length:0;if(!firstPerson&&threeEngine?.realWorkerReady&&quality>=1&&(!held||threeEngine.realCarryReady)){draw(held?realCarryMarkers[carryPose(sim.walkPhase,sim.walkSpeed)]:(sim.role==='monitor'&&threeEngine.realMonitorReady?realMonitorMarkers:realWorkerMarkers)[realWalkPose(sim.walkPhase,sim.walkSpeed)],root);for(let i=0;i<held;i++)draw(workerBoxMesh,mul(root,transform(0,.70+i*.43,.43)));return}draw(sim.role==='monitor'?(firstPerson?monitorBodyMesh:monitorPersonMesh):(firstPerson?personBodyMesh:personMesh),root);for(let i=0;i<held;i++)draw(workerBoxMesh,mul(root,transform(0,.70+i*.43,.43)));for(const sign of [-1,1]){draw(sim.role==='monitor'?monitorLegMesh:legMesh,mul(root,pitchTransform(sign*.105,.96,0,sign*swing)));draw(sim.role==='monitor'?monitorArmMesh:armMesh,mul(root,pitchTransform(sign*.24,1.49,0,held?-.88:-sign*swing*.8)))}}
let cab=[];
box(cab,0,1.02,.42,1.08,.22,.36,pal.dark);box(cab,0,1.14,.36,.32,.03,.15,pal.metal);box(cab,0,1.159,.35,.24,.011,.105,pal.blue);
cylinder(cab,0,1.18,.18,.032,.37,pal.metal,'y');
for(const x of [-.44,.44]){box(cab,x,1.42,1.03,.066,2.46,.115,pal.dark);box(cab,x,1.47,1.10,.034,2.42,.045,pal.metal)}
box(cab,0,2.68,1.04,.96,.075,.12,pal.dark);
for(const x of [-.53,.53]){box(cab,x,1.18,.40,.11,.024,.18,pal.yellow);box(cab,x,1.23,.42,.045,.10,.047,pal.dark)}
// === STAGE 1C START ===
// 12: cab instrument panel and hydraulic controls
const cabBlack=color(0x18232b),cabScreen=color(0x263c43);
box(cab,0,1.18,.35,.29,.023,.13,cabBlack);
box(cab,0,1.194,.35,.23,.005,.087,cabScreen);
for(const x of [-.07,0,.07])box(cab,x,1.198,.35,.038,.003,.037,pal.green);
for(const x of [.31,.37,.43]){
  cylinder(cab,x,1.29,.38,.012,.12,pal.metal,'y',10);
  ell(cab,x,1.36,.38,.026,.036,.026,pal.rubber,5,10);
}
let interior=mesh(cab);
// === STAGE 1C END ===
let wheelGeo=[];torus(wheelGeo,0,0,0,.175,.018,pal.rubber);cylinder(wheelGeo,0,0,0,.055,.035,pal.dark,'y');box(wheelGeo,0,0,0,.30,.025,.033,pal.dark);box(wheelGeo,0,0,.08,.035,.025,.16,pal.dark);box(wheelGeo,0,.012,-.172,.028,.018,.03,pal.yellow);let wheelModel=mesh(wheelGeo);

// === STAGE 1C START ===
// 12: steel forks and retained moving mast bounds
let f=[];box(f,0,.5,1.10,.86,.17,.13,pal.metal);
for(const x of [-.30,.30]){
  box(f,x,.3,1.17,.10,.55,.12,pal.metal);
  box(f,x,.075,1.70,.105,.082,1.12,pal.metal);
  box(f,x,.51,1.176,.11,.045,.024,pal.dark);
  for(const y of [.18,.38])cylinder(f,x,y,1.22,.021,.025,pal.dark,'x',10);
}
let forks=mesh(f);forks.look='steel';forks.shadowGroup='forklift';const oldForks={...forks};forks.realFork=true;
let ext=[];for(const x of [-.31,.31])box(ext,x,1.45,1.06,.055,2.45,.06,pal.metal);
let mastExtend=mesh(ext);mastExtend.look='steel';mastExtend.shadowGroup='forklift';
// === STAGE 1C END ===
let p=[];for(const x of [-.51,0,.51])box(p,x,.08,0,.1,.16,1.15,pal.wood);for(let z=-.46;z<=.46;z+=.23)box(p,0,.19,z,1.20,.055,.19,pal.wood);for(const x of [-.30,.30]){carton(p,x,.53,0,.57,.62,1.05,0);carton(p,x,1.05,0,.55,.42,1.01,1)}let pallet=mesh(p);pallet.look='card';
// === STAGE 1C START ===
// 13: translucent stretch-film shell and highlight strips, no collision geometry
let filmGeo=[];const filmTint=color(0xdce8e9);
box(filmGeo,0,.742,0,1.184,1.054,1.066,filmTint);
const palletFilm=mesh(filmGeo);palletFilm.transparent=.115;
palletFilm.stage1cFilm=true;palletFilm.noShadow=true;
let bands=[];
for(const y of [.28,.44,.65,.85,1.06,1.23]){
  for(const x of [-.594,.594])box(bands,x,y,0,.002,.009,1.066,color(0xe4edf0));
  for(const z of [-.535,.535])box(bands,0,y,z,1.185,.009,.002,color(0xe4edf0));
}
const palletBands=mesh(bands);palletBands.transparent=.085;
palletBands.stage1cFilm=true;palletBands.noShadow=true;
// Quality gate and proximity gate keep the extra batches out of distant scenery.
function drawStage1CPallet(pose){
  draw(pallet,pose);
  if(gl&&(threeEngine||advanced)&&quality>=1&&camPos&&Math.hypot(pose[12]-camPos[0],pose[14]-camPos[2])<24){
    draw(palletFilm,pose);draw(palletBands,pose);
  }
}
// === STAGE 1C END ===
let dent=[];box(dent,0,1.25,.533,.62,.09,.017,pal.orange);box(dent,.605,.58,0,.017,.30,.15,color(0x87633f));let damaged=mesh(dent);
let goalA=[],goalB=[];rect(goalA,0,0,2.45,2.4,pal.yellow,.04);rect(goalB,0,0,1.42,1.52,pal.green,.035);let markA=mesh(goalA),markB=mesh(goalB);let shelfFrame=[];for(const z of [-.83,.83])box(shelfFrame,0,.72,z,.028,1.42,.055,pal.green);box(shelfFrame,0,1.43,0,.028,.055,1.68,pal.green);let shelfMark=mesh(shelfFrame);let beaconA=[],beaconB=[];box(beaconA,0,.07,0,1.75,.10,1.72,color(0x68572d));box(beaconB,0,.07,0,1.75,.10,1.72,color(0x266d50));let ba=mesh(beaconA),bb=mesh(beaconB);
let arrowA=[],arrowB=[];for(const [ar,col] of [[arrowA,pal.yellow],[arrowB,pal.green]]){tri(ar,[-.35,0,0],[.35,0,0],[0,-.42,0],[0,0,1],col);tri(ar,[.35,0,0],[-.35,0,0],[0,-.42,0],[0,0,-1],col)}let aa=mesh(arrowA),ab=mesh(arrowB);
let sh=[];box(sh,0,.026,0,1.5,.011,2.3,color(0x323d45));let shadow=mesh(sh);for(const m of [shadow,markA,markB,shelfMark,aa,ab])m.noShadow=true;
let camPos=null,prevAngle=0,threeEngine=null,threeAttempted=false;
function prepareRenderer(){if(!gl||threeAttempted||contextLost)return;threeAttempted=true;try{if(window.createWarehouseThreeRenderer)threeEngine=window.createWarehouseThreeRenderer(canvas,gl);graphicsName=threeEngine?'three.js':'webgl-fallback'}catch(e){graphicsName='webgl-fallback';console.warn("Three.js unavailable; compatible rendering retained.",e.message)}if(!threeEngine)initRawGL()}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;graphicsName='context-lost';release();if(sim.mode==='playing')pause()});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;rawReady=false;rawGeneration++;prog=null;shadowProg=null;shadowBuffer=null;resetGraphicsSampling();graphicsName=threeEngine?'three.js':'webgl-fallback';last=0;softLast=0});
document.addEventListener('visibilitychange',()=>{if(document.hidden)release();last=0;perfLast=0});
function frame(now){if(!gl&&!soft)return;if(contextLost){last=now;requestAnimationFrame(frame);return}prepareRenderer();window.WarehouseOnline?.tick(now);const elapsed=Math.max(.001,Math.min(.24,(now-last)/1000||.016)),dt=Math.min(.10,elapsed);last=now;if(returnAnim){if(sim.mode==='playing')advanceReturn(elapsed)}else if(boardingAnim){if(sim.mode==='playing')boardingAnim.t+=elapsed;if(boardingAnim.t>=.85){const into=boardingAnim.into;boardingAnim=null;release();if(into){cameraMode=savedDriveCamera;camPos=null}updateHUD()}}else for(let t=elapsed;t>0;t-=.04)sim.step(Math.min(.04,t),input);animateWheel(dt);playerWheelPhase+=sim.v*dt;
 while(sim.messages.length){let ev=sim.messages.shift();window.WarehouseOnline?.onGameEvent(ev);notify(ev.msg);if(ev.type==='engage')beep(310,.13);if(ev.type==='pickup')beep(560,.14);if(ev.type==='delivery')celebrate();if(ev.type==='hit')beep(170,.22);if(ev.type==='cargo'){beep(260,.11,.05);setTimeout(()=>beep(120,.08,.035),70)}if(ev.type==='lost'||ev.type==='won'){if(ev.type==='won')celebrate();showMenu(sim.mode)}}
 if(gain&&soundCtx){gain.gain.value=muted||sim.mode!=='playing'||sim.onFoot||sim.role!=='driver'?0:.012+Math.abs(sim.v)*.004;motor.frequency.value=45+Math.abs(sim.v)*18}
 let apose=animationPose(),vx=apose?apose.x:sim.viewX,vz=apose?apose.z:sim.viewZ,va0=sim.viewAngle;let target=[vx+Math.sin(va0)*1.5,1.0,vz+Math.cos(va0)*1.5];const {aspect,width,height}=renderDimensions(now);if(!threeEngine&&(canvas.width!==width||canvas.height!==height)){canvas.width=width;canvas.height=height}const interval=sim.mode==='playing'?(gl?0:43):100;if(now-softLast<interval){requestAnimationFrame(frame);return}softLast=now;if(gl)drawQueue.length=0;
 let fx=Math.sin(va0),fz=Math.cos(va0),va=va0+cabYaw,vfx=Math.sin(va),vfz=Math.cos(va),vrx=Math.cos(va),vrz=-Math.sin(va),portrait=aspect<.9,raiseCam=(cabPitch+.10)*5;
 if((sim.onFoot||boardingAnim)&&cameraMode!==3)target=[vx,1.1,vz];if(cameraMode===3){target=[vx+Math.sin(va)*7,(sim.onFoot?1.68:2.10)+Math.sin(cabPitch)*7,vz+Math.cos(va)*7]}let desired=sim.onFoot&&cameraMode===4?[vx+vfx*4.5+vrx*.35,Math.max(2.3,3.0+raiseCam),vz+vfz*4.5+vrz*.35]:cameraMode===3?[vx+fx*(sim.onFoot?.20:.07),sim.onFoot?1.68:2.10,vz+fz*(sim.onFoot?.20:.07)]:cameraMode===2?[vx-vfx*1.8,Math.max(12,16+raiseCam),vz-vfz*1.8]:cameraMode===1?[vx+vrx*6-vfx*2,Math.max(2.6,4+raiseCam),vz+vrz*6-vfz*2]:[vx-vfx*(sim.onFoot?4.5:portrait?9:7)+vrx*(sim.onFoot?.9:2.7),Math.max(2.6,(sim.onFoot?3.3:portrait?6.7:4.7)+raiseCam),vz-vfz*(sim.onFoot?4.5:portrait?9:7)+vrz*(sim.onFoot?.9:2.7)];

 if(boardingAnim){const side=boardingAnim.side,sx=Math.cos(sim.angle)*side,sz=-Math.sin(sim.angle)*side;desired=[vx+sx*4.5-Math.sin(sim.angle)*1.4,2.7,vz+sz*4.5-Math.cos(sim.angle)*1.4];target=[vx,1.1+(apose?.y||0),vz]}if(sim.role==='monitor'&&sim.monitorSeated){const z=sim.monitorZone<0?-168:zoneCenters[sim.monitorZone];if(sim.monitorZone<0){desired=[5.7,1.60,-166.73];target=[5.7,1.16,-168.35]}else{const side=sim.monitorZone%2?1:-1;desired=[side*13.8,5.4,z-21];target=[side*14.3,1.0,z+9]}const dx=target[0]-desired[0],dy=target[1]-desired[1],dz=target[2]-desired[2],yaw=Math.atan2(dx,dz)+cabYaw,pitch=Math.max(-1.15,Math.min(1.15,Math.atan2(dy,Math.hypot(dx,dz))+cabPitch+.10)),len=Math.hypot(dx,dy,dz);target=[desired[0]+Math.sin(yaw)*Math.cos(pitch)*len,desired[1]+Math.sin(pitch)*len,desired[2]+Math.cos(yaw)*Math.cos(pitch)*len]}
 if(sim.onFoot&&!boardingAnim&&cameraMode!==3&&sim.role==='driver'){
 const dx=desired[0]-vx,dz=desired[2]-vz,len=dx*dx+dz*dz;
 const obstruction=(px,pz)=>{const t=Math.max(0,Math.min(1,((px-vx)*dx+(pz-vz)*dz)/(len||1)));return Math.hypot(vx+t*dx-px,vz+t*dz-pz)<1.33};
 if(obstruction(sim.x,sim.z)&&cameraMode!==2){const alt=[vx-dx,desired[1],vz-dz];if(!sim.collision(alt[0],alt[2],.22))desired=alt;else desired=[vx+dx*.42,desired[1]+.5,vz+dz*.42]}
 }
 if(!camPos)camPos=desired;else camPos=camPos.map((c,i)=>c+(desired[i]-c)*Math.min(1,dt*6));const viewProj=mul(projection(aspect,cameraMode===3?(portrait?1.18:1.23):portrait?1.13:.95),look(camPos,target));if(!gl){softVP=viewProj;softEye=camPos;softFaces=[]}draw(warehouse);if(Math.abs(camPos[2]+160)<55)draw(stage1bSignsMesh);
if(Math.abs(camPos[2]+168)<70){draw(officeMesh);draw(officeScreens);if(gl&&(threeEngine||advanced)&&quality>=1)draw(officeGlass);drawSupervisor()}
for(const g of sections)if(Math.abs(g.z-camPos[2])<(gl?qualityConfig[quality].view:36)){draw(stage1aFloorM,g.pose);draw(stage1aPaintM,g.pose);draw(wm,g.pose);if(cameraMode===3||camPos[1]<5.7){draw(rm,g.pose);draw(stage1aLEDM,g.pose)}}for(const g of rackModels){let d=Math.hypot(g.x-camPos[0],g.z-camPos[2]);if(d<(gl?qualityConfig[quality].detail:15))draw(g.m,g.pose);else if(d<(gl?qualityConfig[quality].view:40))draw(g.far,g.pose)}for(const r of receivingModels)if(Math.hypot(r.x-camPos[0],r.z-camPos[2])<(gl?68:42))draw(receivingMesh,r.pose);for(const a of sim.npcs)if(Math.hypot(a.x-camPos[0],a.z-camPos[2])<(gl?45:28))drawNPC(a);window.WarehouseOnline?.drawPeers(viewProj);if(sim.role==='driver'){if(!threeEngine&&(!advanced||quality<2))draw(shadow,transform(sim.x,0,sim.z,sim.angle));draw(sim.role==='monitor'||sim.onFoot||boardingAnim?emptyTruck:cameraMode===3?interior:truck,transform(sim.x,0,sim.z,sim.angle));if(cameraMode!==3||sim.onFoot||boardingAnim)drawVehicleWheels(transform(sim.x,0,sim.z,sim.angle),playerWheelPhase);draw(wheelModel,mul(transform(sim.x,0,sim.z,sim.angle),transform(0,cameraMode===3&&!sim.onFoot?1.42:1.58,cameraMode===3&&!sim.onFoot?.18:.16,-wheelVisual*Math.PI/180)));if(sim.height>1.35)draw(mastExtend,transform(sim.x,sim.height-1.35,sim.z,sim.angle));draw(cameraMode===3&&!sim.onFoot?oldForks:forks,transform(sim.x,sim.height,sim.z,sim.angle));}if(boardingAnim||sim.onFoot)drawWalker(!boardingAnim&&cameraMode===3);
 if(sim.role==='worker')for(const c of sim.workerCrates)if(c.state!=='held'&&Math.abs(c.p[1]-camPos[2])<60)draw(workerBoxMesh,transform(c.p[0],0,c.p[1]));
 for(let i=sim.index;i<sim.jobs.length;i++){if(i===sim.index&&(sim.carry||sim.helper?.held))continue;const j=sim.jobs[i];drawStage1CPallet(transform(j.p[0],0,j.p[1],j.rot||0));if(j.damage)draw(damaged,transform(j.p[0],0,j.p[1],j.rot||0))}
 for(const done of sim.completed){drawStage1CPallet(transform(done.p[0],done.y||0,done.p[1],done.rot||0));if(done.damage)draw(damaged,transform(done.p[0],done.y||0,done.p[1],done.rot||0))}
 if(sim.carry){let p=sim.loadPose();if(p){drawStage1CPallet(transform(p.x,p.y,p.z,p.rot));if(sim.job?.damage)draw(damaged,transform(p.x,p.y,p.z,p.rot))}}
 if(sim.goal){const [x,z]=sim.goal;const sy=sim.role==='driver'&&sim.carry&&sim.job?sim.job.shelf:0;draw(sim.carry?markB:markA,transform(x,sy,z));if(sim.carry&&sim.job)draw(shelfMark,transform(sim.job.rackX-sim.job.side*1.22,sy,z));const y=sy+1.75+Math.sin(now/280)*.15;draw(sim.carry?ab:aa,transform(x,y,z,Math.atan2(camPos[0]-x,camPos[2]-z)))}
 if(gl){if(threeEngine){try{threeEngine.render(drawQueue,projection(aspect,cameraMode===3?(portrait?1.18:1.23):portrait?1.13:.95),look(camPos,target),camPos,quality,width,height);drawQueue.length=0}catch(e){console.warn("Three.js render fallback",e.message);try{threeEngine.dispose()}catch{}threeEngine=null;rawReady=false;rawGeneration++;canvas.width=width;canvas.height=height;gl.enable(gl.DEPTH_TEST);flushWebGL(viewProj,camPos)}}else flushWebGL(viewProj,camPos)}else softFlush();if(now-prevAngle>100){drawMap();updateHUD();prevAngle=now}requestAnimationFrame(frame)}
window.addEventListener('contextmenu',e=>e.preventDefault());
translate();setSound();requestAnimationFrame(frame);
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
