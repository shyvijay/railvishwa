"""Turns two short pieces of real waterfall footage into one sheet of seamless, looping frames for the falling water.
usage: make_loops.py <folder with cascade frames> <folder with falling-stream frames> <out.webp>

Footage: Justin Hoot, CC0, archive.org: justin-hoot-kurdistan-handheld-barzewe-waterfall (A7IV_1963, from 0.2 s) and
justin-hoot-kurdistan-handheld-badawan-waterfall (A7SIII_1348, from 1 s). Frames were taken out with
  ffmpeg -ss 0.2 -t 2.2 -i A7IV_1963.MP4 -vf "crop=1900:2160:900:0,scale=950:-2,format=gray" -r 30 cascade/%03d.png
  ffmpeg -ss 1 -t 2.2 -i A7SIII_1348.MP4 -vf "crop=760:1700:1660:300,format=gray" -r 30 stream/%03d.png
The sheet holds 32 frames of the cascade, then 32 of the stream, 8 to a row."""
import sys,glob
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,shift,zoom
SIZE,N,LAP=320,32,14
def load(folder):return np.stack([np.asarray(Image.open(p),np.float32)/255 for p in sorted(glob.glob(folder+'/*.png'))[:N+LAP]])
def steady(f,box):
    """Holds the rocks in `box` still: the camera was in someone's hands."""
    y0,y1,x0,x1=box;win=np.outer(np.hanning(y1-y0),np.hanning(x1-x0));cut=lambda a:np.fft.fft2((a[y0:y1,x0:x1]-a[y0:y1,x0:x1].mean())*win)
    a=cut(f[0]);out=[f[0]]
    for g in f[1:]:
        c=a*np.conj(cut(g));c=np.abs(np.fft.ifft2(c/(np.abs(c)+1e-6)));k=np.unravel_index(gaussian_filter(c,1,mode='wrap').argmax(),c.shape);d=[v-n if v>n//2 else v for v,n in zip(k,c.shape)];out.append(shift(g,d,order=1,mode='nearest'))
    return np.stack(out)
def blend(a,b,w,mean):
    """Crossfade that keeps the contrast: a plain one turns foam to grey halfway."""
    return mean+((a-mean)*w+(b-mean)*(1-w))/np.sqrt(w*w+(1-w)**2)
def wrap(f,axis,lap):
    """Makes the far edge run on into the near one."""
    n=f.shape[axis]-lap;s=lambda a,b:tuple(slice(a,b) if k==axis else slice(None) for k in range(f.ndim));w=np.linspace(0,1,lap)*1.;w=(w*w*(3-2*w)).reshape([-1 if k==axis else 1 for k in range(f.ndim)])
    head=blend(f[s(0,lap)],f[s(n,n+lap)],w,f.mean());return np.concatenate([head,f[s(lap,n)]],axis)
def tile(f,box,still,keep):
    y0,y1,x0,x1=box;f=f[:,y0:y1,x0:x1]
    f=np.stack([zoom(g,(SIZE*1.25/g.shape[0],SIZE*1.25/g.shape[1]),order=1) for g in f])
    mean=f.mean(0);f=f-mean*(1-still)-gaussian_filter(mean,SIZE/7)*still*(1-keep) # fixed rocks and light would show as a pattern
    f=wrap(wrap(wrap(f,0,LAP),1,SIZE//4),2,SIZE//4);lo,hi=np.percentile(f,(1.5,99.2));return np.clip((f-lo)/(hi-lo),0,1)
if __name__=='__main__':
    a,b=load(sys.argv[1]),load(sys.argv[2]);print(a.shape,b.shape)
    a=tile(steady(a,(560,1000,20,920)),(440,800,345,735),.22,.3);b=tile(b,(760,1290,222,432),.22,.1)
    print(a.shape,b.shape);f=np.concatenate([a,b]);sheet=np.zeros((SIZE*8,SIZE*8),np.uint8)
    for k,g in enumerate(f):sheet[k//8*SIZE:k//8*SIZE+SIZE,k%8*SIZE:k%8*SIZE+SIZE]=np.round(g*255)
    Image.fromarray(sheet).save(sys.argv[3],quality=62,method=6)
