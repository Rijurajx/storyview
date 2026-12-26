"""Render two original mono sound effects offline. No samples."""
import math,random,wave,struct,shutil,pathlib
random.seed(17)
rate=22050
for name,length in [('river',12),('drop',.28)]:
    path=pathlib.Path('apps/mobile/assets',name+'.wav')
    low=high=0
    with wave.open(str(path),'wb') as stream:
        stream.setparams((1,2,rate,0,'NONE',''))
        frames=bytearray()
        for i in range(int(rate*length)):
            t=i/rate
            low=low*.956+random.uniform(-1,1)*.044
            high=high*.62+random.uniform(-1,1)*.38
            if name=='river':
                swell=.5+.2*math.sin(2.1*t)+.12*math.sin(5*t+math.sin(t))
                value=(low*1.5+high*.12)*swell*min(1,t*10,(length-t)*10)
            else:
                value=.43*math.sin(math.tau*(490*t+390*t*t))*math.exp(-21*t)*min(1,t*130)
            frames.extend(struct.pack('<h',int(value*32000)))
        stream.writeframes(frames)
    shutil.copy(path,'apps/web/public')
