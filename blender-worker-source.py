# Generates an articulated warehouse-worker torso, head, separate arm and leg in Blender coordinates.
import bpy, math, json, base64, struct
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,rgb,rough=.7):
 m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=rough;return m
SK=mat('Skin',(.60,.36,.23),.68);HA=mat('Hair',(.035,.021,.014),.8);EY=mat('Eye white',(.75,.8,.83),.4);IR=mat('Iris',(.06,.04,.02),.35);MOUTH=mat('Lip',(.26,.105,.075),.75);SH=mat('Uniform',(.045,.12,.19),.82);VEST=mat('Safety vest',(.92,.57,.022),.72);REF=mat('Reflective strip',(.80,.83,.80),.4);BOOT=mat('Boot',(.025,.032,.04),.73);HELMET=mat('Helmet',(.94,.61,.015),.35)
part='workerBody'
def xyz(p):return (p[0],-p[2],p[1])
def tag(o,m):o.data.materials.append(m);o['part']=part;return o
def ell(name,p,sz,m,segments=22,rings=12):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=xyz(p));o=bpy.context.object;o.name=name;o.scale=(sz[0],sz[2],sz[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);tag(o,m)
 for f in o.data.polygons:f.use_smooth=True
 return o
def box(name,p,sz,m,b=.012):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.name=name;o.dimensions=(sz[0],sz[2],sz[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);tag(o,m)
 if b:
  be=o.modifiers.new('Rounded', 'BEVEL');be.width=min(b,*[x*.42 for x in sz]);be.segments=2;no=o.modifiers.new('Smooth panels','WEIGHTED_NORMAL')
 return o
def taper(name,p,q,r1,r2,m):
 a,b=Vector(xyz(p)),Vector(xyz(q));d=b-a;bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r1,radius2=r2,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');tag(o,m)
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return o
# Proportional torso with separate shirt and reflective vest, lapels, pockets and seams.
ell('Torso under shirt',(0,1.28,0),(.201,.31,.128),SH)
ell('Chest',(0,1.41,.006),(.21,.215,.133),SH)
ell('Pelvis',(0,1.015,0),(.175,.175,.125),SH)
for x in [-.112,.112]:
 ell('Vest front panel',(x,1.32,.093),(.096,.278,.048),VEST,16,12)
 ell('Vest back panel',(x,1.32,-.096),(.096,.278,.050),VEST,16,12)
 box('Front reflective tape',(x,1.34,.143),(.032,.40,.013),REF,.005)
 box('Back reflective tape',(x,1.34,-.146),(.032,.40,.013),REF,.005)
 box('Vest pocket',(x,1.20,.146),(.10,.082,.015),VEST,.008)
for z in [-.158,.158]:box('Horizontal reflective tape',(0,1.165,z),(.355,.042,.011),REF,.004)
box('Belt',(0,1.048,0),(.33,.052,.22),BOOT,.009);box('Belt buckle',(0,1.048,.117),(.045,.033,.013),REF,.005)
ell('Neck',(0,1.61,0),(.060,.10,.059),SK)
# === STAGE 1C START ===
# 14: reflective workwear detail
# Existing articulated body: no new joint, no new material group.
box('Vest front zipper',(0,1.335,.146),(.016,.30,.012),SH,.003)
for x in [-.105,.105]:
 box('Pocket flap',(x,1.235,.155),(.086,.018,.008),REF,.003)
 box('High-vis waist edge',(x,1.109,.126),(.125,.021,.012),VEST,.003)
 box('Reflective shoulder tab',(x,1.544,.104),(.048,.028,.048),REF,.004)

# === STAGE 1C END ===
part='workerHead'
ell('Head cranium',(0,1.755,-.012),(.123,.151,.113),SK,26,16)
ell('Jaw',(0,1.694,.025),(.097,.091,.084),SK,22,14)
ell('Hair at back',(0,1.82,-.050),(.125,.075,.101),HA,22,12)
for x in [-.119,.119]:ell('Ear',(x,1.75,0),(.024,.042,.027),SK,14,8)
for x in [-.044,.044]:
 ell('Upper cheek',(x,1.733,.089),(.049,.040,.025),SK,16,10)
 ell('Eye',(x,1.783,.094),(.025,.012,.011),EY,14,8);ell('Iris',(x,1.783,.104),(.010,.010,.004),IR,14,8)
 box('Eyebrow',(x,1.806,.105),(.045,.008,.007),HA,.003)
ell('Nose bridge',(0,1.758,.112),(.019,.037,.023),SK,18,10);ell('Nose tip',(0,1.743,.13),(.025,.019,.025),SK,16,10);box('Mouth',(0,1.708,.10),(.062,.008,.011),MOUTH,.003)
ell('Hard hat dome',(0,1.864,-.014),(.166,.087,.152),HELMET,30,16)
box('Hat brim',(0,1.82,.08),(.294,.025,.22),HELMET,.016)
ell('Helmet edge',(0,1.831,-.013),(.175,.021,.158),HELMET,28,10)
box('Helmet ribs',(0,1.94,-.01),(.023,.012,.17),HELMET,.005)
# === STAGE 1C START ===
# 14: helmet detail
# Low-profile helmet ribs and chin strap blend into the existing head geometry.
for x in [-.07,.07]:
 box('Hard hat reinforcing rib',(x,1.934,-.03),(.016,.013,.12),HELMET,.005)
 taper('Helmet strap',(x*1.60,1.78,.018),(x*.75,1.68,.065),.008,.007,HA)

# === STAGE 1C END ===
part='workerArm'
ell('Shoulder',(0,-.055,0),(.085,.105,.088),SH)
taper('Sleeve upper',(0,-.07,0),(0,-.30,0),.080,.064,SH)
ell('Elbow',(0,-.31,0),(.064,.07,.065),SH)
taper('Sleeve lower',(0,-.33,0),(0,-.51,0),.063,.049,SH)
ell('Cuff',(0,-.51,0),(.053,.028,.055),SH)
ell('Hand palm',(0,-.57,.013),(.051,.074,.037),SK,16,10)
for x in [-.028,-.010,.010,.029]:ell('Finger',(x,-.616,.015),(.010,.037,.016),SK,10,6)
ell('Thumb',(.042,-.565,.033),(.019,.038,.016),SK,12,8)
# === STAGE 1C START ===
# 15: arm detail preserves joint origin
box('Sleeve cuff seam',(0,-.497,.05),(.083,.018,.012),SH,.004)

# === STAGE 1C END ===
part='workerLeg'
ell('Hip',(0,-.025,0),(.095,.10,.098),SH)
taper('Upper work trousers',(0,-.02,0),(0,-.42,0),.087,.069,SH)
ell('Knee',(0,-.43,.013),(.068,.087,.075),SH)
taper('Lower trousers',(0,-.43,0),(0,-.80,0),.069,.055,SH)
box('Work trousers pocket',(.074,-.225,.01),(.025,.18,.10),SH,.01)
ell('Boot upper',(0,-.82,.032),(.075,.12,.092),BOOT)
box('Boot toe',(0,-.89,.087),(.16,.11,.24),BOOT,.035)
box('Boot outsole',(0,-.939,.075),(.168,.034,.275),BOOT,.012)
for z in [-.025,.020,.065,.11,.155]:box('Boot tread',(0,-.955,z),(.145,.016,.018),BOOT,.004)
deps=bpy.context.evaluated_depsgraph_get();data={}
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 ev=o.evaluated_get(deps);me=ev.to_mesh();me.calc_loop_triangles();mw=o.matrix_world;nm=mw.to_3x3().inverted().transposed();m=o.data.materials[0];group=(o['part'],m.name);a=data.setdefault(group,{'values':[],'color':list(m.diffuse_color[:3]),'roughness':float(m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value)})
 for tri in me.loop_triangles:
  for li in tri.loops:
   p=mw@me.vertices[me.loops[li].vertex_index].co;n=(nm@me.corner_normals[li].vector).normalized();a['values'].append(tuple(round(float(x)*10000) for x in [p.x,p.z,-p.y,n.x,n.z,-n.y]))
 ev.to_mesh_clear()
res=[]
for (part,name),d in data.items():
 v=[];ix=[];lookup={}
 for q in d.pop('values'):
  j=lookup.get(q)
  if j is None:j=len(v)//6;lookup[q]=j;v.extend(q)
  ix.append(j)
 assert len(v)//6<65536
 d.update(part=part,name=name,count=len(ix),metalness=0,vertices=base64.b64encode(struct.pack('<%sh'%len(v),*v)).decode(),indices=base64.b64encode(struct.pack('<%sH'%len(ix),*ix)).decode());res.append(d)
open('/tmp/warehouse-worker-model.js','w').write('window.WarehouseBlenderWorkers='+json.dumps(res,separators=(',',':'))+';')
print('WORKER',sum(r['count'] for r in res),'vertices',len(res),'groups')
bpy.ops.wm.save_as_mainfile(filepath='/tmp/warehouse-worker.blend')
