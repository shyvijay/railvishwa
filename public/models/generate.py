import trimesh as t, numpy as np, os
out='/mnt/data/railvishwa-models'
for kind in ['wap7','general','sleeper','ac3tier','chaircar','vistadome','dining','generator']:
 s=t.Scene(); loco=kind=='wap7'; L=20 if loco else 23.1; W=3.2
 def add(m,c,p):
  m.visual.face_colors=c; m.apply_translation(p); s.add_geometry(m)
 def box(p,d,c): add(t.creation.box(d),c,p)
 white=[220,224,222,255]; blue=[27,75,130,255]; red=[170,42,35,255]; dark=[32,38,43,255]; steel=[105,111,115,255]; glass=[37,68,83,255]
 body=white if loco or kind in ['chaircar','vistadome','dining'] else blue if kind in ['general','sleeper'] else red
 box([0,1.05,0],[W-.2,.35,L],dark); box([0,1.4,0],[W,.35,L],body)
 # roof with curved cross section, longitudinal extrusion via rings
 xs=np.linspace(-W/2,W/2,17); profile=np.column_stack([xs,3.25+.48*np.sqrt(np.maximum(0,1-(xs/(W/2))**2))]); verts=np.array([[x,y,z] for z in [-L/2,L/2] for x,y in profile]); faces=[]
 for i in range(16): faces.extend([[i,i+1,i+17],[i+1,i+18,i+17]])
 add(t.Trimesh(verts,faces,process=False),steel,[0,0,0]); box([0,3.22,0],[W,.12,L],body)
 n=6 if loco else 8 if kind not in ['general','sleeper'] else 10; pitch=(L-5)/n
 for side in [-1,1]:
  x=side*(W/2-.06); box([x,1.78,0],[.12,.4,L],body); box([x,2.99,0],[.12,.48,L],body); box([x,1.55,0],[.14,.15,L],red if body==white else white)
  for i in range(n):
   z=(i-(n-1)/2)*pitch; ww=pitch*.72
   box([x,2.45,z-pitch/2],[.12,1.0,pitch-ww],body)
   if kind=='generator' or loco:
    box([x,2.45,z],[.12,.92,ww],dark)
    for j in range(9): box([x+side*.07,2.04+j*.1,z],[.06,.035,ww],steel)
   else:
    box([x-side*.10,2.45,z],[.035,.88,ww],glass if kind not in ['general','sleeper'] else dark)
    if kind in ['general','sleeper']:
     for j in range(5): box([x+side*.025,2.08+j*.17,z],[.055,.035,ww],steel)
  for end in [-1,1]:
   z=end*(L/2-1.2); box([x,2.4,z],[.14,1.8,2.4],body); box([x+side*.08,2.5,z],[.035,.65,.45],glass)
   for j in range(3): box([side*1.5,.88-j*.18,z],[.36,.06,.75],steel)
 for end in [-1,1]:
  z=end*(L/2-.08); box([0,2.2,z],[W,2.0,.16],body)
  if loco:
   for x in [-.7,.7]: box([x,2.72,z+end*.09],[1.1,.75,.045],glass)
   box([0,1.95,z+end*.1],[W,.24,.04],red)
  else: box([0,2.15,z+end*.12],[1.0,1.8,.24],dark)
  box([0,.85,z+end*.3],[.35,.3,.65],dark)
  bz=end*(L/2-4); box([0,.65,bz],[2.5,.45,3.2],dark)
  for dz in ([-1.1,0,1.1] if loco else [-1,1]):
   for x in [-.95,.95]:
    m=t.creation.cylinder(radius=.46,height=.19,sections=32); m.apply_transform(t.transformations.rotation_matrix(np.pi/2,[0,1,0])); add(m,steel,[x,.46,bz+dz])
 if loco:
  for z in [-5,5]:
   box([0,3.82,z],[1.5,.15,1.5],dark)
   for x in [-.45,.45]:
    for a in [-1,1]:
     p=np.array([x,3.9,z+a*.6]); q=np.array([x,4.65,z]); m=t.creation.cylinder(radius=.045,segment=[p,q]); add(m,steel,[0,0,0])
   box([0,4.68,z],[1.7,.05,.12],steel)
 s.export(f'{out}/{kind}.glb')
