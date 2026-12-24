from pathlib import Path
import subprocess,sys,numpy as np
out=Path(__file__).resolve().parent
assert out.drive.upper()=='D:'
ff,path=sys.argv[1:3]
cmd=[ff,'-loglevel','error','-nostdin','-i',path,'-vf','scale=135:240:flags=area,format=gray','-f','rawvideo','-']
frames=np.frombuffer(subprocess.check_output(cmd),dtype=np.uint8).reshape((-1,240,135))
assert len(frames)==2880
l=frames.mean(axis=(1,2))
print('Luma range:',min(l),max(l))
d=np.abs(np.diff(frames.astype(np.int16),axis=0)).mean(axis=(1,2))
print('Repeated frames',np.where(d==0)[0])
print('Loop seam difference',np.mean(np.abs(frames[0].astype(float)-frames[-1])))
cuts=[0,324,396,504,792,1044,1332,1584,1836,2124,2376,2664,2880]
for k,z in zip(cuts,cuts[1:]):
    dd=d[k:z-1]
    peaks=np.nonzero((dd[1:-1]>4*(.05+(dd[:-2]+dd[2:])*.5)) & (dd[1:-1]>2))[0]+1+k
    print('%.2fs'% (k/60), 'min, median, max motion',np.round(np.percentile(dd,[0,50,100]),2),'max at',k+dd.argmax(),'isolated spikes',peaks)
assert l.min()>16 and l.max()<240



