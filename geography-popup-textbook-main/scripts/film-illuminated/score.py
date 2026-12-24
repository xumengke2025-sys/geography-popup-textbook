# -*- coding: utf-8 -*-
"""经纬之轮 / Meridian. 100 BPM, one beat pickup, D minor. No recordings or sample banks."""
from pathlib import Path
import numpy as np, wave
out=Path(__file__).resolve().parent
assert out.drive.upper()=='D:' and '_render-temp' in out.parts
R=48000
N=round(48.0*R)
rng=np.random.default_rng(5473)
music,room,effects,drums=[np.zeros((N,2)) for _ in range(4)]
sin=np.sin;exp=np.exp;pi=np.pi; tau=pi*2
def hz(n): return 440*2**((n-69)/12)
def secs(d):return np.arange(round(d*R))/R
def ramp(x):return np.clip(x,0,1)
def emit(start,y,amp=1,pan=0,send=.16,to=music):
    start=.6+1.2*start
    i=round(start*R);j=min(N,i+len(y))
    if j<=max(i,0):return
    sig=y[max(0,-i):j-i,None]*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])*amp
    to[max(0,i):j]+=sig
    room[max(0,i):j]+=send*sig
def color(t,lo,hi):
    z=rng.normal(size=len(t))
    f=np.fft.rfftfreq(len(z),1/R)
    a=1/np.sqrt((1+(f/hi)**6)*(1+(lo/np.maximum(f,.01))**6))
    b=np.fft.irfft(np.fft.rfft(z)*a,len(z))
    return b/(b.std()+1e-9)
def strike(at,n,a,d=1.2,p=0,kind='wire'):
    d*=1.14
    t=secs(d);w=tau*hz(n)
    # Damped metal tines, struck strings and lute. Different transient spectra.
    bell=kind=='bell';low=kind=='bass'
    if bell: modes=[(1,.96,2.1),(2.002,.33,3),(3.014,.066,5),(4.13,.14,7),(5.45,.073,11),(6.82,.038,13)]
    elif low: modes=[(1,.92,1.9),(2,.53,3),(3.003,.24,4.7),(4.002,.18,8),(6.01,.07,9)]
    else: modes=[(1,.75,3.8),(2.002,.38,5.7),(3.004,.27,8),(4.009,.105,8),(5.016,.138,10),(6.03,.072,12),(7.052,.066,14),(8.07,.051,15)]
    y=np.zeros(len(t))
    for ratio,g,fall in modes:
        x=w*ratio*(t+.00014*(1-exp(-t*97)))
        y+=g*(sin(x)+.3*sin(x*1.0015+.38))*exp(-t*fall*.91)
    y*=ramp(t/.003)*ramp((d-t)/min(d*.37,.27))
    y+=color(t,1200,4600)*exp(-t*164)*(.034 if bell else .083)
    emit(at,y,a,p,.43 if bell else .21)
def string(at,n,d,g,p,short=False):
    d*=1.2
    t=secs(d);v=hz(n)
    attack=.032 if short else .29;release=.13 if short else .48
    for j in [-1,0,1]:
        f=v*(1+j*.0035+rng.uniform(-.001,.001))
        phase=rng.uniform(0,tau)
        x=tau*f*t+phase+.00044*f*sin(tau*rng.uniform(4.1,5.5)*t+phase)
        y=np.zeros_like(t)
        for k in range(1,13):
            amp=(1.0 if k==1 else .59/k**.95)*(1+.54*exp(-((f*k-710)/270)**2))
            y+=amp*sin(x*k+phase*.4)/(1+(k*f/2300)**3)
        y+=.023*color(t,350,1650)
        swell=ramp(t/attack)*ramp((d-t)/release)
        if short:swell*=exp(-t*3.73)*(1+.15*sin(53*t))
        else:swell*=.82+.18*sin(tau*.57*t+phase)
        emit(at+.005*(j+1),y*swell,g*.42,p+j*.22,.35)
def kick(at,g,low=49):
    t=secs(.65)
    attack=sin(tau*(t*low+1.34*(1-exp(-t*38))+.119*(1-exp(-t*246))))
    y=(attack+.195*sin(tau*(t*(low*2.01)+.77*(1-exp(-t*61)))))*exp(-t*9.8)
    y+=color(t,700,2250)*.13*exp(-t*98)
    emit(at,y,g,0,.06,drums)
def drum(at,g,hz0=146,pan=.1):
    t=secs(.61);x=tau*(t+.00092*(1-exp(-88*t)))*hz0
    y=(sin(x)+.47*sin(1.51*x)+.24*sin(2.34*x))*exp(-t*14)+color(t,600,5500)*.42*exp(-t*34)
    emit(at,y*ramp(t/.001),g,pan,.33,drums)
def click(at,g,p,base=1300,k=.4):
    t=secs(.21);x=tau*base*t
    y=(sin(x)+.54*sin(1.67*x)+.21*sin(2.64*x))*exp(-t*80)+k*color(t,2600,6900)*exp(-t*220)
    emit(at,y*ramp(t/.00028),g,p,.12,effects)
def swell(at,d,g,lo,hi,p=0,mode=0):
    d*=1.13
    t=secs(d); shape=sin(pi*t/d)**2
    if mode==1:shape=(t/d)**2*ramp((d-t)/.046)
    if mode==-1:shape=exp(-6*t/d)*ramp(t/.01)
    y=color(t,lo,hi)*shape
    emit(at,y,g,p,.22,effects)
# Bass, fifth, close-position filigree; answer the 3-note motif in the higher octave.
voicing=[
 (38,45,50,57,62,65,69),(34,41,46,53,58,62,65),
 (38,45,50,57,62,65,69),(36,43,48,55,60,64,67),
 (34,41,46,53,58,62,65),(31,38,43,50,58,62,67),
 (33,40,45,52,57,61,64),(38,45,50,57,62,65,69),
 (36,43,48,55,60,64,67),(34,41,46,53,58,62,65),
 (41,48,53,57,60,65,69),(36,43,48,55,60,64,67),
 (31,38,43,50,58,62,67),(34,41,46,53,58,62,65),
 (33,40,45,52,57,61,64),(38,45,50,57,62,65,69),
 (34,41,46,53,58,62,65),(38,45,50,57,62,65,69)]
voicing[16:16]=[(31,38,43,50,58,62,67),(33,40,45,52,57,61,64)]
drive=[.28,.46,.88,.87,.95,.8,.96,.59,.43,.74,.75,.86,.97,1,1.03,1,.86,.96,.45,.21]
for bar,ch in enumerate(voicing):
    at=bar*2;g=drive[bar]*.94
    if bar!=19:
        for j in range(2,6):string(at,ch[j],2.25,.047*g,[-.52,.27,-.22,.54][j-2])
    strike(at+.009,ch[0],.147*(g+.33),1.94,0,'bass')
    if bar in (0,19):continue
    if bar not in (1,8,18):
        kick(at,.26*g,49)
        kick(at+(.75 if bar%2 else 1.25),.153*g,52)
        if bar!=14:drum(at+1,.127*g,151,-.12)
        else:
            for k in range(4): drum(at+1.+.18*k,.109+.023*k,160-k*16,.35-.2*k)
        for j in range(8):
            if j in [0,3,4,6] or (j==7 and bar>9 and bar<15):
                string(at+j*.25,ch[2 if j!=3 else 1],.27,.128*g,-.1,True)
            swell(at+j*.25,.077,.008*g,4200,8550,(-1)**j*.27,-1)
    seq=[2,3,5,4,3,6,4,3] if bar%2==0 else [2,4,5,3,4,6,5,3]
    if bar in (7,8,18):seq=[3,4,5,6]
    for i,j in enumerate(seq):
        delay=i*2/len(seq)
        strike(at+delay+rng.uniform(0,.009),ch[j],(.069 if i%3 else .103)*g,1.01,(-1)**i*.41)
        if bar in (4,6,12,13,14) and i in (2,5,6):
            strike(at+delay+.125,ch[j]+12,.038,.75,-.28)
    if 2<=bar<=17:
        strike(at+1,ch[0]+12,.095*g,.92,-.1,'bass')
        strike(at+1.75,ch[1],.073*g,.41,.15,'bass')
# A clock chime turns into a melody, with space left at hinge / rail cues.
melody=[
 (0.05,74),(.50,81),(1,77),(1.75,76),(2,74),(2.75,69),(3.25,72),(3.50,74),(3.75,77),
 (4,81),(4.75,79),(5,77),(5.5,74),(6.5,72),(6.75,76),(7,79),(7.75,76),
 (8,77),(8.5,81),(9.25,82),(9.75,81),(10,79),(10.75,77),(11,74),(12,76),(12.75,73),(13,69),(13.5,76),
 (14,77),(15,81),(15.5,86),(16,84),(17,79),(17.5,76),
 (18,77),(18.75,74),(19,70),(19.5,74),(20,72),(20.5,77),(21,81),(21.75,77),
 (22,76),(22.75,72),(23,67),(23.5,72),(24,74),(24.5,79),(25.25,82),
 (26,81),(26.5,77),(27,74),(27.75,72),(28,73),(28.5,76),(29,81),
 (30,86),(30.75,81),(31,77),(31.5,76),(32,79),(32.75,74),(33.25,70),(33.75,74),(34,76),(34.75,73),(35,69),(35.5,76),(36,77),(36.75,74),(37.5,70),(38,69),(38.5,74)]
for j,(at,n) in enumerate(melody):
    level=.092 if at%2==0 or j==0 else .071
    if at<2 or at>31:level*=.83
    strike(at,n,level,2.38,.08,'bell')
    strike(at+.013,n-12,.074,1.42,-.14)
    if (7.0<=at<=10.1 or 24<=at<=29.1):
        string(at,n-12,.97,.058,.07)
for j,n in enumerate([50,57,62,65,69,74,77,81,86]):
    strike(2.15+j*.119,n,.067,1.47,(j-4)/6,'bell')
for n in [50,57,62,65,69]:
    strike(38.296+(n-50)*.005,n,.048,1.14,(n-60)/28)
# Sound cues matched to the shots.
def leaf(at,level=1):
    swell(at-.12,.24,.025*level,190,1800,.21)
    swell(at-.03,.15,.031*level,1500,6800,-.22)
    drum(at+.05,.036*level,226,-.17)
    for _ in range(8):
        swell(at+rng.uniform(-.08,.05),.025,.012*level,2300,6200,-.18)
def latch(at,g=1,p=.1):
    click(at,.116*g,p,986,.75);click(at+.026,.078*g,p,1497,.68)
    drum(at+.009,.125*g,111,p)
    swell(at,.1,.029*g,330,3800,p,-1)
def rush(at,d,level):
    for pan in [-.5,.5]:
        swell(at-d,d+.12,.036*level,90,650,pan,1)
        swell(at-d*.62,d*.82,.017*level,600,4700,pan,0)
    kick(at,.245*level,44)
# A bell above a low fifth, then the binding releases.
strike(-.46,57,.089,1.63,-.15)
strike(-.448,69,.069,1.84,.17,'bell')
strike(-.247,62,.067,1.62,.1)
swell(-.46,.52,.012,240,1450,.03)
click(-.41,.037,-.13,877)
latch(.045,.60,-.16)
def plate(at,pan,amount):
    # Brush on paper, a soft brass ring at the change of focus.
    for j in range(3):
        pt=at+j*.092
        swell(pt,.155,.0068*amount,1320,6100,(j-1)*pan)
        swell(pt+.012,.14,.006*amount,480,1640,(j-1)*pan)
    swell(at+.2,.46,.012*amount,170,1850,pan)
    click(at+.555,.028*amount,pan,1465,.21)
plate(2.005,-.23,1)
for j in range(6):
    click(.25+.25*j,.035,(-1)**j*.47,1189+453*(j%2))
rush(.96,.29,.81)
for t in [.99,1.12,1.21,1.36,37.49,37.58,37.69,37.8,37.94,38.18]:leaf(t,.75)
latch(1.54,.68)
for j,turn in enumerate([6.5,10.5,14,18,21.5,25,29,32.5]):
    strength=[.83,.72,.77,.7,.76,.7,.88,.68][j]
    for i in range(4 if j in (0,6) else 3):
        leaf(turn+.12+.108*i+rng.uniform(-.022,.02),strength)
    swell(turn,.47,.018,183,1900,.23)
    drum(turn+.584,.049,135,-.2)
    plate(turn+.89,(-1)**j*.26,.87)
    rush(turn+1.61,.42,.27+.04*(j%2))
    latch(turn+1.65,.34,.22*(-1)**j)
for t,d,g in [(3.02,.72,.62),(4,.27,.54),(5,.31,.6),(8.55,.2,.54),(9.74,.3,.51),(17.05,.57,.43),(23.84,.48,.37),(27.65,.42,.58),(34.22,.36,.9),(37.13,.44,.69),(38.35,.3,.83)]:rush(t,d,g)
for t in [2.92,3.22,4.01,8.46,8.78,9.62,9.93,16.75,22.92,28.13,37.15]:latch(t,.51)
for t,d,rate in [(2.64,.48,18),(3.1,.85,9),(4,1.03,18),(5.06,1.2,9),(8.45,.31,23),(9.6,.3,23),(12.26,1.31,10),(15.67,1.76,8),(23,1.51,14),(26.6,1.42,8),(36.53,.55,16)]:
    for i in range(round(rate*d)):
        p=np.sin(i*.42)*.45
        click(t+i/rate,rng.uniform(.014,.029)*(1.65 if rate>11 else 1),p,rng.uniform(870,1490),.6)
for s in [-.75,.75]:
    swell(15.05+.22*s,2.95,.012,300,2080,s)
    swell(19.48+.14*s,1.94,.011,790,4670,s)
    swell(22.67+.13*s,2.44,.016,130,920,s)
    swell(23.31+.18*s,1.65,.009,600,6400,s)
    swell(26.22,2.81,.008,630,4530,s)
    swell(30.05+.16*s,2.65,.031,74,395,s)
    swell(30.58+.25*s,2.14,.019,485,2547,s)
    swell(34.04+.12*s,2.32,.057,45,163,s)
for at in [19.94,20.18,20.42,20.76,23.93,24.21,26.87,27.37,27.95,28.07]:
    t=secs(.095)
    y=sin(tau*rng.uniform(460,1020)*(t+3*t*t))*ramp(t/.003)*exp(-49*t)
    emit(at,y,.025,rng.uniform(-.4,.4),.4,effects)
kick(34.31,.24,45)
kick(35.04,.21,52)
strike(35.12,85,.047,1.14,.3,'bell')
latch(38.41,1.2)
drum(38.41,.19,81)
swell(38.41,.35,.042,90,430,.04,-1)
click(38.74,.064,.1,1346)
# Short wooden room and a diffuse, darker reverb tail. Keep low percussion centred.
rev=np.zeros_like(music)
for c in range(2):
    t=secs(1.97);ir=color(t,245,4750)*ramp((t-.024)/.049)*exp(-4.8*t)
    ir=ir*.8/np.linalg.norm(ir)
    for k,j in enumerate([.021,.047,.061,.088,.112]):
        ir[round(R*(j+c*.007))]+=(-1)**k*.27*exp(-k*.19)
    pad=2**int(np.ceil(np.log2(len(ir)+N)))
    sig=room[:,c]+.21*room[:,1-c]
    rev[:,c]=np.fft.irfft(np.fft.rfft(ir,pad)*np.fft.rfft(sig,pad),pad)[:N]
t=np.arange(N)/R
end=ramp(t/.024)*ramp((48.0-t)/.8)**1.5
def wav(name,data):
    print(name,'peak',round(abs(data).max(),3),'rms',round(float(np.sqrt(np.mean(data**2))),3))
    with wave.open(str(out/(name+'.wav')),'wb') as f:
        f.setparams((2,2,R,0,'NONE','not compressed'))
        f.writeframes(np.rint(np.clip(data,-1,1)*32767).astype('<i2').tobytes())
wav('mechanisms',effects*.87)
wav('meridian',(music+drums)*.65)
y=music+effects*.91+drums*.94+rev*.86
master=np.tanh(y*1.61)*.98*end[:,None]
wav('soundtrack',master)


