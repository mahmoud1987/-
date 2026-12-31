import bpy, math, json, base64, struct
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,rgb,metal=0,rough=.5):
 m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
Y=mat('Industrial yellow enamel',(0.95,.58,.035),.3,.29);D=mat('Powder-coated graphite',(.06,.08,.10),.45,.44);R=mat('Molded black rubber',(.024,.026,.032),0,.8);M=mat('Brushed stainless steel',(.37,.42,.46),.82,.29);L=mat('Amber lens',(.95,.34,.015),.1,.24);RED=mat('Tail lamp',(.71,.035,.022),.1,.26);W=mat('Cool white lamp',(.9,.95,1),.1,.2);S=mat('Seat vinyl',(.08,.085,.09),0,.63)
def xyz(p):return (p[0],-p[2],p[1])
def box(name,p,sz,m,b=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.name=name;o.dimensions=(sz[0],sz[2],sz[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b:
  mod=o.modifiers.new('Rounded manufacturing edges','BEVEL');mod.width=min(b,*[x*.45 for x in sz]);mod.segments=2
  nor=o.modifiers.new('Weighted panel normals','WEIGHTED_NORMAL');nor.keep_sharp=True
 return o
def cylinder(name,p,r,length,m,axis='y',v=24):
 rot=(0,0,0) if axis=='y' else (0,math.pi/2,0) if axis=='x' else (math.pi/2,0,0)
 bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=length,location=xyz(p),rotation=rot);o=bpy.context.object;o.name=name;o.data.materials.append(m)
 be=o.modifiers.new('Machined seam','BEVEL');be.width=.009;be.segments=1
 for face in o.data.polygons:face.use_smooth=len(face.vertices)==4
 return o
def beam(name,p,q,r,m):
 a,b=Vector(xyz(p)),Vector(xyz(q));d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');o.data.materials.append(m)
 return o
box('Steel chassis',(0,.39,-.17),(1.18,.31,2.05),D,.05)
box('Cast counterweight',(0,.68,-.70),(1.18,.75,1.04),Y,.16)
box('Engine cover',(0,1.03,-.69),(1.12,.10,.91),Y,.06)
box('Rear bumper',(0,.39,-1.19),(1.13,.23,.16),R,.055)
box('Rear grille',(0,.72,-1.22),(.61,.33,.028),D,.035)
for k in range(9):box('Grille louver',(0,.592+k*.032,-1.241),(.55,.012,.023),M,.005)
for x in [-.425,.425]:
 box('Lamp surround',(x,.86,-1.229),(.23,.17,.04),D,.035)
 box('Brake lens',(x,.875,-1.254),(.17,.089,.03),RED,.018)
 box('Indicator lens',(x,.808,-1.254),(.17,.034,.03),L,.009)
 box('Front fender',(x,.63,.53),(.30,.21,.64),Y,.06)
 box('Side access panel',(x*1.36,.74,-.63),(.034,.43,.70),Y,.016)
 box('Door hinge',(x*1.41,.86,-.94),(.04,.095,.10),M,.008)
 for z in [-.91,-.79,-.67,-.55,-.43]:box('Vent slot',(x*1.41,.81,z),(.014,.10,.045),D,.007)
 box('Foot step',(x*1.35,.42,.08),(.17,.08,.40),M,.015)
 for z in [-.09,-.01,.07,.15,.23]:box('Anti slip bar',(x*1.35,.467,z),(.16,.018,.035),D,.005)
 for z in [-.73,.36]:box('ROPS pillar',(x*1.1,1.69,z),(.075,1.50,.085),D,.012)
 box('Front worklight',(x,2.24,.39),(.18,.13,.10),D,.02);box('Lamp lens',(x,2.24,.45),(.14,.095,.016),W,.008)
 box('Mast rail',(x*.80,1.46,.91),(.13,2.54,.16),D,.012);box('Inner mast rail',(x*.80,1.51,1.02),(.065,2.42,.08),M,.008)
 cylinder('Lift cylinder',(x*.87,1.10,.90),.055,1.37,D)
 cylinder('Chrome piston',(x*.87,1.82,.90),.035,.86,M)
 beam('Hydraulic pipe',(x*.83,.54,.79),(x*.83,1.91,.79),.017,R)
box('Passenger floor',(0,.64,.09),(1.10,.16,1.06),D,.04)
box('Seat support',(0,.95,-.29),(.43,.49,.40),D,.03)
box('Upholstered seat cushion',(0,1.18,-.27),(.50,.14,.49),S,.055)
box('Upholstered seatback',(0,1.45,-.55),(.49,.47,.16),S,.055)
box('Dash shroud',(0,1.10,.29),(.79,.25,.35),D,.065)
box('Instrument display',(0,1.241,.31),(.25,.03,.16),M,.012)
box('Overhead guard',(0,2.45,-.19),(1.17,.10,1.42),Y,.035)
for x in [-.38,-.19,0,.19,.38]:box('Overhead guard bars',(x,2.387,-.19),(.04,.035,1.35),D,.005)
box('Mast crossmember',(0,2.72,.95),(.85,.12,.20),D,.014)
cylinder('Strobe base',(-.39,2.53,-.66),.10,.065,D)
cylinder('Amber beacon',(-.39,2.595,-.66),.085,.10,L)
box('Rear ID plate',(0,.97,-1.226),(.31,.06,.014),W,.006)
# === STAGE 1C START ===
# 12: fork chassis industrial details
# Reuse the existing eight materials; detail stays inside the original vehicle envelope.
for x in [-.425,.425]:
 box('Mast roller carriage cover',(x*.80,1.34,1.076),(.105,.39,.045),D,.012)
 for y in [.48,2.18]:cylinder('Mast mounting bolt',(x*.80,y,1.075),.027,.036,M,'x',12)
 beam('Hydraulic return hose',(x*.84,.57,.82),(x*.84,1.73,.84),.015,R)
 beam('Hydraulic upper bend',(x*.84,1.73,.84),(x*.75,2.02,.91),.015,R)
 box('Counterweight panel inset',(x*1.31,.94,-.70),(.026,.13,.51),D,.012)
 box('Grip beside cab',(x*1.1,1.57,-.67),(.04,.36,.05),M,.012)
 box('Protective seat belt inset',(x*.45,1.25,-.40),(.035,.08,.23),R,.008)
 for z in [-.92,-.80,-.68]:box('Engine top cooling slot',(x*.71,1.088,z),(.24,.008,.025),D,.003)
box('Rear towing eye',(0,.37,-1.25),(.14,.08,.035),M,.01)
box('Instrument bezel',(0,1.252,.31),(.21,.013,.13),D,.008)
for x in [-.072,0,.072]:box('Instrument indicator',(x,1.261,.30),(.035,.006,.025),L,.002)

# === STAGE 1C END ===
# Store the authored model as interleaved position, smooth normal and sRGB color for the renderer.
# Material group labels preserve realistic roughness/metallic categories.
deps=bpy.context.evaluated_depsgraph_get(); data={}
for obj in bpy.context.scene.objects:
 if obj.type!='MESH':continue
 ev=obj.evaluated_get(deps);mesh=ev.to_mesh();mesh.calc_loop_triangles();mw=obj.matrix_world;nm=mw.to_3x3().inverted().transposed()
 material=obj.data.materials[0];name=material.name;entry=data.setdefault(name,{'values':[],'metalness':float(material.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value),'roughness':float(material.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value)})
 col=material.diffuse_color[:3]
 for tri in mesh.loop_triangles:
  for li in tri.loops:
   vv=mesh.vertices[mesh.loops[li].vertex_index];p=mw@vv.co;n=(nm@mesh.corner_normals[li].vector).normalized()
   entry['values'].extend([p.x,p.z,-p.y,n.x,n.z,-n.y,*col])
 ev.to_mesh_clear()
result=[]
for k,v in data.items():
 a=v.pop('values');verts=[];ix=[];lookup={}
 for i in range(0,len(a),9):
  q=tuple(round(float(x)*10000) for x in a[i:i+6]);j=lookup.get(q)
  if j is None:
   j=len(verts)//6;lookup[q]=j;verts.extend(q)
  ix.append(j)
 assert len(verts)//6<65536
 v.update(name=k,color=a[6:9],count=len(ix),vertices=base64.b64encode(struct.pack('<%sh'%len(verts),*verts)).decode(),indices=base64.b64encode(struct.pack('<%sH'%len(ix),*ix)).decode());result.append(v)
open('/tmp/warehouse-blender-model.js','w').write('window.WarehouseBlenderModel='+json.dumps(result,separators=(',',':'))+';')
print('BLENDER_MODEL',sum(r['count'] for r in result),'vertices',len(result),'materials')
bpy.ops.wm.save_as_mainfile(filepath='/tmp/warehouse-forklift.blend')
