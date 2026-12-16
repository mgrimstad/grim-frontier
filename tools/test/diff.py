# Grim Frontier test suite: diff.py (see tools/test/README.md)
import sys, os, numpy as np
from PIL import Image
A,B=sys.argv[1],sys.argv[2]; OUT=sys.argv[3] if len(sys.argv)>3 else None
TOP=110  # ignore the resource bar (live numbers)
res=[]
for f in sorted(os.listdir(A)):
  if not f.endswith('.png') or not os.path.exists(os.path.join(B,f)): continue
  a=np.asarray(Image.open(os.path.join(A,f)).convert('RGB')).astype(int); b=np.asarray(Image.open(os.path.join(B,f)).convert('RGB')).astype(int)
  if a.shape!=b.shape: res.append((f,100.0,'size')); continue
  d=np.abs(a-b).max(axis=2); d[:TOP]=0
  frac=(d>24).mean()*100
  res.append((f,frac,''))
  if OUT and frac>0.05:
    os.makedirs(OUT,exist_ok=True); m=(d>24)
    img=Image.fromarray(np.concatenate([a,b,np.stack([m*255,m*0,m*0],2)],1).astype('uint8')); img.thumbnail((1500,1000)); img.save(os.path.join(OUT,f))
for f,fr,x in res: print(f'{fr:7.3f}%  {f} {x}')
