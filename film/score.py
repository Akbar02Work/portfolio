"""FLIP — 128.57 BPM. All voices synthesized locally at 48 kHz."""
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=48000
B=28/60
T=36*B
N=int(R*T)
rng=np.random.default_rng(20261212)
tau=2*np.pi
t=np.arange(N)/R
music,perc,fx,space=[np.zeros((N,2)) for _ in range(4)]
def clock(d):
    return np.arange(round(d*R))/R
def env(x,a,d,r):
    return np.clip(x/a,0,1)*np.clip((d-x)/r,0,1)
def hz(n):return 440*2**((n-69)/12)
def put(dst,when,wave,vol=1,pan=0,send=0):
    i=round(when*R)
    data=wave[max(0,-i):N-i]
    i=max(0,i)
    stereo=vol*data[:,None]*np.sqrt([1-pan,1+pan])
    dst[i:i+len(data)]+=stereo
    if send:space[i:i+len(data)]+=send*stereo
def filt(y,f,mode='low',order=2):
    return signal.sosfilt(signal.butter(order,f,mode,fs=R,output='sos'),y)
def noise(x,lo,hi):
    return filt(rng.normal(size=len(x)),[lo,hi],'bandpass')
def pluck(at,n,vol=.09,pan=0,dec=.24,glass=1.,bus=music):
    x=clock(dec*6)
    p=tau*hz(n)*x
    y=np.sin(p+glass*1.35*np.exp(-x/.052)*np.sin(2.002*p))
    y+=.38*np.sin(p*2.004)*np.exp(-x/.12)+.13*np.sin(3.003*p)*np.exp(-x/.06)
    y+=.1*np.sin(5.013*p)*np.exp(-x/.035)
    y*=np.exp(-x/dec)*env(x,.003,dec*6,.06)
    put(bus,at,y,vol,pan,.22)
    put(bus,at+.75*B,y,vol*.25,-pan)
    put(bus,at+1.5*B,y,vol*.085,pan)
def pad(at,chord,d,vol,rough):
    x=clock(d+.86)
    for i,n in enumerate(chord):
        for side in (-1,1):
            p=tau*hz(n)*(1+side*.0027)*x+rng.random()*tau
            y=sum(np.sin(j*p+.23*np.sin(2.35*x+i))*np.exp(-x*(j-1)*.39)*rough**(j-1)/j for j in range(1,8))
            y*=env(x,.16,d+.86,.98)*(.69+.23*np.sin(tau*.42*x+.7*i))
            put(music,at,y,vol,side*.73,.28)
def bass(at,n,d,vol,drive):
    x=clock(d)
    p=tau*hz(n)*x
    y=np.sin(p)+.36*np.sin(2*p)+drive*(.35*np.sin(3*p)+.19*np.sin(4.01*p)+.12*np.sin(5.02*p))
    y=np.tanh(y*1.35)*env(x,.012,d,.078)
    put(music,at,y,vol)
def kick(at,v=1):
    x=clock(.55)
    p=tau*(45*x+3.46*(1-np.exp(-x/.026))+.64*(1-np.exp(-x/.0021)))
    wave=np.tanh(1.46*np.sin(p))*np.exp(-x/.093)
    wave+=.31*noise(x,1300,8400)*np.exp(-x/.006)
    put(perc,at,wave*env(x,.00045,.55,.13),.8*v)
def snare(at,vol):
    x=clock(.36)
    y=.61*np.sin(tau*(185*x+.67*(1-np.exp(-x/.01))))*np.exp(-x/.046)
    for delay in [0,.013,.024]:
        y+=noise(x,970,9400)*np.exp(-np.maximum(0,x-delay)/.05)*(x>=delay)*.51
    put(perc,at,y,vol,.08,.23)
def hat(at,vol,pan,d=.019):
    x=clock(.29)
    y=noise(x,6100,15100)*np.exp(-x/d)*env(x,.0006,.29,.036)
    put(perc,at,y,vol,pan,.18)
def click(at,step,pan):
    x=clock(.095)
    for dt,pitch in [(0,1),(.038,.64)]:
        f=1800*pitch*(1+.11*step)
        y=noise(x,1600,9700)*np.exp(-x/.006)+.52*np.sin(tau*f*x)*np.exp(-x/.006)
        y+=.65*np.sin(tau*.236*f*x)*np.exp(-x/.013)
        put(fx,at+dt,y,.34*pitch,pan,.09)
def whoosh(at,d,v,low=220,high=7800,pan=1):
    x=clock(d)
    u=x/d
    for side in (-1,1):
        col=noise(x,low,high)
        col+=noise(x,low,low*2.5)*2.1
        col*=np.sin(np.pi*u)**2*np.exp(-((u-.59)*3.3)**2)*(.89+side*pan*(u-.5))
        put(fx,at-.58*d,col,v,side*.84,.35)
def hit(at,v):
    x=clock(2.32)
    y=np.sin(tau*(42*x+4.2*(1-np.exp(-x/.14))))*np.exp(-x/.56)
    y+=1.2*noise(x,48,210)*np.exp(-x/.45)
    y+=.24*noise(x,1200,9000)*np.exp(-x/.076)
    put(fx,at,y*env(x,.002,2.32,.22),v,0,.24)
def bubble(b,n,vol=.16,pan=0,up=1,d=.105):
    x=clock(d)
    f=hz(n)*np.exp(-up*1.14*np.exp(-x/.019))
    y=np.sin(tau*np.cumsum(f)/R)
    y+=.16*np.sin(tau*2.013*np.cumsum(f)/R)
    y*=env(x,.003,d,d*.65)*np.exp(-x/(d*.42))
    put(fx,b*B,y,vol,pan,.18)
def funk(b,n,d,v=.37,slide=0):
    x=clock(d*B)
    f=hz(n)*2**((slide*np.exp(-x/.049)+1.55*np.exp(-x/.008))/12)
    ph=tau*np.cumsum(f)/R
    wave=np.sin(ph+.37*np.sin(2*ph)*np.exp(-x/.036))+.39*np.sin(2*ph)+(.17+.27*np.exp(-x/.074))*np.sin(3*ph)
    wave+=.16*np.sin(4*ph)+.1*np.sin(5.01*ph)
    wave=np.tanh(wave*1.26)*np.exp(-x/.69)*env(x,.004,d*B,.035)
    put(music,b*B,wave,v)
def stab(b,notes,d,gain):
    x=clock(d*B)
    for i,n in enumerate(notes):
        for side in (-1,1):
            ph=hz(n)*(1+.0035*side)*x*tau+.4*np.exp(-x/.017)
            wave=sum(np.sin(j*ph)*j**(-1.16)*np.exp(-x*j*3.1) for j in range(1,10))
            wave*=env(x,.005,d*B,.079)
            put(music,B*b+.004*i,wave,gain,.64*side,.22)
def tik(b,pan,v=1):
    x=clock(.063)
    y=noise(x,1400,10200)*np.exp(-x/.004)
    y+=np.sin(2*np.pi*rng.uniform(880,2470)*x)*np.exp(-x/.008)
    put(fx,B*b,y,v*.127,pan,.17)
def zipfx(b,lo,hi,d,v):
    x=clock(d)
    u=x/d
    f=lo*(hi/lo)**u
    p=np.cumsum(f)*tau/R
    y=(np.sin(p)+.21*np.sin(p*2.004)+.15*noise(x,620,4500))*np.sin(u*np.pi)**2
    put(fx,B*b-d*.52,y,v,.28,.16)
# 28 video frames per quarter note. Release the beat for the hidden shortcut.
chords=[[53,60,64,69,72],[55,59,62,69,74],[52,59,62,67,71],[57,60,64,67,71]]
for j in range(9):
    if j==4:continue
    ix=[0,1,2,3,3,0,1,2,3][j]
    root=[29,31,28,33][ix]
    a=j*4
    if j==8:
        kick(B*a,1.05)
        funk(a+.07,root,1.44,.32,7)
        stab(a,chords[ix],1.7,.041)
        pad(a*B,chords[ix],.65,.029,.87)
        break
    for quarter in range(4):
        b=a+quarter
        if b>=15 and b<20:continue
        if b in [6,23,30]:continue
        kick(B*b,.94 if quarter%2==0 else .84)
        if quarter%2:snare(B*b,.35)
        hat(B*(b+.505),.139,-.29,.041)
        hat(B*(b+.282),.078,.46,.014)
        if quarter>1:hat(B*(b+.785),.069,.53,.018)
    if j in [1,5,7]:
        kick(B*(a+2.69),.71)
        snare(B*(a+3.01),.31)
    if j in [0,2,5,6,7]:
        for dx,n,d in [(.15,0,.52),(.79,12,.205),(1.5,0,.38),(2.14,0,.49),(2.77,7,.22),(3.45,12,.34)]:
            funk(a+dx,root+n,d,.36 if not n else .238,-4 if dx==2.14 else 0)
    else:
        for dx,n,d in [(.1,0,.73),(1.26,0,.34),(1.77,12,.21),(2.47,7,.39)]:
            funk(a+dx,root+n,d,.36 if not n else .24)
    for off,d,gain in [(.50,.59,.041),(1.77,.35,.029),(2.5,.51,.041),(3.27,.23,.023)]:
        if j==3 and off>2.6:continue
        stab(a+off,chords[ix],d,gain)
    if j in (0,5,6):pad(B*a,chords[ix],1.2,.018,.7)
# Short pitched answers to the chord stabs.
for b,n in [(0,81),(.31,84),(.78,88),(1.5,84),(2,81),(3.25,79),(3.52,76),(4,79),(5.5,74),(6,76),(7.5,83),(8,86),(8.75,83),(9.5,79),(10.36,83),(11.5,79),(12,81),(12.48,84),(13.5,88),(14.26,83),(15,81),(20,81),(20.3,84),(20.62,88),(22,84),(22.78,81),(24,79),(25.5,74),(26,76),(27.5,79),(28,83),(28.78,79),(29.5,76),(30.75,74),(32,76),(32.42,81),(32.86,88)]:
    pluck(b*B,n,.115+(.033 if b%1==0 else 0),.34*np.cos(b*2.3),.076 if b<32 else .21,.73)
# Elastic swishes, switch clicks, typed pops and passing ribbons.
for b,d,v in [(.43,.3,.13),(1.82,.38,.22),(2.35,.17,.1),(4.02,.37,.182),(5.72,.35,.11),(7.13,.37,.21),(8.4,.28,.125),(10.28,.32,.178),(11.69,.33,.15),(13.35,.38,.156),(15.38,.29,.12),(17.36,.2,.11),(19.64,.52,.217),(20.48,.3,.124),(23.73,.54,.236),(24.65,.48,.21),(25.94,.39,.166),(28,.39,.148),(31.48,.57,.161)]:
    whoosh(B*b,d,v*.61,240,7400)
for i in range(7):
    tik(.08*i+.04,-.73+.19*i,.76)
for i in range(9):
    tik(2.18+.16*i,.59*(-1)**i,.8)
for i in range(14):
    tik(12.58+.185*i,.75*np.sin(i*2),1.05)
for b,n in [(.12,77),(.35,84),(2,74),(3.99,76),(4.29,84),(7.64,67),(8.13,71),(8.34,76),(8.56,79),(9.5,83),(10.36,88),(12,72),(12.27,76),(13.55,81),(15.23,74),(17.47,77),(21.14,84),(25.19,79),(28,74),(28.44,79),(29,83),(32,69),(33,81)]:
    bubble(b,n,.244,np.sin(b*3.45)*.55,1,.133)
for i in range(3):
    b=16+.35*i
    click(b*B,i,-.28+.28*i)
    bubble(b+.031,[76,81,88][i],.243,.2*i-.2,1,.146)
click(6*B,0,-.58)
click(18.6*B,1,.32)
for b,lo,hi,d,v in [(1.74,343,1470,.135,.086),(4.03,820,154,.163,.093),(6.67,180,950,.27,.12),(7.37,1030,169,.15,.116),(11.69,305,1260,.21,.091),(13.34,920,192,.31,.073),(17.39,640,172,.17,.104),(19.44,125,780,.358,.118),(23.62,1160,186,.297,.082),(26,208,870,.213,.086),(28.29,172,740,.204,.082),(31.49,820,231,.339,.103)]:
    zipfx(b,lo,hi,d,v*.81)
for i in range(9):
    bubble(31.08+.122*i,[81,76,72,69,67,64,60,57,52][i],.15,-.68+.17*i,1,.092)
for a in [7.6,19.58,23.77,31.98]:hit(a*B,.178)
# Airy stereo reflections. The bass falls back on every kick.
decay=clock(1.16)
for ch in range(2):
    ir=noise(decay,300,7400)*np.exp(-decay/.21)*np.minimum(1,decay/.028)
    ir/=np.linalg.norm(ir)
    fx[:,ch]+=signal.fftconvolve(space[:,ch],ir)[:N]*.72
pump=.59*np.exp(-np.mod(t,B)*18)
mix=music*(1-pump[:,None])+perc+fx
mix=signal.sosfilt(signal.butter(2,31,'high',fs=R,output='sos'),mix,axis=0)
mix=.9*np.tanh(1.48*mix)*env(t,.001,T,.54)[:,None]
print("Stereo peak / rms dB",20*np.log10(abs(mix).max()),20*np.log10(np.mean(mix**2)**.5))
write('cache/score.wav',R,(mix*32767).astype('<i2'))
