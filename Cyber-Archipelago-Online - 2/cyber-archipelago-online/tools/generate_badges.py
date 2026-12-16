"""Generate 12 original binary glTF badge models using only Python stdlib."""
import json, struct, math, pathlib
root=pathlib.Path(__file__).resolve().parents[1]/'public/models/badges'; root.mkdir(parents=True,exist_ok=True)
colors=['56ba8a','44b8c5','77a6ef','a1c66c','e7ae65','a58be8','e5c46b','db886f','66c5b6','d77caf','91b7e0','ffca70']
def circle(n,r,cx=0,cy=0,angle=0):
 return [(cx+r*math.cos(angle+2*math.pi*i/n),cy+r*math.sin(angle+2*math.pi*i/n)) for i in range(n)]
def rect(x,y,w,h):
 return [(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)]
def extrude(poly,z,thick):
 # Triangles with explicit normals; polygons must be convex and CCW.
 vertices=[]; normals=[]
 def tri(a,b,c):
  u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)];n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];l=math.sqrt(sum(x*x for x in n)) or 1
  vertices.extend([a,b,c]);normals.extend([tuple(x/l for x in n)]*3)
 front=[(x,y,z+thick) for x,y in poly];back=[(x,y,z) for x,y in poly]
 for i in range(1,len(poly)-1):tri(front[0],front[i],front[i+1]);tri(back[0],back[i+1],back[i])
 for i in range(len(poly)):
  j=(i+1)%len(poly);tri(back[i],back[j],front[j]);tri(back[i],front[j],front[i])
 return vertices,normals
patterns=[
 [rect(-.18,0,.1,.56),rect(.18,0,.1,.56),rect(0,.22,.46,.1),rect(0,-.22,.46,.1)],
 [circle(12,.21,0,.03),rect(0,-.25,.1,.21)],
 [circle(6,.12,-.24,.15),circle(6,.12,.24,.15),circle(6,.12,0,-.22),rect(0,.15,.4,.06),rect(0,-.02,.06,.33)],
 [rect(0,-.06,.47,.33),rect(-.16,.19,.09,.23),rect(.16,.19,.09,.23),rect(0,.3,.32,.09)],
 [rect(0,0,.59,.36),rect(0,.16,.59,.08)],
 [circle(5,.32,0,0,math.pi/2),circle(5,.17,0,0,math.pi/2)],
 [rect(-.2,.09,.12,.37),rect(.2,-.09,.12,.37),rect(0,0,.42,.09)],
 [rect(0,0,.51,.51),rect(0,.28,.24,.07)],
 [rect(0,.12,.54,.35),rect(0,-.12,.13,.16),rect(0,-.23,.38,.07)],
 [circle(16,.14,0,.21),circle(6,.27,0,-.15)],
 [rect(0,0,.47,.56),rect(0,.25,.35,.08),rect(0,-.1,.35,.06),rect(0,-.25,.35,.06)],
 [rect(0,.12,.43,.32),rect(-.25,.17,.13,.19),rect(.25,.17,.13,.19),rect(0,-.17,.12,.29),rect(0,-.33,.43,.09)]
]
for i,color in enumerate(colors):
 blob=bytearray();views=[];accessors=[];primitives=[]
 def attr(values):
  start=len(blob);blob.extend(struct.pack('<'+'f'*(len(values)*3),*(x for row in values for x in row)));views.append({'buffer':0,'byteOffset':start,'byteLength':len(blob)-start,'target':34962});accessors.append({'bufferView':len(views)-1,'componentType':5126,'count':len(values),'type':'VEC3','min':[min(v[n] for v in values) for n in range(3)],'max':[max(v[n] for v in values) for n in range(3)]});return len(accessors)-1
 def add(poly,z,h,mat):
  v,n=extrude(poly,z,h);primitives.append({'attributes':{'POSITION':attr(v),'NORMAL':attr(n)},'material':mat})
 add(circle(6,.77,angle=math.pi/2),-.09,.18,0)
 add(circle(6,.64,angle=math.pi/2),.09,.055,1)
 for shape in patterns[i]:add(shape,.145,.045,2)
 col=[int(color[n:n+2],16)/255 for n in [0,2,4]]
 def mat(c,m,r):return {'pbrMetallicRoughness':{'baseColorFactor':c+[1],'metallicFactor':m,'roughnessFactor':r}}
 doc={'asset':{'version':'2.0','generator':'Cyber Archipelago original geometry'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':primitives}],'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':accessors,'materials':[mat([.8,.57,.23],.55,.28),mat(col,.15,.49),mat([1,.91,.65],.35,.32)]}
 j=json.dumps(doc,separators=(',',':')).encode();j+=b' ' *((-len(j))%4);blob+=b'\0'*((-len(blob))%4)
 result=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob
 (root/f'badge-{i+1:02}.glb').write_bytes(result)
